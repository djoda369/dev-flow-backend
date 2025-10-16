import { Ref, getModelForClass, prop } from '@typegoose/typegoose';
import { Expose, Transform } from 'class-transformer';
import { IsMongoId, IsNumber, IsString } from 'class-validator';
import { SchemaTypes } from 'mongoose';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';
import { transformMongoId } from 'utils/class-transformers/transformMongoId';

import { CategoryType } from './category-type.model';

export class Category extends Document {
  @Expose()
  @IsString()
  @prop({ required: true })
  public name?: string;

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
