import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { WorkingHours } from 'api/models/working-hours.model';

export enum WeekdayEnum {
  monday = 'monday',
  tuesday = 'tuesday',
  wednesday = 'wednesday',
  thursday = 'thursday',
  friday = 'friday',
  saturday = 'saturday',
  sunday = 'sunday',
}

export class DayScheduleDTO {
  @Expose()
  @IsEnum(WeekdayEnum)
  public day: WeekdayEnum;

  @Expose()
  @IsBoolean()
  public open: boolean;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  public openMinutes?: number;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  public closeMinutes?: number;
}

export class DateExceptionDTO {
  @Expose()
  @Type(() => Date)
  @IsDate()
  public date: Date;

  @Expose()
  @IsBoolean()
  public closed: boolean;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  public openMinutes?: number;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  public closeMinutes?: number;
}

// Request bodies
export class PutWorkingHoursBody {
  @Expose()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DayScheduleDTO)
  public week: DayScheduleDTO[];

  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DateExceptionDTO)
  public exceptions?: DateExceptionDTO[];
}

export class PostExceptionBody {
  @Expose()
  @Type(() => DateExceptionDTO)
  @ValidateNested()
  public exception: DateExceptionDTO;
}

export class PutExceptionBody {
  @Expose()
  @Type(() => DateExceptionDTO)
  @ValidateNested()
  public exception: DateExceptionDTO;
}

// Responses
export class FilterSingleWorkingHoursResponse {
  @ValidateNested()
  @Type(() => WorkingHours)
  public data: WorkingHours;
}
