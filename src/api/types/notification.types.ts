import { Ref } from '@typegoose/typegoose';
import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsMongoId,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

import { NotificationTypeValue } from 'api/models/notification.model';
import { Reservation } from 'api/models/reservation.modal';
import { User } from 'api/models/user.model';
import { FilterMeta } from 'api/types/filter.types';

/**
 * Event data emitted by ReservationService
 * - Koristi se u NotificationService za kreiranje / update notifikacija
 */
export interface ReservationEventData {
  /** Rezervacija na koju se event odnosi */
  reservation: Reservation;

  /** Stara rezervacija (samo za update – sadrži nekadašnji termin) */
  oldReservation?: Partial<Reservation>;

  /** Stari employee ID (samo za update kada se menja employee) */
  oldEmployee?: Ref<User>;

  /** Da li je promenjen employee kod update eventa */
  isEmployeeChanged?: boolean;

  /**
   * Tip eventa koji je okinut iz ReservationService
   * - 'reservation.created'
   * - 'reservation.updated'
   * - 'reservation.cancelled'
   * - 'employee.changed'
   *
   * Ovo omogućava NotificationService-u da zna da li treba da kreira novu
   * notifikaciju ili da apdejtuje postojeću.
   */
  eventType?: NotificationTypeValue;
}

/**
 * Notification creation parameters
 */
export interface CreateNotificationParams {
  type: string;
  recipient: Ref<User>;
  reservation: Ref<Reservation>;
  title: string;
  message: string;
  metadata?: Record<string, any>;
}

/**
 * Response type for single notification
 */
export class NotificationResponse {
  @Expose()
  @IsMongoId()
  public _id: string;

  @Expose()
  @IsString()
  public type: string;

  @Expose()
  @IsMongoId()
  public recipient: string;

  @Expose()
  @IsObject()
  public reservation: Partial<Reservation>;

  @Expose()
  @IsString()
  public title: string;

  @Expose()
  @IsString()
  public message: string;

  @Expose()
  @IsBoolean()
  public read: boolean;

  @Expose()
  @IsOptional()
  @IsObject()
  public metadata?: Record<string, any>;

  @Expose()
  @IsDate()
  @Type(() => Date)
  public createdAt: Date;

  @Expose()
  @IsDate()
  @Type(() => Date)
  public updatedAt: Date;
}

/**
 * Response type for list of notifications
 */
export class NotificationListResponse {
  @Expose()
  @IsArray()
  @Type(() => NotificationResponse)
  public data: NotificationResponse[];
}

/**
 * Response type for filtered notification list
 */
export class FilterNotificationListResponse {
  @Expose()
  @IsArray()
  public data: any[];

  @Expose()
  @ValidateNested()
  @Type(() => FilterMeta)
  public meta: FilterMeta;
}

/**
 * Response type for single notification
 */
export class FilterSingleNotificationResponse {
  @Expose()
  @IsObject()
  public data: any;
}
