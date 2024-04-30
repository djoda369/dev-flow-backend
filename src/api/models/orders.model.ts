import { Ref, getModelForClass, prop } from '@typegoose/typegoose';
import { Expose } from 'class-transformer';
import {
  IsDate,
  IsEnum,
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

export enum OrderStatus {
  RECIVED = 'recived',
  SENT = 'sent',
  DELIVERED = 'delivered',
}

export enum PaymentType {
  CARD = 'card',
  CASH = 'cash',
}

export class Order extends Document {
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
  @IsString()
  @prop({ type: String, required: true })
  public City: string;

  @Expose()
  @IsNumber()
  @prop({ type: Number, required: true })
  public PostalCode: number;

  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public Street: string;

  @Expose()
  @IsNumber()
  @prop({ type: Number, required: true })
  public StreetNumber: number;

  @Expose()
  @IsOptional()
  @IsNumber()
  @prop({ type: Number })
  public Floor?: number;

  @Expose()
  @IsOptional()
  @IsNumber()
  @prop({ type: Number })
  public ApartmentNumber?: number;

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
  @IsOptional()
  @IsString()
  @prop({ type: String })
  public comments: string;

  @Expose()
  @IsEnum(OrderStatus)
  @IsOptional()
  @prop({
    type: String,
    enum: OrderStatus,
    default: OrderStatus.RECIVED,
  })
  public completed: OrderStatus;

  @Expose()
  @IsEnum(PaymentType)
  @prop({
    type: String,
    enum: PaymentType,
  })
  public paymentType: PaymentType;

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

export const OrderModel = getModelForClass(Order, {
  schemaOptions: { timestamps: true },
});
Container.set(Order.name, OrderModel);
