import { Ref, getModelForClass, prop } from '@typegoose/typegoose';
import { Expose, Transform, Type } from 'class-transformer';
import {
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

import { CategoryType } from './category-type.model';

/**
 * Translation interface for category name
 */
export class CategoryNameTranslations {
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
 * Translation interface for category description
 */
export class CategoryDescriptionTranslations {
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

export class Category extends Document {
  @Expose()
  @IsString()
  @prop({ required: true })
  public name?: string;

  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => CategoryNameTranslations)
  @prop({ type: () => CategoryNameTranslations, required: false, _id: false })
  public nameTranslations?: CategoryNameTranslations;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ type: String, default: '' })
  public description?: string;

  @Expose()
  @IsOptional()
  @ValidateNested()
  @Type(() => CategoryDescriptionTranslations)
  @prop({
    type: () => CategoryDescriptionTranslations,
    required: false,
    _id: false,
  })
  public descriptionTranslations?: CategoryDescriptionTranslations;

  @Expose()
  @IsString()
  @prop({ required: true })
  public image?: string;

  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({
    type: () => SchemaTypes.ObjectId,
    ref: () => CategoryType,
    required: true,
    index: true,
  })
  public type!: Ref<CategoryType>;

  @Expose()
  @IsNumber()
  @prop({ type: Number, required: true, default: 0 })
  public index!: number;
}

export const CategoryModel = getModelForClass(Category, {
  schemaOptions: { timestamps: true },
});

Container.set(Category.name, CategoryModel);
