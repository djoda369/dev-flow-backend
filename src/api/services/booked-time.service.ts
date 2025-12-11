import { Ref } from '@typegoose/typegoose';
import { Model } from 'mongoose';
import { Inject } from 'typedi';

import { BookedTime } from 'api/models/booked-time.model';
import { Reservation } from 'api/models/reservation.modal';
import { User } from 'api/models/user.model';
import { CRUD } from 'utils/models/CRUD';
import { localToUtc, utcToLocalIso } from 'utils/timezone';

export class BookedTimeService extends CRUD<BookedTime> {
  constructor(
    @Inject(BookedTime.name)
    bookedTimeModel: Model<BookedTime>,
    @Inject(Reservation.name)
    private reservationModel: Model<Reservation>,
    @Inject(User.name)
    private userModel: Model<User>,
  ) {
    super(BookedTime, bookedTimeModel, {
      searchFields: ['startDateTime', 'notes'],
    });
  }

  /**
   * Izračunava endDateTime na osnovu startDateTime + duration (u minutama)
   */
  private calculateEndDateTime(startDateTime: Date, duration: number): Date {
    const endDateTime = new Date(startDateTime);
    endDateTime.setMinutes(endDateTime.getMinutes() + duration);
    return endDateTime;
  }

  /**
   * Proverava da li se BookedTime preklapa sa postojećim rezervacijama
   * Ignoriše cancelled rezervacije
   */
  private async checkReservationConflicts(
    startDateTime: Date,
    endDateTime: Date,
    employeeId?: Ref<User>,
    // excludeBookedTimeId?: Ref<BookedTime>,
  ): Promise<boolean> {
    // Ako je za određenog zaposlenog, proveri konflikte sa rezervacijama tog zaposlenog
    if (employeeId) {
      const conflictFilter: any = {
        employee: employeeId,
        status: { $ne: 'cancelled' }, // Ignoriši cancelled rezervacije
        $or: [
          {
            startDateTime: { $lt: endDateTime },
            endDateTime: { $gt: startDateTime },
          },
        ],
      };

      const conflictingReservation =
        await this.reservationModel.findOne(conflictFilter);

      if (conflictingReservation) {
        return true; // Ima konflikta
      }
    } else {
      // Ako je za sve zaposlene, proveri konflikte za SVE zaposlene
      const allEmployees = await this.userModel
        .find({ role: 'EMPLOYEE' })
        .select('_id')
        .lean();

      const employeeIds = allEmployees.map((emp) => emp._id);

      if (employeeIds.length > 0) {
        const conflictFilter: any = {
          employee: { $in: employeeIds },
          status: { $ne: 'cancelled' }, // Ignoriši cancelled rezervacije
          $or: [
            {
              startDateTime: { $lt: endDateTime },
              endDateTime: { $gt: startDateTime },
            },
          ],
        };

        const conflictingReservation =
          await this.reservationModel.findOne(conflictFilter);

        if (conflictingReservation) {
          return true; // Ima konflikta
        }
      }
    }

    return false; // Nema konflikta
  }

  /**
   * Proverava da li se BookedTime preklapa sa drugim BookedTime zapisima
   */
  private async checkBookedTimeConflicts(
    startDateTime: Date,
    endDateTime: Date,
    employeeId?: Ref<User>,
    excludeBookedTimeId?: Ref<BookedTime>,
  ): Promise<boolean> {
    // Uslov za preklapanje vremena
    const timeOverlap = {
      startDateTime: { $lt: endDateTime },
      endDateTime: { $gt: startDateTime },
    };

    const conflictFilter: any = {
      $and: [timeOverlap],
    };

    // Ako je za određenog zaposlenog, proveri konflikte sa:
    // 1. BookedTime zapisima tog zaposlenog (employee = employeeId)
    // 2. BookedTime zapisima za sve zaposlene (employee = null), jer null blokira sve
    if (employeeId) {
      conflictFilter.$and.push({
        $or: [{ employee: employeeId }, { employee: null }],
      });
    }
    // Ako je za sve zaposlene (employee = null), proveri konflikte sa svim BookedTime zapisima
    // (bilo koji BookedTime zapis blokira sve zaposlene)

    // Isključi trenutni BookedTime ako se edituje
    if (excludeBookedTimeId) {
      conflictFilter._id = { $ne: excludeBookedTimeId };
    }

    const conflictingBookedTime = await this.model.findOne(conflictFilter);

    if (conflictingBookedTime) {
      return true; // Ima konflikta
    }

    return false; // Nema konflikta
  }

  /**
   * Proverava da li postoji preklapanje sa rezervacijama ili drugim BookedTime zapisima
   */
  private async hasConflicts(
    startDateTime: Date,
    endDateTime: Date,
    employeeId?: Ref<User>,
    excludeBookedTimeId?: Ref<BookedTime>,
  ): Promise<{ hasConflict: boolean; reason?: string }> {
    // Prvo proveri konflikte sa rezervacijama
    const hasReservationConflict = await this.checkReservationConflicts(
      startDateTime,
      endDateTime,
      employeeId,
      //   excludeBookedTimeId,
    );

    if (hasReservationConflict) {
      return {
        hasConflict: true,
        reason: 'Vreme se preklapa sa postojećom rezervacijom',
      };
    }

    // Zatim proveri konflikte sa drugim BookedTime zapisima
    const hasBookedTimeConflict = await this.checkBookedTimeConflicts(
      startDateTime,
      endDateTime,
      employeeId,
      excludeBookedTimeId,
    );

    if (hasBookedTimeConflict) {
      return {
        hasConflict: true,
        reason: 'Vreme se preklapa sa drugim blokiranim vremenom',
      };
    }

    return { hasConflict: false };
  }

  /**
   * Transformiše BookedTime datume iz UTC u lokalnu timezone
   */
  public transformBookedTimeDates(bookedTime: any): any {
    if (!bookedTime) return bookedTime;

    return {
      ...bookedTime,
      startDateTime: bookedTime.startDateTime
        ? utcToLocalIso(new Date(bookedTime.startDateTime))
        : bookedTime.startDateTime,
      endDateTime: bookedTime.endDateTime
        ? utcToLocalIso(new Date(bookedTime.endDateTime))
        : bookedTime.endDateTime,
    };
  }

  /**
   * Kreira BookedTime sa validacijom preklapanja
   */
  public async createBookedTimeWithValidation(data: {
    startDateTime: Date | string;
    duration: number;
    employee?: Ref<User>;
    notes?: string;
  }) {
    const {
      startDateTime: startDateTimeInput,
      duration,
      employee,
      notes,
    } = data;

    // Konvertuj local datetime u UTC ako je string
    const startDateTime = localToUtc(startDateTimeInput);

    // Izračunaj endDateTime
    const endDateTime = this.calculateEndDateTime(startDateTime, duration);

    // Proveri konflikte
    const conflictCheck = await this.hasConflicts(
      startDateTime,
      endDateTime,
      employee,
    );

    if (conflictCheck.hasConflict) {
      throw new Error(conflictCheck.reason);
    }

    // Kreiraj BookedTime
    const bookedTimeData = {
      startDateTime,
      endDateTime,
      duration,
      employee: employee || undefined, // null se čuva kao undefined u MongoDB
      notes,
    };

    const createdBookedTime = await this.create(bookedTimeData);

    // Vrati popolovan BookedTime
    return await this.findOneWithPopulate(createdBookedTime);
  }

  /**
   * Ažurira BookedTime sa validacijom preklapanja
   */
  public async updateBookedTimeWithValidation(
    id: Ref<BookedTime>,
    data: {
      startDateTime?: Date | string;
      duration?: number;
      employee?: Ref<User> | null;
      notes?: string;
    },
  ) {
    // Pronađi postojeći BookedTime
    const existingBookedTime = await this.model.findById(id).lean().exec();

    if (!existingBookedTime) {
      throw new Error('BookedTime not found');
    }

    // Pripremi podatke za ažuriranje
    let startDateTime = existingBookedTime.startDateTime;
    let duration = existingBookedTime.duration;
    let employee = existingBookedTime.employee || undefined;

    // Ažuriraj polja ako su priložena
    if (data.startDateTime !== undefined) {
      startDateTime = localToUtc(data.startDateTime);
    }

    if (data.duration !== undefined) {
      duration = data.duration;
    }

    // Ako je employee eksplicitno poslat, ažuriraj ga
    // Ako nije poslat, ali se menja vreme (startDateTime ili duration), postavi na null (za sve zaposlene)
    let shouldUpdateEmployee = false;
    if (data.employee !== undefined) {
      employee = data.employee || null; // null = za sve zaposlene
      shouldUpdateEmployee = true;
    } else if (
      data.startDateTime !== undefined ||
      data.duration !== undefined
    ) {
      // Ako se menja vreme, a employee nije poslat, postavi na null (za sve zaposlene)
      employee = null; // null = za sve zaposlene
      shouldUpdateEmployee = true;
    }

    // Izračunaj endDateTime
    const endDateTime = this.calculateEndDateTime(startDateTime, duration);

    // Proveri konflikte (isključi trenutni BookedTime)
    const conflictCheck = await this.hasConflicts(
      startDateTime,
      endDateTime,
      employee || undefined,
      id,
    );

    if (conflictCheck.hasConflict) {
      throw new Error(conflictCheck.reason);
    }

    // Pripremi update podatke
    const updateData: any = {
      startDateTime,
      endDateTime,
      duration,
    };

    // Eksplicitno postavi employee samo ako treba da se ažurira
    if (shouldUpdateEmployee) {
      updateData.employee = employee || null;
    }

    if (data.notes !== undefined) {
      updateData.notes = data.notes;
    }

    // Ažuriraj BookedTime
    await this.updateOneById(id, updateData);

    // Vrati popolovan BookedTime
    return await this.findOneWithPopulate(id);
  }

  /**
   * Pronađi BookedTime sa popolovanim employee
   */
  public async findOneWithPopulate(id: Ref<BookedTime>) {
    const bookedTime = await this.model
      .findById(id)
      .populate('employee')
      .lean()
      .exec();

    if (!bookedTime) {
      throw new Error('BookedTime not found');
    }

    // Transformiši _id u string i datume u lokalnu timezone
    const result = {
      ...bookedTime,
      _id: bookedTime._id?.toString(),
      employee: bookedTime.employee
        ? {
            ...(bookedTime.employee as any),
            _id: (bookedTime.employee as any)._id?.toString(),
          }
        : bookedTime.employee,
    };

    return this.transformBookedTimeDates(result);
  }

  /**
   * Dobavi sve BookedTime zapise za određenog zaposlenog ili za sve zaposlene
   */
  public async getBookedTimesForEmployee(
    employeeId?: Ref<User>,
    startDate?: Date,
    endDate?: Date,
  ) {
    const filter: any = {};

    if (employeeId) {
      // Vrati BookedTime zapise za određenog zaposlenog ILI za sve zaposlene (employee: null)
      filter.$or = [{ employee: employeeId }, { employee: null }];
    }
    // Ako employeeId nije priložen, vrati SVE BookedTime zapise (bez filtriranja po employee)

    // Filtriraj po datumu ako je priložen
    if (startDate || endDate) {
      filter.startDateTime = {};
      if (startDate) {
        filter.startDateTime.$gte = startDate;
      }
      if (endDate) {
        filter.startDateTime.$lte = endDate;
      }
    }

    const bookedTimes = await this.model
      .find(filter)
      .populate('employee')
      .sort({ startDateTime: 1 })
      .lean()
      .exec();

    // Transformiši rezultate
    return bookedTimes.map((bookedTime) => {
      const result = {
        ...bookedTime,
        _id: bookedTime._id?.toString(),
        employee: bookedTime.employee
          ? {
              ...(bookedTime.employee as any),
              _id: (bookedTime.employee as any)._id?.toString(),
            }
          : bookedTime.employee,
      };

      return this.transformBookedTimeDates(result);
    });
  }
}
