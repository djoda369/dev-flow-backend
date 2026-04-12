import { EventEmitter } from 'events';

import { Ref } from '@typegoose/typegoose';
import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { BookedTime } from 'api/models/booked-time.model';
import { EmployeeConfig } from 'api/models/employee-config.model';
import { Notification, NotificationType } from 'api/models/notification.model';
import { Reservation } from 'api/models/reservation.modal';
import { Service } from 'api/models/service.modal';
import { User } from 'api/models/user.model';
import { WorkingHours } from 'api/models/working-hours.model';
import {
  AvailableDay,
  AvailableEmployee,
  AvailableTimeSlot,
} from 'api/types/reservation.types';
import { env } from 'env';
import dayjs from 'utils/dayjs';
import { Logger } from 'utils/logger';
import { CRUD } from 'utils/models/CRUD';
import { localToUtc, nowInTimezone, utcToLocalIso } from 'utils/timezone';

export class ReservationService extends CRUD<Reservation> {
  private eventEmitter: EventEmitter;
  public serviceModel: Model<Service>;
  private log: Logger;

  constructor(
    @Inject(Reservation.name)
    reservationModal: Model<Reservation>,
    @Inject(Service.name)
    serviceModel: Model<Service>,
    @Inject(User.name)
    private userModel: Model<User>,
    @Inject(EmployeeConfig.name)
    private employeeConfigModel: Model<EmployeeConfig>,
    @Inject(WorkingHours.name)
    private workingHoursModel: Model<WorkingHours>,
    @Inject(BookedTime.name)
    private bookedTimeModel: Model<BookedTime>,
    @Inject(Notification.name)
    private notificationModel: Model<Notification>,
  ) {
    super(Reservation, reservationModal, {
      searchFields: ['startDateTime', 'services'],
    });
    this.serviceModel = serviceModel;
    this.eventEmitter = new EventEmitter();
    this.log = new Logger(__filename);
  }

  /**
   * Get event emitter for listening to reservation events
   */
  public getEventEmitter(): EventEmitter {
    return this.eventEmitter;
  }

  /**
   * Override create method to emit event
   */
  public async create(data: Partial<Reservation>): Promise<any> {
    const reservation = await super.create(data);

    // Emit reservation.created event
    this.eventEmitter.emit('reservation.created', {
      reservation,
      isEmployeeChanged: false,
      eventType: NotificationType.RESERVATION_CREATED,
    });

    return reservation;
  }

  /**
   * Override updateOneById to emit events and detect employee changes
   */
  public async updateOneById(
    id: Ref<Reservation>,
    data: Partial<Reservation>,
  ): Promise<any> {
    // Get old reservation to compare employee
    const oldReservation = await this.model.findById(id).lean().exec();

    if (!oldReservation) {
      throw new Error('Reservation not found');
    }

    const oldEmployeeId = oldReservation.employee?.toString();
    const newEmployeeId = data.employee?.toString();

    // Update reservation
    const updated = await super.updateOneById(id, data);

    // Get updated reservation
    const updatedReservation = await this.model.findById(id).lean().exec();

    // Check if employee changed
    const isEmployeeChanged = newEmployeeId && oldEmployeeId !== newEmployeeId;

    if (isEmployeeChanged) {
      // Emit employee.changed event
      this.eventEmitter.emit('reservation.updated', {
        reservation: updatedReservation,
        oldReservation,
        oldEmployee: oldEmployeeId,
        isEmployeeChanged: true,
        eventType: NotificationType.EMPLOYEE_CHANGED,
      });
    } else {
      // Emit regular update event
      this.eventEmitter.emit('reservation.updated', {
        reservation: updatedReservation,
        oldReservation,
        isEmployeeChanged: false,
        eventType: NotificationType.RESERVATION_UPDATED,
      });
    }

    return updated;
  }

  /**
   * Cancel reservation (set status to cancelled without deleting)
   */
  public async cancelReservation(id: Ref<Reservation>): Promise<any> {
    // Get reservation before cancelling
    const reservation = await this.model.findById(id).lean().exec();

    if (!reservation) {
      throw new Error('Reservation not found');
    }

    // Check if already cancelled
    if (reservation.status === 'cancelled') {
      throw new Error('Reservation is already cancelled');
    }

    // Update status to cancelled
    await this.model
      .findByIdAndUpdate(id, { status: 'cancelled' })
      .lean()
      .exec();

    // Emit cancelled event
    this.eventEmitter.emit('reservation.cancelled', {
      reservation,
      isEmployeeChanged: false,
      eventType: NotificationType.RESERVATION_CANCELLED,
    });

    return { success: true };
  }

  /**
   * Override delete to emit cancelled event
   */
  public async delete(id: Ref<Reservation>): Promise<any> {
    // Get reservation before deleting
    const reservation = await this.model.findById(id).lean().exec();

    if (!reservation) {
      throw new Error('Reservation not found');
    }

    // First, update status to cancelled
    await this.model
      .findByIdAndUpdate(id, { status: 'cancelled' })
      .lean()
      .exec();

    // Emit cancelled event
    this.eventEmitter.emit('reservation.cancelled', {
      reservation,
      isEmployeeChanged: false,
      eventType: NotificationType.RESERVATION_CANCELLED,
    });

    // Delete all notifications related to this reservation
    const deletedNotifications = await this.notificationModel.deleteMany({
      reservation: id,
    });

    this.log.info('Deleted notifications for reservation', {
      reservationId: id,
      deletedCount: deletedNotifications.deletedCount,
    });

    // Then delete the reservation
    return await super.delete(id);
  }

  /**
   * Transform reservation dates from UTC to local timezone
   */
  public transformReservationDates(reservation: any): any {
    if (!reservation) return reservation;

    return {
      ...reservation,
      startDateTime: utcToLocalIso(new Date(reservation.startDateTime)),
      endDateTime: utcToLocalIso(new Date(reservation.endDateTime)),
    };
  }

  /**
   * Apply common populate configuration for reservation queries.
   */
  private applyReservationPopulate(query: any) {
    return query
      .populate({
        path: 'services.service',
        populate: {
          path: 'category',
          populate: {
            path: 'type',
          },
        },
      })
      .populate('user')
      .populate('employee');
  }

  /**
   * Stringify nested Mongo IDs while leaving date values untouched.
   */
  private mapPopulatedReservationIds(reservation: any): any {
    return {
      ...reservation,
      _id: reservation._id?.toString(),
      services: (reservation.services as any[])?.map((serviceItem: any) => ({
        ...serviceItem,
        service: serviceItem.service
          ? {
              ...serviceItem.service,
              _id: serviceItem.service._id?.toString(),
              category: serviceItem.service.category
                ? {
                    ...serviceItem.service.category,
                    _id: serviceItem.service.category._id?.toString(),
                  }
                : serviceItem.service.category,
            }
          : serviceItem.service,
      })),
      employee: reservation.employee
        ? {
            ...(reservation.employee as any),
            _id: (reservation.employee as any)._id?.toString(),
          }
        : reservation.employee,
      user: reservation.user
        ? {
            ...(reservation.user as any),
            _id: (reservation.user as any)._id?.toString(),
          }
        : reservation.user,
    };
  }

  /**
   * Proverava da li se rezervacija preklapa sa BookedTime zapisima
   */
  private async checkBookedTimeConflicts(
    startDateTime: Date,
    endDateTime: Date,
    employeeId: Ref<User>,
  ): Promise<boolean> {
    // Proveri BookedTime zapise za određenog zaposlenog ILI za sve zaposlene (employee = null)
    const bookedTimeFilter: any = {
      $or: [
        {
          employee: employeeId,
          startDateTime: { $lt: endDateTime },
          endDateTime: { $gt: startDateTime },
        },
        {
          employee: null, // BookedTime za sve zaposlene blokira svakog zaposlenog
          startDateTime: { $lt: endDateTime },
          endDateTime: { $gt: startDateTime },
        },
      ],
    };

    const conflictingBookedTime =
      await this.bookedTimeModel.findOne(bookedTimeFilter);

    return !!conflictingBookedTime; // Vrati true ako postoji konflikt
  }

  /**
   * Calculate total duration for multiple services
   */
  private async calculateTotalDuration(
    serviceInputs: Array<{ serviceId: string; variantTitle?: string }>,
  ): Promise<number> {
    let totalDuration = 0;

    for (const input of serviceInputs) {
      const service = await this.serviceModel.findById(input.serviceId);
      if (!service) {
        throw new Error(`Service not found: ${input.serviceId}`);
      }

      if (service.hasVariants && input.variantTitle) {
        const variant = service.variants.find(
          (v) => v.title.trim() === input.variantTitle.trim(),
        );
        if (!variant) {
          throw new Error(
            `Variant "${input.variantTitle}" not found for service ${input.serviceId}`,
          );
        }
        totalDuration += variant.duration;
      } else {
        totalDuration += service.baseDuration || 60;
      }
    }

    return totalDuration;
  }

  /**
   * Get available employees for multiple services
   */
  async getAvailableEmployees(
    serviceIds: Ref<Service>[],
  ): Promise<AvailableEmployee[]> {
    // If serviceIds array is provided and not empty, verify all services exist
    if (serviceIds && serviceIds.length > 0) {
      const services = await this.serviceModel.find({
        _id: { $in: serviceIds },
      });
      if (services.length !== serviceIds.length) {
        throw new Error('One or more services not found');
      }
    }

    // Get all employees (users with role EMPLOYEE)
    const employees = await this.userModel
      .find({ role: 'EMPLOYEE' })
      .select('name email phone profilePicture languages');

    // Transform to AvailableEmployee format
    return employees.map((emp) => ({
      _id: emp._id.toString(),
      name: emp.name,
      email: emp.email,
      phone: emp.phone,
      profilePicture: emp.profilePicture,
      languages: emp.languages || [],
    }));
  }

  /**
   * Get available days for the next 30 days starting from a given date
   */
  async getAvailableDays(
    employeeId: Ref<User>,
    serviceInputs: Array<{ serviceId: string; variantTitle?: string }>,
    startDate: string, // Format: "YYYY-MM-DD"
    excludeReservationId?: Ref<Reservation>, // Optional: exclude this reservation from conflict check
  ): Promise<AvailableDay[]> {
    // Get employee config
    const employeeConfig = await this.employeeConfigModel.findOne({
      employee: employeeId,
    });
    if (!employeeConfig) {
      throw new Error('Employee configuration not found');
    }

    // Get salon working hours
    const salonWorkingHours = await this.workingHoursModel.findOne();
    if (!salonWorkingHours) {
      throw new Error('Salon working hours not found');
    }

    const availableDays: AvailableDay[] = [];
    const startDateObj = new Date(startDate);

    // Check next 30 days
    for (let i = 0; i < 30; i++) {
      const currentDate = new Date(startDateObj);
      currentDate.setDate(startDateObj.getDate() + i);

      const dayOfWeek = currentDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
      const dayNames = [
        'sunday',
        'monday',
        'tuesday',
        'wednesday',
        'thursday',
        'friday',
        'saturday',
      ];
      const dayName = dayNames[dayOfWeek];
      const dateString = currentDate.toISOString().split('T')[0]; // YYYY-MM-DD format

      let available = true;
      let reason = '';

      // Check if it's a salon exception day
      const isSalonException = salonWorkingHours.exceptions?.some(
        (exception) =>
          new Date(exception.date).toDateString() ===
          currentDate.toDateString(),
      );

      // Check if it's an employee exception day and get the exception
      const employeeException = employeeConfig.dateExceptions?.find(
        (exception) =>
          new Date(exception.date).toDateString() ===
          currentDate.toDateString(),
      );

      // Check salon working hours
      if (isSalonException) {
        available = false;
        reason = 'Salon is closed on this date';
      } else {
        const salonDayHours = salonWorkingHours.week.find(
          (day) => day.day === dayName,
        );
        if (!salonDayHours || !salonDayHours.open) {
          available = false;
          reason = 'Salon is closed on this day';
        }
      }

      // Check employee exceptions first
      if (available && employeeException) {
        if (employeeException.unavailable) {
          available = false;
          reason =
            employeeException.reason || 'Employee has exception on this date';
        }
        // If exception has custom hours, they will be used instead of regular schedule
        // This is handled in the time slots check below
      }

      // Check employee working hours (if employee doesn't follow salon hours)
      // Only check regular schedule if no exception with custom hours exists
      if (
        available &&
        !employeeConfig.followsSalonHours &&
        (!employeeException ||
          !employeeException.startMinutes ||
          !employeeException.endMinutes)
      ) {
        const employeeDayHours = employeeConfig.weeklySchedule.find(
          (day) => day.day === dayName,
        );
        if (!employeeDayHours || !employeeDayHours.available) {
          available = false;
          reason = 'Employee is not working on this day';
        }
      }

      // If day is potentially available, check if there are any available time slots
      if (available) {
        // Quick check: see if the entire day is booked
        const dayStartLocal = `${dateString}T00:00:00`;
        const dayEndLocal = `${dateString}T23:59:59`;
        const startOfDayUtc = localToUtc(dayStartLocal);
        const endOfDayUtc = localToUtc(dayEndLocal);

        // Count existing reservations for this day (exclude cancelled)
        const filter: any = {
          employee: employeeId,
          startDateTime: { $gte: startOfDayUtc, $lte: endOfDayUtc },
          status: { $ne: 'cancelled' },
        };

        // Exclude specific reservation if editing
        if (excludeReservationId) {
          filter._id = { $ne: excludeReservationId };
        }

        const existingReservationsCount =
          await this.model.countDocuments(filter);

        // Count BookedTime zapise za ovog zaposlenog ili za sve zaposlene (employee = null)
        const bookedTimeFilter: any = {
          $or: [
            { employee: employeeId },
            { employee: null }, // BookedTime za sve zaposlene blokira svakog zaposlenog
          ],
          startDateTime: { $gte: startOfDayUtc, $lte: endOfDayUtc },
        };

        const existingBookedTimesCount =
          await this.bookedTimeModel.countDocuments(bookedTimeFilter);

        // Simple heuristic: if there are more than 20 reservations + booked times in a day, consider it fully booked
        // This is a quick check to avoid generating all time slots
        const totalBlockedCount =
          existingReservationsCount + existingBookedTimesCount;
        if (totalBlockedCount >= 20) {
          available = false;
          reason = 'Day is fully booked';
        }
      }

      availableDays.push({
        date: dateString,
        available,
        reason: available ? undefined : reason,
      });
    }

    return availableDays;
  }

  /**
   * Get available time slots for a specific employee and date
   * @param options.allowEndAfterClosing - When true (staff scheduling), do not reject slots where the service would end after salon/employee closing; conflicts still apply.
   * @param options.slotGridEndHour - Exclusive end hour for the slot grid (default 20 → 8:00–19:45). Use 24 for 8:00–23:45 (midnight).
   * @param options.relaxedEveningScheduling - Staff extended evening: allow slot *starts* at/after official closing (still blocks before opening; conflicts unchanged).
   */
  async getAvailableTimeSlots(
    employeeId: Ref<User>,
    serviceInputs: Array<{ serviceId: string; variantTitle?: string }>,
    date: string, // Format: "YYYY-MM-DD"
    excludeReservationId?: Ref<Reservation>, // Optional: exclude this reservation from conflict check
    options?: {
      allowEndAfterClosing?: boolean;
      slotGridEndHour?: number;
      relaxedEveningScheduling?: boolean;
    },
  ): Promise<AvailableTimeSlot[]> {
    // Calculate total duration for all services
    const totalServiceDuration =
      await this.calculateTotalDuration(serviceInputs);

    // Get employee config
    const employeeConfig = await this.employeeConfigModel.findOne({
      employee: employeeId,
    });
    if (!employeeConfig) {
      throw new Error('Employee configuration not found');
    }

    // Get salon working hours
    const salonWorkingHours = await this.workingHoursModel.findOne();
    if (!salonWorkingHours) {
      throw new Error('Salon working hours not found');
    }

    const targetDate = new Date(date);
    const dayOfWeek = targetDate.getDay(); // 0 = Sunday, 1 = Monday, etc.
    const dayNames = [
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
    ];
    const dayName = dayNames[dayOfWeek];

    // Check if it's a salon exception day
    const isSalonException = salonWorkingHours.exceptions?.some(
      (exception) =>
        new Date(exception.date).toDateString() === targetDate.toDateString(),
    );

    // Check if it's an employee exception day and get the exception
    const employeeException = employeeConfig.dateExceptions?.find(
      (exception) =>
        new Date(exception.date).toDateString() === targetDate.toDateString(),
    );

    // Get all existing reservations for this employee on this date
    // Convert local date to UTC for database query
    const startOfDayLocal = `${date}T00:00:00`;
    const endOfDayLocal = `${date}T23:59:59`;
    const startOfDayUtc = localToUtc(startOfDayLocal);
    const endOfDayUtc = localToUtc(endOfDayLocal);

    const reservationFilter: any = {
      employee: employeeId,
      startDateTime: { $gte: startOfDayUtc, $lte: endOfDayUtc },
      status: { $ne: 'cancelled' },
    };

    // Exclude specific reservation if editing
    if (excludeReservationId) {
      reservationFilter._id = { $ne: excludeReservationId };
    }

    const existingReservations = await this.model
      .find(reservationFilter)
      .select('startDateTime endDateTime totalDuration')
      .lean();

    // Get all BookedTime zapise za ovog zaposlenog ili za sve zaposlene (employee = null)
    const bookedTimeFilter: any = {
      $or: [
        { employee: employeeId },
        { employee: null }, // BookedTime za sve zaposlene blokira svakog zaposlenog
      ],
      startDateTime: { $gte: startOfDayUtc, $lte: endOfDayUtc },
    };

    const existingBookedTimes = await this.bookedTimeModel
      .find(bookedTimeFilter)
      .select('startDateTime endDateTime')
      .lean();

    // Use total service duration
    const serviceDuration = totalServiceDuration;

    // Get current time in local timezone
    const currentTime = nowInTimezone();
    // Get current date in local timezone (not UTC) to properly compare with input date
    const currentDate = dayjs(currentTime)
      .tz(env.timezone.default)
      .format('YYYY-MM-DD');
    const isToday = date === currentDate;

    // Generate time slots (every 15 minutes; default 8:00–19:45; staff may extend to 23:45)
    const timeSlots: AvailableTimeSlot[] = [];
    const startHour = 8;
    const rawEnd = options?.slotGridEndHour ?? 20;
    const endHour = Math.min(24, Math.max(9, rawEnd));

    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += 15) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute
          .toString()
          .padStart(2, '0')}`;
        // Create local datetime strings and convert to UTC for comparison
        const slotTimeString = `${date}T${timeString}:00`;
        const slotDateTime = localToUtc(slotTimeString);

        const endSlotDateTime = new Date(slotDateTime);
        endSlotDateTime.setMinutes(
          endSlotDateTime.getMinutes() + serviceDuration,
        );

        // Check if slot is available
        let available = true;
        let reason = '';

        // Check if the time slot is in the past (only for today)
        if (isToday) {
          // Parse slot time in local timezone using dayjs for proper timezone handling
          const slotTimeInLocal = dayjs.tz(
            slotTimeString,
            env.timezone.default,
          );
          // Compare with current time in the same timezone
          const currentTimeInLocal = dayjs(currentTime).tz(
            env.timezone.default,
          );
          if (
            slotTimeInLocal.isBefore(currentTimeInLocal) ||
            slotTimeInLocal.isSame(currentTimeInLocal)
          ) {
            available = false;
            reason = 'Time slot is in the past';
          }
        }

        // Check salon working hours
        if (isSalonException) {
          available = false;
          reason = 'Salon is closed on this date';
        } else {
          const salonDayHours = salonWorkingHours.week.find(
            (day) => day.day === dayName,
          );
          if (!salonDayHours || !salonDayHours.open) {
            available = false;
            reason = 'Salon is closed on this day';
          } else if (salonDayHours.openMinutes && salonDayHours.closeMinutes) {
            const currentMinutes = hour * 60 + minute;
            const beforeOpen = currentMinutes < salonDayHours.openMinutes;
            const atOrAfterSalonClose =
              currentMinutes >= salonDayHours.closeMinutes;
            if (beforeOpen || atOrAfterSalonClose) {
              const eveningStaffStartOk =
                options?.relaxedEveningScheduling && atOrAfterSalonClose;
              if (!eveningStaffStartOk) {
                available = false;
                reason = 'Outside salon working hours';
              }
            }
          }
        }

        // Check employee exceptions first
        if (available && employeeException) {
          if (employeeException.unavailable) {
            available = false;
            reason =
              employeeException.reason || 'Employee has exception on this date';
          } else if (
            employeeException.startMinutes !== undefined &&
            employeeException.endMinutes !== undefined
          ) {
            // Use custom hours from exception
            const currentMinutes = hour * 60 + minute;
            const beforeEmp = currentMinutes < employeeException.startMinutes;
            const atOrAfterEmpClose =
              currentMinutes >= employeeException.endMinutes;
            if (beforeEmp || atOrAfterEmpClose) {
              const eveningOk =
                options?.relaxedEveningScheduling && atOrAfterEmpClose;
              if (!eveningOk) {
                available = false;
                reason = 'Outside employee working hours (exception day)';
              }
            }
          }
        }

        // Check employee working hours (if employee doesn't follow salon hours)
        // Only check regular schedule if no exception with custom hours exists
        if (
          available &&
          !employeeConfig.followsSalonHours &&
          (!employeeException ||
            employeeException.unavailable ||
            employeeException.startMinutes === undefined ||
            employeeException.endMinutes === undefined)
        ) {
          const employeeDayHours = employeeConfig.weeklySchedule.find(
            (day) => day.day === dayName,
          );
          if (!employeeDayHours || !employeeDayHours.available) {
            available = false;
            reason = 'Employee is not working on this day';
          } else if (
            employeeDayHours.startMinutes &&
            employeeDayHours.endMinutes
          ) {
            const currentMinutes = hour * 60 + minute;
            const beforeEmp = currentMinutes < employeeDayHours.startMinutes;
            const atOrAfterEmpClose =
              currentMinutes >= employeeDayHours.endMinutes;
            if (beforeEmp || atOrAfterEmpClose) {
              const eveningOk =
                options?.relaxedEveningScheduling && atOrAfterEmpClose;
              if (!eveningOk) {
                available = false;
                reason = 'Outside employee working hours';
              }
            }
          }
        }

        // Check for conflicts with existing reservations
        if (available) {
          const hasReservationConflict = existingReservations.some(
            (reservation) => {
              const reservationStart = new Date(reservation.startDateTime);
              const reservationEnd = new Date(reservation.endDateTime);

              // Check if the new service time slot overlaps with existing reservation
              // New slot: [slotDateTime, endSlotDateTime]
              // Existing: [reservationStart, reservationEnd]
              // Overlap if: slotStart < reservationEnd AND slotEnd > reservationStart
              return (
                slotDateTime < reservationEnd &&
                endSlotDateTime > reservationStart
              );
            },
          );

          if (hasReservationConflict) {
            available = false;
            reason = 'Time slot conflicts with existing reservation';
          }
        }

        // Check for conflicts with BookedTime zapisima
        if (available) {
          const hasBookedTimeConflict = existingBookedTimes.some(
            (bookedTime) => {
              const bookedTimeStart = new Date(bookedTime.startDateTime);
              const bookedTimeEnd = new Date(bookedTime.endDateTime);

              // Check if the new service time slot overlaps with BookedTime
              // New slot: [slotDateTime, endSlotDateTime]
              // Existing BookedTime: [bookedTimeStart, bookedTimeEnd]
              // Overlap if: slotStart < bookedTimeEnd AND slotEnd > bookedTimeStart
              return (
                slotDateTime < bookedTimeEnd &&
                endSlotDateTime > bookedTimeStart
              );
            },
          );

          if (hasBookedTimeConflict) {
            available = false;
            reason = 'Time slot conflicts with booked time';
          }
        }

        // Additional check: ensure the service can finish within working hours (public booking only)
        if (available && !options?.allowEndAfterClosing) {
          // Check if service would end after salon closing time
          const salonDayHours = salonWorkingHours.week.find(
            (day) => day.day === dayName,
          );

          if (salonDayHours && salonDayHours.closeMinutes) {
            const endMinutes = hour * 60 + minute + serviceDuration;
            if (endMinutes > salonDayHours.closeMinutes) {
              available = false;
              reason = 'Service would end after salon closing time';
            }
          }

          // Check if service would end after employee working hours (if not following salon hours)
          if (available && !employeeConfig.followsSalonHours) {
            const employeeDayHours = employeeConfig.weeklySchedule.find(
              (day) => day.day === dayName,
            );

            if (employeeDayHours && employeeDayHours.endMinutes) {
              const endMinutes = hour * 60 + minute + serviceDuration;
              if (endMinutes > employeeDayHours.endMinutes) {
                available = false;
                reason = 'Service would end after employee working hours';
              }
            }
          }
        }

        timeSlots.push({
          time: timeString,
          available,
          reason: available ? undefined : reason,
        });
      }
    }

    return timeSlots;
  }

  /**
   * Create reservation with full validation
   */
  async createReservationWithValidation(data: {
    services: Array<{ serviceId: string; variantTitle?: string }>;
    employee: Ref<User>;
    startDateTime: Date | string;
    user?: Ref<User>;
    userInfo?: any;
    notes?: string;
  }) {
    const { services: serviceInputs, employee, user, userInfo, notes } = data;

    this.log.info('reservation:create:startDateTimeInput', {
      raw: data.startDateTime,
      type: typeof data.startDateTime,
    });

    // Convert local datetime to UTC if it's a string
    const startDateTime = localToUtc(data.startDateTime);

    this.log.info('reservation:create:startDateTimeUtc', {
      utc: startDateTime?.toISOString(),
    });

    // Build services array with price, duration, and order
    const servicesData: any[] = [];
    let totalPrice = 0;
    let totalDuration = 0;

    for (let i = 0; i < serviceInputs.length; i++) {
      const input = serviceInputs[i];
      const serviceDoc = await this.serviceModel.findById(input.serviceId);
      if (!serviceDoc) {
        throw new Error(`Service not found: ${input.serviceId}`);
      }

      let price = 0;
      let duration = 0;

      if (serviceDoc.hasVariants) {
        if (!input.variantTitle) {
          throw new Error(
            `Variant title is required for service: ${serviceDoc.name}`,
          );
        }
        const variant = serviceDoc.variants.find(
          (v) => v.title.trim() === input.variantTitle.trim(),
        );
        if (!variant) {
          throw new Error(
            `Variant "${input.variantTitle}" not found for service ${serviceDoc.name}`,
          );
        }
        price = variant.price;
        duration = variant.duration;
      } else {
        price = serviceDoc.basePrice || 0;
        duration = serviceDoc.baseDuration || 60;
      }

      servicesData.push({
        service: serviceDoc._id,
        variantTitle: input.variantTitle,
        price,
        duration,
        order: i + 1,
      });

      totalPrice += price;
      totalDuration += duration;
    }

    const endDateTime = new Date(startDateTime);
    endDateTime.setMinutes(endDateTime.getMinutes() + totalDuration);

    // Check if time slot is still available (rezervacije, exclude cancelled)
    const conflictingReservation = await this.model.findOne({
      employee,
      status: { $ne: 'cancelled' },
      $or: [
        {
          startDateTime: { $lt: endDateTime },
          endDateTime: { $gt: startDateTime },
        },
      ],
    });

    if (conflictingReservation) {
      throw new Error('Time slot is no longer available');
    }

    // Check if time slot conflicts with BookedTime
    const hasBookedTimeConflict = await this.checkBookedTimeConflicts(
      startDateTime,
      endDateTime,
      employee,
    );

    if (hasBookedTimeConflict) {
      throw new Error('Time slot conflicts with booked time');
    }

    // Create reservation
    const reservationData = {
      startDateTime,
      endDateTime,
      employee,
      services: servicesData,
      user,
      userInfo,
      totalPrice,
      totalDuration,
      status: 'confirmed' as const,
      ...(notes !== undefined ? { notes } : {}),
    };

    const createdReservation = await this.create(reservationData);

    // Return populated reservation
    return await this.findOneWithPopulate(createdReservation._id);
  }

  /**
   * Update reservation with full validation
   */
  async updateReservationWithValidation(
    id: Ref<Reservation>,
    data: {
      services: Array<{ serviceId: string; variantTitle?: string }>;
      employee: Ref<User>;
      startDateTime?: Date | string;
      user?: Ref<User>;
      userInfo?: any;
      status?: string;
      notes?: string;
    },
  ) {
    const {
      services: serviceInputs,
      employee,
      user,
      userInfo,
      status,
      notes,
    } = data;

    if (data.startDateTime !== undefined) {
      this.log.info('reservation:update:startDateTimeInput', {
        raw: data.startDateTime,
        type: typeof data.startDateTime,
      });
    }

    // Convert local datetime to UTC if it's a string
    const startDateTime = data.startDateTime
      ? localToUtc(data.startDateTime)
      : undefined;

    if (startDateTime) {
      this.log.info('reservation:update:startDateTimeUtc', {
        utc: startDateTime.toISOString(),
      });
    }

    // Build services array with price, duration, and order
    const servicesData: any[] = [];
    let totalPrice = 0;
    let totalDuration = 0;

    for (let i = 0; i < serviceInputs.length; i++) {
      const input = serviceInputs[i];
      const serviceDoc = await this.serviceModel.findById(input.serviceId);
      if (!serviceDoc) {
        throw new Error(`Service not found: ${input.serviceId}`);
      }

      let price = 0;
      let duration = 0;

      if (serviceDoc.hasVariants) {
        if (!input.variantTitle) {
          throw new Error(
            `Variant title is required for service: ${serviceDoc.name}`,
          );
        }
        const variant = serviceDoc.variants.find(
          (v) => v.title.trim() === input.variantTitle.trim(),
        );
        if (!variant) {
          throw new Error(
            `Variant "${input.variantTitle}" not found for service ${serviceDoc.name}`,
          );
        }
        price = variant.price;
        duration = variant.duration;
      } else {
        price = serviceDoc.basePrice || 0;
        duration = serviceDoc.baseDuration || 60;
      }

      servicesData.push({
        service: serviceDoc._id,
        variantTitle: input.variantTitle,
        price,
        duration,
        order: i + 1,
      });

      totalPrice += price;
      totalDuration += duration;
    }

    // Prepare update data
    const updateData: any = {
      employee,
      services: servicesData,
      totalPrice,
      totalDuration,
    };

    // Add optional fields
    if (user !== undefined) updateData.user = user;
    if (userInfo !== undefined) updateData.userInfo = userInfo;
    if (status !== undefined) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes;

    // If startDateTime is provided, calculate endDateTime
    if (startDateTime) {
      const endDateTime = new Date(startDateTime);
      endDateTime.setMinutes(endDateTime.getMinutes() + totalDuration);

      updateData.startDateTime = startDateTime;
      updateData.endDateTime = endDateTime;

      // Check if time slot is still available (excluding current reservation and cancelled)
      const conflictingReservation = await this.model.findOne({
        _id: { $ne: id },
        employee,
        status: { $ne: 'cancelled' },
        $or: [
          {
            startDateTime: { $lt: endDateTime },
            endDateTime: { $gt: startDateTime },
          },
        ],
      });

      if (conflictingReservation) {
        throw new Error('Time slot is no longer available');
      }

      // Check if time slot conflicts with BookedTime
      const hasBookedTimeConflict = await this.checkBookedTimeConflicts(
        startDateTime,
        endDateTime,
        employee,
      );

      if (hasBookedTimeConflict) {
        throw new Error('Time slot conflicts with booked time');
      }
    }

    // Update reservation
    await this.updateOneById(id, updateData);

    // Return populated reservation
    return await this.findOneWithPopulate(id);
  }

  /**
   * Find single reservation with proper populate and ID transformation
   */
  async findOneWithPopulateRaw(id: Ref<Reservation>) {
    const reservation = await this.applyReservationPopulate(
      this.model.findById(id),
    )
      .lean()
      .exec();

    if (!reservation) {
      throw new Error('Reservation not found');
    }

    return this.mapPopulatedReservationIds(reservation);
  }

  async findOneWithPopulate(id: Ref<Reservation>) {
    const reservation = await this.findOneWithPopulateRaw(id);
    return this.transformReservationDates(reservation);
  }

  /**
   * Get user's future reservations
   */
  async getUserFutureReservations(userId: Ref<User>) {
    const now = new Date();

    const reservations = await this.model
      .find({
        user: userId,
        startDateTime: { $gte: now },
        status: { $ne: 'cancelled' },
      })
      .populate({
        path: 'services.service',
        populate: {
          path: 'category',
          populate: {
            path: 'type',
          },
        },
      })
      .populate('user')
      .populate('employee')
      .sort({ startDateTime: 1 }) // Sort by start date ascending
      .lean()
      .exec();

    // Transform _id fields to strings and dates to local timezone
    return reservations.map((reservation) => {
      const transformed = {
        ...reservation,
        _id: reservation._id?.toString(),
        services: (reservation.services as any[])?.map((serviceItem: any) => ({
          ...serviceItem,
          service: serviceItem.service
            ? {
                ...serviceItem.service,
                _id: serviceItem.service._id?.toString(),
                category: serviceItem.service.category
                  ? {
                      ...serviceItem.service.category,
                      _id: serviceItem.service.category._id?.toString(),
                    }
                  : serviceItem.service.category,
              }
            : serviceItem.service,
        })),
        employee: reservation.employee
          ? {
              ...(reservation.employee as any),
              _id: (reservation.employee as any)._id?.toString(),
            }
          : reservation.employee,
        user: reservation.user
          ? {
              ...(reservation.user as any),
              _id: (reservation.user as any)._id?.toString(),
            }
          : reservation.user,
      };

      return this.transformReservationDates(transformed);
    });
  }

  /**
   * Get user's past reservations
   */
  async getUserPastReservations(userId: Ref<User>) {
    const now = new Date();

    const reservations = await this.model
      .find({
        user: userId,
        startDateTime: { $lt: now },
      })
      .populate({
        path: 'services.service',
        populate: {
          path: 'category',
          populate: {
            path: 'type',
          },
        },
      })
      .populate('user')
      .populate('employee')
      .sort({ startDateTime: -1 }) // Sort by start date descending (most recent first)
      .lean()
      .exec();

    // Transform _id fields to strings and dates to local timezone
    return reservations.map((reservation) => {
      const transformed = {
        ...reservation,
        _id: reservation._id?.toString(),
        services: (reservation.services as any[])?.map((serviceItem: any) => ({
          ...serviceItem,
          service: serviceItem.service
            ? {
                ...serviceItem.service,
                _id: serviceItem.service._id?.toString(),
                category: serviceItem.service.category
                  ? {
                      ...serviceItem.service.category,
                      _id: serviceItem.service.category._id?.toString(),
                    }
                  : serviceItem.service.category,
              }
            : serviceItem.service,
        })),
        employee: reservation.employee
          ? {
              ...(reservation.employee as any),
              _id: (reservation.employee as any)._id?.toString(),
            }
          : reservation.employee,
        user: reservation.user
          ? {
              ...(reservation.user as any),
              _id: (reservation.user as any)._id?.toString(),
            }
          : reservation.user,
      };

      return this.transformReservationDates(transformed);
    });
  }

  /**
   * Get guest user's future reservations by email
   */
  async getGuestFutureReservations(email: string) {
    const now = new Date();

    const reservations = await this.model
      .find({
        'userInfo.email': email,
        startDateTime: { $gte: now },
        status: { $ne: 'cancelled' },
      })
      .populate({
        path: 'services.service',
        populate: {
          path: 'category',
          populate: {
            path: 'type',
          },
        },
      })
      .populate('user')
      .populate('employee')
      .sort({ startDateTime: 1 }) // Sort by start date ascending
      .lean()
      .exec();

    // Transform _id fields to strings and dates to local timezone
    return reservations.map((reservation) => {
      const transformed = {
        ...reservation,
        _id: reservation._id?.toString(),
        services: (reservation.services as any[])?.map((serviceItem: any) => ({
          ...serviceItem,
          service: serviceItem.service
            ? {
                ...serviceItem.service,
                _id: serviceItem.service._id?.toString(),
                category: serviceItem.service.category
                  ? {
                      ...serviceItem.service.category,
                      _id: serviceItem.service.category._id?.toString(),
                    }
                  : serviceItem.service.category,
              }
            : serviceItem.service,
        })),
        employee: reservation.employee
          ? {
              ...(reservation.employee as any),
              _id: (reservation.employee as any)._id?.toString(),
            }
          : reservation.employee,
        user: reservation.user
          ? {
              ...(reservation.user as any),
              _id: (reservation.user as any)._id?.toString(),
            }
          : reservation.user,
      };

      return this.transformReservationDates(transformed);
    });
  }

  /**
   * Get guest user's past reservations by email
   */
  async getGuestPastReservations(email: string) {
    const now = new Date();

    const reservations = await this.model
      .find({
        'userInfo.email': email,
        startDateTime: { $lt: now },
      })
      .populate({
        path: 'services.service',
        populate: {
          path: 'category',
          populate: {
            path: 'type',
          },
        },
      })
      .populate('user')
      .populate('employee')
      .sort({ startDateTime: -1 }) // Sort by start date descending (most recent first)
      .lean()
      .exec();

    // Transform _id fields to strings and dates to local timezone
    return reservations.map((reservation) => {
      const transformed = {
        ...reservation,
        _id: reservation._id?.toString(),
        services: (reservation.services as any[])?.map((serviceItem: any) => ({
          ...serviceItem,
          service: serviceItem.service
            ? {
                ...serviceItem.service,
                _id: serviceItem.service._id?.toString(),
                category: serviceItem.service.category
                  ? {
                      ...serviceItem.service.category,
                      _id: serviceItem.service.category._id?.toString(),
                    }
                  : serviceItem.service.category,
              }
            : serviceItem.service,
        })),
        employee: reservation.employee
          ? {
              ...(reservation.employee as any),
              _id: (reservation.employee as any)._id?.toString(),
            }
          : reservation.employee,
        user: reservation.user
          ? {
              ...(reservation.user as any),
              _id: (reservation.user as any)._id?.toString(),
            }
          : reservation.user,
      };

      return this.transformReservationDates(transformed);
    });
  }
}
