import { Ref } from '@typegoose/typegoose';
import { Model } from 'mongoose';
import { Inject, Service } from 'typedi';

import { Notification } from 'api/models/notification.model';
import { Reservation } from 'api/models/reservation.modal';
import { Roles, User } from 'api/models/user.model';
import { FilterMeta } from 'api/types/filter.types';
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

  private serializeNotification(notification: any) {
    return {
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
    };
  }

  /**
   * Create or update notifications for employee and all admins
   * - Za svaku kombinaciju (recipient + reservation) postoji MAKSIMALNO 1 notifikacija
   * - Kod UPDATE / CANCEL event-a radimo UPDATE postojećih notifikacija (ne kreiramo nove)
   */
  async createNotifications(eventData: ReservationEventData): Promise<void> {
    const {
      reservation,
      oldReservation,
      oldEmployee,
      isEmployeeChanged,
      eventType,
    } = eventData;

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
          oldReservation,
        );
      } else {
        // Case: Created, Updated, Cancelled
        await this.handleStandardEvent(
          fullReservation,
          admins.map((a) => a._id),
          eventType,
          oldReservation,
        );
      }

      this.log.info('Notifications created successfully', {
        reservationId: reservation._id,
        type:
          eventType ||
          (isEmployeeChanged ? 'employee.changed' : reservation.status),
      });
    } catch (error) {
      this.log.error('Error creating notifications', error);
      throw error;
    }
  }

  /**
   * Build metadata with optional previous time when reservation time changed
   */
  private buildNotificationMetadata(
    reservation: any,
    oldReservation?: Partial<any>,
  ): Record<string, any> {
    const baseMetadata = {
      employeeId: (
        reservation.employee?._id || reservation.employee
      )?.toString(),
      employeeName: (reservation.employee as any)?.name,
    };

    if (
      oldReservation?.startDateTime &&
      reservation.startDateTime &&
      new Date(oldReservation.startDateTime).getTime() !==
        new Date(reservation.startDateTime).getTime()
    ) {
      return {
        ...baseMetadata,
        previousStartDateTime: new Date(
          oldReservation.startDateTime,
        ).toISOString(),
        previousEndDateTime: oldReservation.endDateTime
          ? new Date(oldReservation.endDateTime).toISOString()
          : undefined,
      };
    }

    return baseMetadata;
  }

  /**
   * Handle standard events (created, updated, cancelled)
   */
  private async handleStandardEvent(
    reservation: any,
    adminIds: Ref<User>[],
    eventType?: string,
    oldReservation?: Partial<any>,
  ): Promise<void> {
    const currentEmployeeId = reservation.employee._id || reservation.employee;
    const type = this.getNotificationType(reservation.status, eventType);
    const metadata = this.buildNotificationMetadata(
      reservation,
      oldReservation,
    );

    // Upsert notification for employee (1 notification per reservation + recipient)
    await this.upsertNotification({
      type,
      recipient: currentEmployeeId,
      reservation: reservation._id,
      title: this.getTitle(eventType || reservation.status, 'employee'),
      message: currentEmployeeId.toString(),
      metadata,
    });

    // Upsert notifications for all admins
    for (const adminId of adminIds) {
      await this.upsertNotification({
        type,
        recipient: adminId,
        reservation: reservation._id,
        title: this.getTitle(eventType || reservation.status, 'admin'),
        message: currentEmployeeId.toString(),
        metadata,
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
    oldReservation?: Partial<any>,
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

    const baseMetadata = {
      oldEmployeeId: oldEmployeeId.toString(),
      newEmployeeId: newEmployeeId.toString(),
      oldEmployeeName,
      newEmployeeName,
    };
    const previousTimeMetadata =
      oldReservation?.startDateTime &&
      reservation.startDateTime &&
      new Date(oldReservation.startDateTime).getTime() !==
        new Date(reservation.startDateTime).getTime()
        ? {
            previousStartDateTime: new Date(
              oldReservation.startDateTime,
            ).toISOString(),
            previousEndDateTime: oldReservation.endDateTime
              ? new Date(oldReservation.endDateTime).toISOString()
              : undefined,
          }
        : {};

    // Notification for old employee
    await this.createNotification({
      type: 'employee.changed',
      recipient: oldEmployeeId,
      reservation: reservation._id,
      title: 'Employee Removed',
      message: oldEmployeeId.toString(),
      metadata: {
        ...baseMetadata,
        changeType: 'removed',
        ...previousTimeMetadata,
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
        ...baseMetadata,
        changeType: 'assigned',
        ...previousTimeMetadata,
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
          ...baseMetadata,
          changeType: 'changed',
          ...previousTimeMetadata,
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
   * Upsert notification (create if it doesn't exist, otherwise update)
   * - Ključ je kombinacija (recipient + reservation)
   */
  private async upsertNotification(
    params: CreateNotificationParams,
  ): Promise<void> {
    await this.model
      .findOneAndUpdate(
        {
          recipient: params.recipient,
          reservation: params.reservation,
        },
        {
          type: params.type,
          title: params.title,
          message: params.message,
          metadata: params.metadata,
          read: false, // svaka promena resetuje na nepročitano
        } as any,
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        },
      )
      .exec();
  }

  /**
   * Get notification title based on status and recipient type
   */
  private getTitle(
    statusOrEventType: string,
    recipientType: 'employee' | 'admin',
  ): string {
    switch (statusOrEventType) {
      case 'confirmed':
      case 'reservation.created':
        return recipientType === 'employee'
          ? 'New Reservation'
          : 'New Reservation Created';
      case 'cancelled':
      case 'reservation.cancelled':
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
  private getNotificationType(status: string, eventType?: string): string {
    if (eventType) {
      return eventType;
    }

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
    page = 1,
    limit = 15,
  ): Promise<{ data: any[]; meta: FilterMeta }> {
    const filter: any = { recipient: userId };
    if (onlyUnread) {
      filter.read = false;
    }

    const normalizedPage = Math.max(1, Number(page) || 1);
    const normalizedLimit = Math.min(50, Math.max(1, Number(limit) || 15));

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
      .skip((normalizedPage - 1) * normalizedLimit)
      .limit(normalizedLimit)
      .lean()
      .exec();

    const totalResults = await this.model.countDocuments(filter).exec();
    const meta: FilterMeta = {
      pagination: {
        currentPage: normalizedPage,
        pageSize: normalizedLimit,
        totalPages: Math.ceil(totalResults / normalizedLimit),
        totalResults,
      },
    };

    return {
      data: notifications.map((notification) =>
        this.serializeNotification(notification),
      ),
      meta,
    };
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
