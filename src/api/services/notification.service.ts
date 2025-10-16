import { Ref } from '@typegoose/typegoose';
import { Model } from 'mongoose';
import { Inject, Service } from 'typedi';

import { Notification } from 'api/models/notification.model';
import { Reservation } from 'api/models/reservation.modal';
import { Roles, User } from 'api/models/user.model';
import {
  CreateNotificationParams,
  ReservationEventData,
} from 'api/types/notification.types';
import { Logger } from 'utils/logger';
import { CRUD } from 'utils/models/CRUD';

@Service()
export class NotificationService extends CRUD<Notification> {
  private log: Logger;

  constructor(
    @Inject(Notification.name)
    notificationModel: Model<Notification>,
    @Inject(User.name)
    private userModel: Model<User>,
    @Inject(Reservation.name)
    private reservationModel: Model<Reservation>,
  ) {
    super(Notification, notificationModel, {
      searchFields: ['title', 'message'],
    });
    this.log = new Logger(__filename);
  }

  /**
   * Create notifications for employee and all admins
   */
  async createNotifications(eventData: ReservationEventData): Promise<void> {
    const { reservation, oldEmployee, isEmployeeChanged } = eventData;

    try {
      // Get full reservation with populated fields
      const fullReservation = await this.reservationModel
        .findById(reservation._id)
        .populate('employee')
        .populate('services.service')
        .populate('user')
        .lean()
        .exec();

      if (!fullReservation) {
        this.log.error('Reservation not found', {
          reservationId: reservation._id,
        });
        return;
      }

      // Get all admins
      const admins = await this.userModel
        .find({ role: Roles.ADMIN })
        .select('_id')
        .lean()
        .exec();

      // Decide which event type it is
      if (isEmployeeChanged && oldEmployee) {
        // Case: Employee changed
        await this.handleEmployeeChange(
          fullReservation,
          oldEmployee,
          admins.map((a) => a._id),
        );
      } else {
        // Case: Created, Updated, Cancelled
        await this.handleStandardEvent(
          fullReservation,
          admins.map((a) => a._id),
        );
      }

      this.log.info('Notifications created successfully', {
        reservationId: reservation._id,
        type: isEmployeeChanged ? 'employee.changed' : reservation.status,
      });
    } catch (error) {
      this.log.error('Error creating notifications', error);
      throw error;
    }
  }

  /**
   * Handle standard events (created, updated, cancelled)
   */
  private async handleStandardEvent(
    reservation: any,
    adminIds: Ref<User>[],
  ): Promise<void> {
    const currentEmployeeId = reservation.employee._id || reservation.employee;

    // Create notification for employee
    await this.createNotification({
      type: this.getNotificationType(reservation.status),
      recipient: currentEmployeeId,
      reservation: reservation._id,
      title: this.getTitle(reservation.status, 'employee'),
      message: currentEmployeeId.toString(),
      metadata: {
        employeeId: currentEmployeeId.toString(),
        employeeName: (reservation.employee as any)?.name,
      },
    });

    // Create notifications for all admins
    for (const adminId of adminIds) {
      await this.createNotification({
        type: this.getNotificationType(reservation.status),
        recipient: adminId,
        reservation: reservation._id,
        title: this.getTitle(reservation.status, 'admin'),
        message: currentEmployeeId.toString(),
        metadata: {
          employeeId: currentEmployeeId.toString(),
          employeeName: (reservation.employee as any)?.name,
        },
      });
    }
  }

  /**
   * Handle employee change
   */
  private async handleEmployeeChange(
    reservation: any,
    oldEmployeeId: Ref<User>,
    adminIds: Ref<User>[],
  ): Promise<void> {
    const newEmployeeId = reservation.employee._id || reservation.employee;

    // Get employee names
    const oldEmployee = await this.userModel
      .findById(oldEmployeeId)
      .lean()
      .exec();
    const newEmployee = await this.userModel
      .findById(newEmployeeId)
      .lean()
      .exec();

    const oldEmployeeName = oldEmployee?.name;
    const newEmployeeName = newEmployee?.name;

    // Notification for old employee
    await this.createNotification({
      type: 'employee.changed',
      recipient: oldEmployeeId,
      reservation: reservation._id,
      title: 'Employee Removed',
      message: oldEmployeeId.toString(),
      metadata: {
        oldEmployeeId: oldEmployeeId.toString(),
        newEmployeeId: newEmployeeId.toString(),
        oldEmployeeName,
        newEmployeeName,
        changeType: 'removed',
      },
    });

    // Notification for new employee
    await this.createNotification({
      type: 'employee.changed',
      recipient: newEmployeeId,
      reservation: reservation._id,
      title: 'Employee Assigned',
      message: newEmployeeId.toString(),
      metadata: {
        oldEmployeeId: oldEmployeeId.toString(),
        newEmployeeId: newEmployeeId.toString(),
        oldEmployeeName,
        newEmployeeName,
        changeType: 'assigned',
      },
    });

    // Notification for all admins
    for (const adminId of adminIds) {
      await this.createNotification({
        type: 'employee.changed',
        recipient: adminId,
        reservation: reservation._id,
        title: 'Employee Changed',
        message: newEmployeeId.toString(),
        metadata: {
          oldEmployeeId: oldEmployeeId.toString(),
          newEmployeeId: newEmployeeId.toString(),
          oldEmployeeName,
          newEmployeeName,
          changeType: 'changed',
        },
      });
    }
  }

  /**
   * Create individual notification
   */
  private async createNotification(
    params: CreateNotificationParams,
  ): Promise<void> {
    await this.create({
      type: params.type,
      recipient: params.recipient,
      reservation: params.reservation,
      title: params.title,
      message: params.message,
      read: false,
      metadata: params.metadata,
    } as any);
  }

  /**
   * Get notification title based on status and recipient type
   */
  private getTitle(
    status: string,
    recipientType: 'employee' | 'admin',
  ): string {
    switch (status) {
      case 'confirmed':
        return recipientType === 'employee'
          ? 'New Reservation'
          : 'New Reservation Created';
      case 'cancelled':
        return recipientType === 'employee'
          ? 'Reservation Cancelled'
          : 'Reservation Cancelled';
      default:
        return recipientType === 'employee'
          ? 'Reservation Updated'
          : 'Reservation Updated';
    }
  }

  /**
   * Determine notification type based on reservation status
   */
  private getNotificationType(status: string): string {
    switch (status) {
      case 'confirmed':
        return 'reservation.created';
      case 'cancelled':
        return 'reservation.cancelled';
      default:
        return 'reservation.updated';
    }
  }

  /**
   * Get notifications for a specific user
   */
  async getUserNotifications(
    userId: Ref<User>,
    onlyUnread = false,
  ): Promise<any[]> {
    const filter: any = { recipient: userId };
    if (onlyUnread) {
      filter.read = false;
    }

    const notifications = await this.model
      .find(filter)
      .populate({
        path: 'reservation',
        populate: [
          { path: 'employee', select: 'name email phone' },
          { path: 'services.service', select: 'name' },
          { path: 'user', select: 'name email phone' },
        ],
      })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean()
      .exec();

    // Transform _id fields to strings
    return notifications.map((notification) => ({
      ...notification,
      _id: notification._id?.toString(),
      recipient: notification.recipient?.toString(),
      reservation: notification.reservation
        ? {
            ...(notification.reservation as any),
            _id: (notification.reservation as any)._id?.toString(),
            employee: (notification.reservation as any).employee
              ? {
                  ...(notification.reservation as any).employee,
                  _id: (
                    notification.reservation as any
                  ).employee._id?.toString(),
                }
              : null,
            services: (notification.reservation as any).services
              ? (notification.reservation as any).services.map(
                  (serviceItem: any) => ({
                    ...serviceItem,
                    service: serviceItem.service
                      ? {
                          ...serviceItem.service,
                          _id: serviceItem.service._id?.toString(),
                        }
                      : null,
                  }),
                )
              : [],
            user: (notification.reservation as any).user
              ? {
                  ...(notification.reservation as any).user,
                  _id: (notification.reservation as any).user._id?.toString(),
                }
              : null,
          }
        : null,
    }));
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: Ref<Notification>): Promise<void> {
    await this.updateOneById(notificationId, { read: true } as any);
  }

  /**
   * Mark all user notifications as read
   */
  async markAllAsRead(userId: Ref<User>): Promise<void> {
    await this.model.updateMany({ recipient: userId }, { read: true }).exec();
  }
}
