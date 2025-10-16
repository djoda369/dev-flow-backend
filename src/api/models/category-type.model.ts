import { getModelForClass, prop } from '@typegoose/typegoose';
import { Expose } from 'class-transformer';
import { IsString } from 'class-validator';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';

export class CategoryType extends Document {
  @Expose()
  @IsString()
  @prop({ required: true, unique: true, trim: true })
  public name!: string;
}

export const CategoryTypeModel = getModelForClass(CategoryType, {
  schemaOptions: { timestamps: true },
});

Container.set(CategoryType.name, CategoryTypeModel);
