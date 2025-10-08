import {
  Ref,
  getModelForClass,
  modelOptions,
  prop,
} from '@typegoose/typegoose';
import { Expose, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsMongoId,
  IsOptional,
  IsString,
} from 'class-validator';
import { SchemaTypes } from 'mongoose';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';
import { transformMongoId } from 'utils/class-transformers/transformMongoId';

import { Reservation } from './reservation.modal';
import { User } from './user.model';

export enum NotificationType {
  RESERVATION_CREATED = 'reservation.created',
  RESERVATION_UPDATED = 'reservation.updated',
  RESERVATION_CANCELLED = 'reservation.cancelled',
  EMPLOYEE_CHANGED = 'employee.changed',
}

export type NotificationTypeValue = `${NotificationType}`;

@modelOptions({ schemaOptions: { timestamps: true } })
export class Notification extends Document {
  /** Tip notifikacije */
  @Expose()
  @IsEnum(NotificationType)
  @prop({
    type: String,
    enum: NotificationType,
    required: true,
    index: true,
  })
  public type!: NotificationTypeValue;

  /** Korisnik koji prima notifikaciju (employee ili admin) */
  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({ type: () => SchemaTypes.ObjectId, ref: () => User, required: true })
  public recipient!: Ref<User>;

  /** Rezervacija na koju se odnosi notifikacija */
  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({
    type: () => SchemaTypes.ObjectId,
    ref: () => Reservation,
    required: true,
  })
  public reservation!: Ref<Reservation>;

  /** Naslov notifikacije */
  @Expose()
  @IsString()
  @prop({ type: String, required: true, trim: true })
  public title!: string;

  /** Poruka notifikacije (sadrži detalje: datum/vreme, usluga) */
  @Expose()
  @IsString()
  @prop({ type: String, required: true, trim: true })
  public message!: string;

  /** Da li je notifikacija pročitana */
  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: false, index: true })
  public read!: boolean;

  /** Dodatni podaci (opciono) - npr. stari employee ID pri promeni */
  @Expose()
  @IsOptional()
  @prop({ type: SchemaTypes.Mixed, required: false })
  public metadata?: Record<string, any>;
}

export const NotificationModel = getModelForClass(Notification);
Container.set(Notification.name, NotificationModel);
