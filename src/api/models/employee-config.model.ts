import {
  Ref,
  getModelForClass,
  modelOptions,
  prop,
} from '@typegoose/typegoose';
import { Expose, Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { SchemaTypes } from 'mongoose';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';
import { transformMongoId } from 'utils/class-transformers/transformMongoId';

import { User } from './user.model';
import { WorkingHours } from './working-hours.model';

export type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export class EmployeeDaySchedule {
  @Expose()
  @IsString()
  @IsIn([
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
  ])
  @prop({ type: String, required: true })
  public day: Weekday;

  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: true })
  public available: boolean;

  // Minutes since midnight (e.g., 9:00 => 540)
  @Expose()
  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  @prop({ type: Number, required: false })
  public startMinutes?: number;

  @Expose()
  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  @prop({ type: Number, required: false })
  public endMinutes?: number;
}

export class EmployeeDateException {
  // Specific date when employee has exception
  @Expose()
  @Type(() => Date)
  @IsDate()
  @prop({ type: Date, required: true })
  public date: Date;

  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: true })
  public unavailable: boolean;

  @Expose()
  @IsOptional()
  @IsString()
  @prop({ type: String, required: false })
  public reason?: string; // e.g., "vacation", "sick leave", "training"

  // Custom working hours for this specific date (in minutes since midnight)
  // If provided, these override the regular weekly schedule for this date
  @Expose()
  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  @prop({ type: Number, required: false })
  public startMinutes?: number;

  @Expose()
  @IsInt()
  @Min(0)
  @Max(1439)
  @IsOptional()
  @prop({ type: Number, required: false })
  public endMinutes?: number;
}

@modelOptions({ schemaOptions: { timestamps: true } })
export class EmployeeConfig extends Document {
  // Reference to the employee user
  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @prop({
    type: () => SchemaTypes.ObjectId,
    ref: () => User,
    required: true,
    unique: true,
  })
  public employee: Ref<User>;

  // Employee's weekly availability schedule
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeDaySchedule)
  @prop({ type: () => [EmployeeDaySchedule], required: true })
  public weeklySchedule: EmployeeDaySchedule[];

  // Employee-specific date exceptions (vacation, sick days, etc.)
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeDateException)
  @prop({ type: () => [EmployeeDateException], default: [] })
  public dateExceptions: EmployeeDateException[];

  // Reference to salon working hours for context/fallback
  @Expose()
  @IsMongoId()
  @Transform(transformMongoId)
  @IsOptional()
  @prop({
    type: () => SchemaTypes.ObjectId,
    ref: () => WorkingHours,
    required: false,
  })
  public salonWorkingHours?: Ref<WorkingHours>;

  // Whether employee follows salon hours by default
  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: true })
  public followsSalonHours: boolean;

  // Employee color (hex value) for displaying in calendar
  @Expose()
  @IsOptional()
  @IsString()
  @prop({ type: String, required: false, default: '#5d4037' })
  public employeeColor?: string;

  // Employee color for blocked time (hex value) - mix between employee color and gray
  @Expose()
  @IsOptional()
  @IsString()
  @prop({ type: String, required: false, default: '#7d6d5f' })
  public employeeColorForBlockedTime?: string;
}

export const EmployeeConfigModel = getModelForClass(EmployeeConfig);
Container.set(EmployeeConfig.name, EmployeeConfigModel);
