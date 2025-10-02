import { getModelForClass, prop } from '@typegoose/typegoose';
import { Expose } from 'class-transformer';
import { IsArray, IsDate, IsEnum, IsOptional, IsString } from 'class-validator';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';

export enum Roles {
  ADMIN = 'admin',
  EMPLOYEE = 'employee',
  USER = 'user',
}
export type RoleType = `${Roles}`;

export class User extends Document {
  @Expose()
  @IsOptional()
  @IsString()
  @prop({ type: String })
  public name: string;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ type: String })
  public email: string;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ type: String })
  public profileImage: string;

  @IsString()
  @IsOptional()
  @prop({ type: String, select: false })
  public password: string;

  @Expose()
  @IsEnum(Roles)
  @IsOptional()
  @prop({
    type: String,
    enum: Roles,
  })
  public role: Roles;

  @Expose()
  @IsDate()
  @IsOptional()
  @prop({ type: Date })
  public lastLogin: Date;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ type: String })
  public phone?: string;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ type: String })
  public profilePicture?: string;

  @Expose()
  @IsArray()
  @IsOptional()
  @prop({ type: [String], default: [] })
  public languages?: string[];
}

export const UserModel = getModelForClass(User, {
  schemaOptions: { timestamps: true },
});
Container.set(User.name, UserModel);
