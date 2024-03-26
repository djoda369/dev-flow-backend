import { getModelForClass, prop } from '@typegoose/typegoose';
import { Expose } from 'class-transformer';
import { IsString } from 'class-validator';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';

export enum Roles {
  ADMIN = 'admin',
  USER = 'user',
}
export type RoleType = `${Roles}`;

export class Category extends Document {
  @Expose()
  @IsString()
  @prop({ type: String, required: true })
  public name: string;

  @Expose()
  @IsString()
  @prop({
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    index: true,
  })
  public slug: string;

  @Expose()
  @IsString()
  @prop({
    type: String,
  })
  public vrsta: string;
}

export const CategoryModel = getModelForClass(Category, {
  schemaOptions: { timestamps: true },
});
Container.set(Category.name, CategoryModel);
