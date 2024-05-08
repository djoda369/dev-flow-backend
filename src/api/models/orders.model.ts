import { Ref, getModelForClass, prop } from '@typegoose/typegoose';
import { Expose, Transform, Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  // IsEnum,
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

export class ProductWithMesurments {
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

  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({ type: () => SchemaTypes.ObjectId, ref: 'Product', required: true })
  public product: Ref<Product>;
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
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => ProductWithMesurments)
  @prop({ type: [ProductWithMesurments], _id: false })
  productWithMesurments: ProductWithMesurments[];

  @Expose()
  @IsEnum(PaymentType)
  @prop({
    type: String,
    enum: PaymentType,
  })
  public paymentType: PaymentType;
}

export const OrderModel = getModelForClass(Order, {
  schemaOptions: { timestamps: true },
});
Container.set(Order.name, OrderModel);
