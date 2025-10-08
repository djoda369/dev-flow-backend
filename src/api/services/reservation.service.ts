import { EventEmitter } from 'events';

import { Ref } from '@typegoose/typegoose';
import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { EmployeeConfig } from 'api/models/employee-config.model';
import { Reservation } from 'api/models/reservation.modal';
import { Service } from 'api/models/service.modal';
import { User } from 'api/models/user.model';
import { WorkingHours } from 'api/models/working-hours.model';
import {
  AvailableDay,
  AvailableEmployee,
  AvailableTimeSlot,
} from 'api/types/reservation.types';
import { CRUD } from 'utils/models/CRUD';
import { localToUtc, nowInTimezone, utcToLocalIso } from 'utils/timezone';

export class ReservationService extends CRUD<Reservation> {
  private eventEmitter: EventEmitter;

  constructor(
    @Inject(Reservation.name)
    reservationModal: Model<Reservation>,
    @Inject(Service.name)
    private serviceModel: Model<Service>,
    @Inject(User.name)
    private userModel: Model<User>,
    @Inject(EmployeeConfig.name)
    private employeeConfigModel: Model<EmployeeConfig>,
    @Inject(WorkingHours.name)
    private workingHoursModel: Model<WorkingHours>,
  ) {
    super(Reservation, reservationModal, {
      searchFields: ['startDateTime, service'],
    });
    this.eventEmitter = new EventEmitter();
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
        oldEmployee: oldEmployeeId,
        isEmployeeChanged: true,
      });
    } else {
      // Emit regular update event
      this.eventEmitter.emit('reservation.updated', {
        reservation: updatedReservation,
        isEmployeeChanged: false,
      });
    }

    return updated;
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
    });

    // Then delete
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
   * Get available employees for a specific service
   */
  async getAvailableEmployees(
    serviceId: Ref<Service>,
  ): Promise<AvailableEmployee[]> {
    // Get service details
    const service = await this.serviceModel.findById(serviceId);
    if (!service) {
      throw new Error('Service not found');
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
    serviceId: Ref<Service>,
    startDate: string, // Format: "YYYY-MM-DD"
  ): Promise<AvailableDay[]> {
    // Get service details
    const service = await this.serviceModel.findById(serviceId);
    if (!service) {
      throw new Error('Service not found');
    }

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

      // Check if it's an employee exception day
      const isEmployeeException = employeeConfig.dateExceptions?.some(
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

      // Check employee working hours (if employee doesn't follow salon hours)
      if (available && !employeeConfig.followsSalonHours) {
        const employeeDayHours = employeeConfig.weeklySchedule.find(
          (day) => day.day === dayName,
        );
        if (!employeeDayHours || !employeeDayHours.available) {
          available = false;
          reason = 'Employee is not working on this day';
        }
      }

      // Check employee exceptions
      if (available && isEmployeeException) {
        available = false;
        reason = 'Employee has exception on this date';
      }

      // If day is potentially available, check if there are any available time slots
      if (available) {
        // Quick check: see if the entire day is booked
        const dayStartLocal = `${dateString}T00:00:00`;
        const dayEndLocal = `${dateString}T23:59:59`;
        const startOfDayUtc = localToUtc(dayStartLocal);
        const endOfDayUtc = localToUtc(dayEndLocal);

        // Count existing reservations for this day
        const existingReservationsCount = await this.model.countDocuments({
          employee: employeeId,
          startDateTime: { $gte: startOfDayUtc, $lte: endOfDayUtc },
        });

        // Simple heuristic: if there are more than 20 reservations in a day, consider it fully booked
        // This is a quick check to avoid generating all time slots
        if (existingReservationsCount >= 20) {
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
   */
  async getAvailableTimeSlots(
    employeeId: Ref<User>,
    serviceId: Ref<Service>,
    date: string, // Format: "YYYY-MM-DD"
  ): Promise<AvailableTimeSlot[]> {
    // Get service details
    const service = await this.serviceModel.findById(serviceId);
    if (!service) {
      throw new Error('Service not found');
    }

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

    // Check if it's an employee exception day
    const isEmployeeException = employeeConfig.dateExceptions?.some(
      (exception) =>
        new Date(exception.date).toDateString() === targetDate.toDateString(),
    );

    // Get all existing reservations for this employee on this date
    // Convert local date to UTC for database query
    const startOfDayLocal = `${date}T00:00:00`;
    const endOfDayLocal = `${date}T23:59:59`;
    const startOfDayUtc = localToUtc(startOfDayLocal);
    const endOfDayUtc = localToUtc(endOfDayLocal);

    const existingReservations = await this.model
      .find({
        employee: employeeId,
        startDateTime: { $gte: startOfDayUtc, $lte: endOfDayUtc },
      })
      .select('startDateTime endDateTime duration')
      .lean();

    // Calculate service duration for the new service
    let serviceDuration = 0;
    if (service.hasVariants && service.variants.length > 0) {
      serviceDuration = service.variants[0].duration;
    } else {
      serviceDuration = service.baseDuration || 60;
    }

    // Get current time in local timezone
    const currentTime = nowInTimezone();
    const currentDate = currentTime.toISOString().split('T')[0]; // YYYY-MM-DD format
    const isToday = date === currentDate;

    // Generate time slots (every 15 minutes from 8:00 to 20:00)
    const timeSlots: AvailableTimeSlot[] = [];
    const startHour = 8;
    const endHour = 20;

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
          const slotTimeInLocal = new Date(slotTimeString);
          if (slotTimeInLocal <= currentTime) {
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
            if (
              currentMinutes < salonDayHours.openMinutes ||
              currentMinutes >= salonDayHours.closeMinutes
            ) {
              available = false;
              reason = 'Outside salon working hours';
            }
          }
        }

        // Check employee working hours
        if (available && !employeeConfig.followsSalonHours) {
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
            if (
              currentMinutes < employeeDayHours.startMinutes ||
              currentMinutes >= employeeDayHours.endMinutes
            ) {
              available = false;
              reason = 'Outside employee working hours';
            }
          }
        }

        // Check employee exceptions
        if (available && isEmployeeException) {
          available = false;
          reason = 'Employee has exception on this date';
        }

        // Check for conflicts with existing reservations
        if (available) {
          const hasConflict = existingReservations.some((reservation) => {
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
          });

          if (hasConflict) {
            available = false;
            reason = 'Time slot conflicts with existing reservation';
          }
        }

        // Additional check: ensure the service can finish within working hours
        if (available) {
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
    service: Ref<Service>;
    employee: Ref<User>;
    startDateTime: Date | string;
    user?: Ref<User>;
    userInfo?: any;
  }) {
    const { service, employee, user, userInfo } = data;

    // Convert local datetime to UTC if it's a string
    const startDateTime =
      typeof data.startDateTime === 'string'
        ? localToUtc(data.startDateTime)
        : data.startDateTime;

    // Get service details
    const serviceDoc = await this.serviceModel.findById(service);
    if (!serviceDoc) {
      throw new Error('Service not found');
    }

    // Calculate duration based on service type
    let duration = 0;
    if (serviceDoc.hasVariants && serviceDoc.variants.length > 0) {
      // For now, use first variant duration (should be selected by user)
      duration = serviceDoc.variants[0].duration;
    } else {
      duration = serviceDoc.baseDuration || 60; // Default 1 hour
    }

    const endDateTime = new Date(startDateTime);
    endDateTime.setMinutes(endDateTime.getMinutes() + duration);

    // Check if time slot is still available
    const conflictingReservation = await this.model.findOne({
      employee,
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

    // Create reservation
    const reservationData = {
      startDateTime,
      endDateTime,
      employee,
      service,
      user,
      userInfo,
      price: serviceDoc.hasVariants
        ? serviceDoc.variants[0].price
        : serviceDoc.basePrice || 0,
      duration: duration,
      status: 'confirmed' as const,
    };

    const createdReservation = await this.create(reservationData);

    // Return populated reservation
    return await this.findOne({
      filter: { _id: createdReservation._id },
      populate: 'service user employee',
    });
  }

  /**
   * Find single reservation with proper populate and ID transformation
   */
  async findOneWithPopulate(id: Ref<Reservation>) {
    const reservation = await this.model
      .findById(id)
      .populate({
        path: 'service',
        populate: {
          path: 'category',
        },
      })
      .populate('user')
      .populate('employee')
      .lean()
      .exec();

    if (!reservation) {
      throw new Error('Reservation not found');
    }

    // Manually ensure all _id fields are strings
    const result = {
      ...reservation,
      _id: reservation._id?.toString(),
      service: reservation.service
        ? {
            ...(reservation.service as any),
            _id: (reservation.service as any)._id?.toString(),
            category: (reservation.service as any).category
              ? {
                  ...(reservation.service as any).category,
                  _id: (reservation.service as any).category._id?.toString(),
                }
              : (reservation.service as any).category,
          }
        : reservation.service,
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

    return this.transformReservationDates(result);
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
        path: 'service',
        populate: {
          path: 'category',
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
        service: reservation.service
          ? {
              ...(reservation.service as any),
              _id: (reservation.service as any)._id?.toString(),
              category: (reservation.service as any).category
                ? {
                    ...(reservation.service as any).category,
                    _id: (reservation.service as any).category._id?.toString(),
                  }
                : (reservation.service as any).category,
            }
          : reservation.service,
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
        path: 'service',
        populate: {
          path: 'category',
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
        service: reservation.service
          ? {
              ...(reservation.service as any),
              _id: (reservation.service as any)._id?.toString(),
              category: (reservation.service as any).category
                ? {
                    ...(reservation.service as any).category,
                    _id: (reservation.service as any).category._id?.toString(),
                  }
                : (reservation.service as any).category,
            }
          : reservation.service,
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
        path: 'service',
        populate: {
          path: 'category',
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
        service: reservation.service
          ? {
              ...(reservation.service as any),
              _id: (reservation.service as any)._id?.toString(),
              category: (reservation.service as any).category
                ? {
                    ...(reservation.service as any).category,
                    _id: (reservation.service as any).category._id?.toString(),
                  }
                : (reservation.service as any).category,
            }
          : reservation.service,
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
        path: 'service',
        populate: {
          path: 'category',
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
        service: reservation.service
          ? {
              ...(reservation.service as any),
              _id: (reservation.service as any)._id?.toString(),
              category: (reservation.service as any).category
                ? {
                    ...(reservation.service as any).category,
                    _id: (reservation.service as any).category._id?.toString(),
                  }
                : (reservation.service as any).category,
            }
          : reservation.service,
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
