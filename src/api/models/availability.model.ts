import { Ref, getModelForClass, prop } from '@typegoose/typegoose';
import { Expose } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  // IsEnum,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
// import { SchemaTypes } from 'mongoose';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';

import { Product } from './product.model';

export class Availability extends Document {
  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public FirstName: string;
  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public LastName: string;
  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public Email: string;

  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public Phone: string;

  @Expose()
  @IsDate()
  @IsOptional()
  @prop({ type: Date, default: new Date() })
  public date: Date;

  @Expose()
  @IsMongoId()
  @prop({ type: () => String, ref: 'Product', required: true })
  public product: Ref<Product>;

  @Expose()
  @IsBoolean()
  @IsOptional()
  @prop({ type: Boolean, default: false })
  public completed: boolean;

  @Expose()
  @IsNumber()
  @prop({
    type: Number,
  })
  public lynxGirth: number;
  @Expose()
  @IsNumber()
  @prop({
    type: Number,
  })
  public toeCircumference: number;
  @Expose()
  @IsNumber()
  @prop({
    type: Number,
  })
  public footLength: number;
  @Expose()
  @IsNumber()
  @prop({
    type: Number,
  })
  public size: number;
}

export const AvailabilityModel = getModelForClass(Availability, {
  schemaOptions: { timestamps: true },
});
Container.set(Availability.name, AvailabilityModel);
