import {
  Ref,
  getModelForClass,
  modelOptions,
  prop,
} from '@typegoose/typegoose';
import { Expose, Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { SchemaTypes } from 'mongoose';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';
import { transformMongoId } from 'utils/class-transformers/transformMongoId';

import { Service } from './service.modal';
import { User } from './user.model';

export enum ReservationStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  CANCELLED = 'cancelled',
  COMPLETED = 'completed',
}

export type ReservationStatusType = `${ReservationStatus}`;

export class ReservationUserInfo {
  @Expose()
  @IsString()
  @prop({ required: true, trim: true })
  public name!: string;

  @Expose()
  @IsOptional()
  @IsString()
  @prop({ required: false, trim: true, lowercase: true })
  public email?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @prop({ required: false, trim: true })
  public phone?: string;
}

@modelOptions({ schemaOptions: { timestamps: true } })
export class Reservation extends Document {
  /** Početak termina (datetime) */
  @Expose()
  @IsDate()
  @Type(() => Date)
  @prop({ type: Date, required: true })
  public startDateTime!: Date;

  @Expose()
  @IsDate()
  @Type(() => Date)
  @prop({ type: Date, required: true })
  public endDateTime!: Date;

  /** Registrovani korisnik (ako postoji) */
  @Expose()
  @IsOptional()
  @prop({ ref: () => User, required: false, type: () => SchemaTypes.ObjectId })
  public user?: Ref<User>;

  /** Gost (neregistrovan korisnik) – alternativa umesto `user` */
  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => ReservationUserInfo)
  @prop({ _id: false, type: () => ReservationUserInfo, required: false })
  public userInfo?: ReservationUserInfo;

  /** Zaposleni (frizer) koji radi termin */
  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({ type: () => SchemaTypes.ObjectId, ref: () => User, required: true })
  public employee!: Ref<User>;

  /** Servis koji se rezerviše */
  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({
    type: () => SchemaTypes.ObjectId,
    ref: () => Service,
    required: true,
  })
  public service!: Ref<Service>;

  /**
   * Ako servis ima varijante (variants[]), ovde čuvamo izabranu varijantu po nazivu.
   * (Ako koristiš identifikatore varijanti, možeš dodati i `variantId?: string`.)
   */
  @Expose()
  @IsOptional()
  @IsString()
  @prop({ required: false, trim: true })
  public variantTitle?: string;

  /** Snapshot cene u trenutku kreiranja (ne vezuj se za trenutnu cenu servisa) */
  @Expose()
  @IsNumber()
  @prop({ required: true, min: 0 })
  public price!: number;

  /** Snapshot trajanja u minutima u trenutku kreiranja */
  @Expose()
  @IsNumber()
  @prop({ required: true, min: 1 })
  public duration!: number;

  /** Status rezervacije */
  @Expose()
  @IsEnum(ReservationStatus)
  @prop({
    type: String,
    enum: ReservationStatus,
    default: ReservationStatus.CONFIRMED,
    index: true,
  })
  public status!: ReservationStatusType;

  /** Napomena (opciono) */
  @Expose()
  @IsOptional()
  @IsString()
  @prop({ required: false, trim: true })
  public notes?: string;
}

export const ReservationModel = getModelForClass(Reservation);
Container.set(Reservation.name, ReservationModel);
