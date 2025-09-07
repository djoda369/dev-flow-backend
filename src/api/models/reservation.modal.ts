import { getModelForClass, prop, Ref } from '@typegoose/typegoose';
import { Expose, Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsMongoId,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Container } from 'typedi';
import { Service } from './service.modal';
import { User } from './user.model';

import { Document } from 'api/types/document.types';
import { transformMongoId } from 'utils/class-transformers/transformMongoId';
import { SchemaTypes } from 'mongoose';

// Ako već imaš User model, importuj ga:
// import { User } from './User.model';

/**
 * Klasa za minimalne podatke o korisniku,
 * kada se ne koristi referenca na postojeći User.
 */
export class ReservationUserInfo {
  @Expose()
  @IsOptional()
  @IsString()
  @prop({ required: true })
  public name?: string;

  @Expose()
  @IsOptional()
  @IsString()
  @prop({ required: true })
  public email?: string;
}

export class Reservation extends Document {
  @Expose()
  @IsDate()
  @Type(() => Date)
  @prop({ required: true })
  public dateTime: Date;

  @Expose()
  @IsOptional()
  @prop({ ref: 'User', required: false })
  public user?: Ref<User>;

  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => ReservationUserInfo)
  @prop({ type: ReservationUserInfo, default: undefined })
  public userInfo?: ReservationUserInfo;

  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({ type: () => SchemaTypes.ObjectId, ref: 'Service', required: true })
  public service: Ref<Service>;

  @Expose()
  @IsString()
  @prop({ required: true })
  public priceVariant: string;
}

export const ReservationModel = getModelForClass(Reservation, {
  schemaOptions: { timestamps: true },
});

Container.set(Reservation.name, ReservationModel);
