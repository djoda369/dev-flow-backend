// src/models/workingHoursConfig.model.ts

import { prop, getModelForClass } from '@typegoose/typegoose';
import { Document } from 'api/types/document.types';
import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  ValidateNested,
  IsNumber,
  IsBoolean,
  IsDate,
  IsString,
  IsOptional,
} from 'class-validator';

export class DayConfig {
  @Expose()
  @IsNumber()
  @prop({ required: true })
  public dayOfWeek: number;

  @Expose()
  @IsNumber()
  @prop({ required: true, default: 9 })
  public openingHour: number;

  @Expose()
  @IsNumber()
  @prop({ required: true, default: 17 })
  public closingHour: number;

  @Expose()
  @IsBoolean()
  @prop({ required: true, default: false })
  public closed: boolean;
}

export class ExceptionDayConfig extends DayConfig {
  @Expose()
  @IsDate()
  @Type(() => Date)
  @prop({ required: true })
  public date: Date;

  @Expose()
  @IsString()
  @IsOptional()
  @prop({ type: String, required: false })
  public note?: string;
}

export class WorkingHoursConfig extends Document {
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DayConfig)
  @prop({
    type: () => [DayConfig],
    default: () => [
      { dayOfWeek: 1, openingHour: 9, closingHour: 17, closed: false }, // Monday
      { dayOfWeek: 2, openingHour: 9, closingHour: 17, closed: false }, // Tuesday
      { dayOfWeek: 3, openingHour: 9, closingHour: 17, closed: false }, // Wednesday
      { dayOfWeek: 4, openingHour: 9, closingHour: 17, closed: false }, // Thursday
      { dayOfWeek: 5, openingHour: 9, closingHour: 17, closed: false }, // Friday
    ],
  })
  public workingDays: DayConfig[];

  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExceptionDayConfig)
  @prop({ type: () => [ExceptionDayConfig], default: [] })
  public exceptions: ExceptionDayConfig[];
}

export const WorkingHoursConfigModel = getModelForClass(WorkingHoursConfig);
