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
} from 'class-validator';

import { Reservation } from 'api/models/reservation.modal';
import { User } from 'api/models/user.model';

/**
 * Event data emitted by ReservationService
 */
export interface ReservationEventData {
  reservation: Reservation;
  oldEmployee?: Ref<User>; // Stari employee ID (samo za update)
  isEmployeeChanged?: boolean; // Da li je promenjen employee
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
}

/**
 * Response type for single notification
 */
export class FilterSingleNotificationResponse {
  @Expose()
  @IsObject()
  public data: any;
}
