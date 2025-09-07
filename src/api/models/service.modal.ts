import { getModelForClass, prop } from '@typegoose/typegoose';
import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';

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

/**
 * Glavni entitet za Service.
 */
export class Service extends Document {
  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public name: string;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ type: String, default: '' })
  public image?: string;

  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Price)
  @prop({ type: () => [Price], default: [] })
  public prices: Price[];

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
