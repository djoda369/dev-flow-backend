import { Ref, getModelForClass, prop } from '@typegoose/typegoose';
import { Expose, Transform, Type } from 'class-transformer';
import {
  IsArray,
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

import { Category } from './category.modal';

/**
 * Ako ti treba da čuvaš i ID, možeš kreirati poseban sub-dokument (Price).
 * Npr: { title: 'Short', price: 500 }.
 */
export class Price {
  @Expose()
  @IsString()
  @prop({ required: true })
  public title: string;

  @Expose()
  @IsNumber()
  @prop({ required: true })
  public price: number;

  @Expose()
  @IsNumber()
  @prop({ required: true })
  public duration: number;
}

export class Service extends Document {
  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public name: string;

  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Price)
  @prop({ type: () => [Price], default: [] })
  public prices: Price[];

  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({ type: () => SchemaTypes.ObjectId, ref: 'Category', required: true })
  public category: Ref<Category>;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ type: String, default: '' })
  public description?: string;
}

export const ServiceModel = getModelForClass(Service, {
  schemaOptions: { timestamps: true },
});

// Registrujemo model u Container, kako bi ga mogli ubrizgavati u Service (service.service.ts).
Container.set(Service.name, ServiceModel);
