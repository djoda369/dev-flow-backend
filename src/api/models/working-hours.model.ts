import { getModelForClass, modelOptions, prop } from '@typegoose/typegoose';
import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Container } from 'typedi';

import { Document } from 'api/types/document.types';

export type Weekday =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export class DaySchedule {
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
  public open: boolean;

  // Minutes since midnight (e.g., 9:00 => 540)
  @Expose()
  @IsInt()
  @Min(0)
  @Max(1439)
  @prop({ type: Number, required: false })
  public openMinutes?: number;

  @Expose()
  @IsInt()
  @Min(0)
  @Max(1439)
  @prop({ type: Number, required: false })
  public closeMinutes?: number;
}

export class DateException {
  // Specific date override (holiday/short day/closed)
  @Expose()
  @Type(() => Date)
  @IsDate()
  @prop({ type: Date, required: true })
  public date: Date;

  @Expose()
  @IsBoolean()
  @prop({ type: Boolean, default: false })
  public closed: boolean;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  @prop({ type: Number, required: false })
  public openMinutes?: number;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  @prop({ type: Number, required: false })
  public closeMinutes?: number;
}

@modelOptions({ schemaOptions: { timestamps: true } })
export class WorkingHours extends Document {
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DaySchedule)
  @prop({ type: () => [DaySchedule], required: true })
  public week: DaySchedule[];

  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DateException)
  @prop({ type: () => [DateException], default: [] })
  public exceptions: DateException[];
}

export const WorkingHoursModel = getModelForClass(WorkingHours);
Container.set(WorkingHours.name, WorkingHoursModel);
