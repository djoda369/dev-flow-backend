import { Ref, getModelForClass, prop } from '@typegoose/typegoose';
import { Expose, Transform } from 'class-transformer';
import {
  IsBoolean,
  //   IsDate,
  IsEnum,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { SchemaTypes } from 'mongoose';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';
import { transformMongoId } from 'utils/class-transformers/transformMongoId';

import { Category } from './category.model';

export enum Gender {
  MALE = 'male',
  FEMALE = 'female',
  NEUTRAL = 'neutral',
}

export class Product extends Document {
  @Expose()
  @IsOptional()
  @IsString()
  @prop({ type: String })
  public name: string;

  @Expose()
  @IsEnum(Gender)
  @prop({ type: String, enum: Gender, required: true })
  public gender: Gender;

  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public description: string;

  @Expose()
  @IsString()
  @prop({ type: String, required: true, unique: true })
  public slug: string;

  @Expose()
  @IsMongoId({})
  @Transform(transformMongoId)
  @prop({ type: () => SchemaTypes.ObjectId, ref: 'Categories', required: true })
  public experience: Ref<Category>;

  @Expose()
  @IsString()
  @prop({ type: String })
  public tip: string;

  @Expose()
  @IsString({ each: true })
  @prop({ type: String })
  public images: string[];

  @Expose()
  @IsString({ each: true })
  @prop({ type: String })
  public sizes: string[];

  @Expose()
  @IsString()
  @prop({ type: String })
  public mainImage: string;

  @Expose()
  @IsString()
  @prop({ type: String })
  public lice: string;

  @Expose()
  @IsString()
  @prop({ type: String })
  public postava: string;

  @Expose()
  @IsString()
  @prop({ type: String })
  public djon: string;

  @Expose()
  @IsString()
  @prop({ type: String })
  public materijal: string;

  @Expose()
  @IsNumber()
  @prop({ type: Number })
  public price: number;

  @Expose()
  @IsNumber()
  @prop({ type: Number, default: 0 })
  public discount: number;

  @Expose()
  @IsNumber()
  @prop({ type: Number, default: 0 })
  public sold: number;

  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: false })
  public limited: boolean;

  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: false })
  public sale: boolean;

  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: false })
  public exclusive: boolean;

  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: false })
  public featured: boolean;
}

export const ProductModel = getModelForClass(Product, {
  schemaOptions: { timestamps: true },
});
Container.set(Product.name, ProductModel);
