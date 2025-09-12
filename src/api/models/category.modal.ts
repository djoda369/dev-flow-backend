import { getModelForClass, prop } from '@typegoose/typegoose';
import { Expose } from 'class-transformer';
import { IsString } from 'class-validator';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';

export class Category extends Document {
  @Expose()
  @IsString()
  @prop({ required: true })
  public name?: string;

  @Expose()
  @IsString()
  @prop({ required: true })
  public image?: string;
}

export const CategoryModel = getModelForClass(Category, {
  schemaOptions: { timestamps: true },
});

Container.set(Category.name, CategoryModel);
