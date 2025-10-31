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
 * Translation interface for variant title
 */
export class VariantTitleTranslations {
  @Expose()
  @IsString()
  @IsOptional()
  @prop({ required: false })
  public en?: string;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ required: false })
  public de?: string;
}

/**
 * Ako ti treba da čuvaš i ID, možeš kreirati poseban sub-dokument (Price).
 * Npr: { title: 'Short', price: 500 }.
 */
export class Variant {
  @Expose()
  @IsString()
  @prop({ required: true })
  public title: string; // npr: "Short Hair", "Long Hair"

  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => VariantTitleTranslations)
  @prop({ type: () => VariantTitleTranslations, required: false, _id: false })
  public titleTranslations?: VariantTitleTranslations;

  @Expose()
  @IsNumber()
  @prop({ required: true })
  public price: number;

  @Expose()
  @IsNumber()
  @prop({ required: true })
  public duration: number; // minute
}

/**
 * Translation interface for service name
 */
export class ServiceNameTranslations {
  @Expose()
  @IsString()
  @IsOptional()
  @prop({ required: false })
  public en?: string;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ required: false })
  public de?: string;
}

/**
 * Translation interface for service description
 */
export class ServiceDescriptionTranslations {
  @Expose()
  @IsString()
  @IsOptional()
  @prop({ required: false })
  public en?: string;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ required: false })
  public de?: string;
}

export class Service extends Document {
  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public name: string;

  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => ServiceNameTranslations)
  @prop({ type: () => ServiceNameTranslations, required: false, _id: false })
  public nameTranslations?: ServiceNameTranslations;

  @Expose()
  @prop({ type: Boolean, default: false })
  public hasVariants: boolean;

  // Ako je single price service
  @Expose()
  @IsNumber()
  @IsOptional()
  @prop({ type: Number })
  public basePrice?: number;

  @Expose()
  @IsNumber()
  @IsOptional()
  @prop({ type: Number })
  public baseDuration?: number;

  // Ako je multi-variant service
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Variant)
  @prop({ type: () => [Variant], default: [] })
  public variants: Variant[];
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

  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => ServiceDescriptionTranslations)
  @prop({
    type: () => ServiceDescriptionTranslations,
    required: false,
    _id: false,
  })
  public descriptionTranslations?: ServiceDescriptionTranslations;

  @Expose()
  @IsNumber()
  @prop({ type: Number, required: true, default: 0 })
  public index!: number;
}

export const ServiceModel = getModelForClass(Service, {
  schemaOptions: { timestamps: true },
});

// Registrujemo model u Container, kako bi ga mogli ubrizgavati u Service (service.service.ts).
Container.set(Service.name, ServiceModel);
