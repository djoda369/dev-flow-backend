import { getModelForClass, prop } from '@typegoose/typegoose';
import { Expose } from 'class-transformer';
import { IsEnum, IsString } from 'class-validator';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';

export enum CategoryType {
  BARBER = 'Barber',
  HAIR_REMOVAL = 'Hair removal',
  FACE = 'Face',
  MASSAGE = 'Massage',
}

export type CategoryTypeType = `${CategoryType}`;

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
  @IsEnum(CategoryType)
  @prop({
    type: String,
    enum: CategoryType,
    required: true,
    index: true,
  })
  public type!: CategoryTypeType;
}

export const CategoryModel = getModelForClass(Category, {
  schemaOptions: { timestamps: true },
});

Container.set(Category.name, CategoryModel);
