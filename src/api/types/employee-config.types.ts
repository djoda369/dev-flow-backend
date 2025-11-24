import { OmitType } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsMongoId,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { EmployeeConfig } from 'api/models/employee-config.model';
import { User } from 'api/models/user.model';
import { FilterMeta } from 'api/types/filter.types';

/**
 * EmployeeConfigType – šta vraćaš ka FE nakon popolata.
 * Ovde obično želiš da je `employee` popolovan.
 */
export class EmployeeConfigType extends OmitType(EmployeeConfig, [
  '__v',
  'employee',
]) {
  @ValidateNested()
  @Type(() => User)
  employee!: User;
}

export enum WeekdayEnum {
  monday = 'monday',
  tuesday = 'tuesday',
  wednesday = 'wednesday',
  thursday = 'thursday',
  friday = 'friday',
  saturday = 'saturday',
  sunday = 'sunday',
}

export class EmployeeDayScheduleDTO {
  @Expose()
  @IsEnum(WeekdayEnum)
  public day: WeekdayEnum;

  @Expose()
  @IsBoolean()
  public available: boolean;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  public startMinutes?: number;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  public endMinutes?: number;
}

export class EmployeeDateExceptionDTO {
  @Expose()
  @Type(() => Date)
  @IsDate()
  public date: Date;

  @Expose()
  @IsBoolean()
  public unavailable: boolean;

  @Expose()
  @IsOptional()
  @IsString()
  public reason?: string;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  public startMinutes?: number;

  @Expose()
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1439)
  public endMinutes?: number;
}

// Request bodies
export class CreateEmployeeConfigBody {
  @Expose()
  @IsMongoId()
  public employeeId: string;

  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeDayScheduleDTO)
  public weeklySchedule?: EmployeeDayScheduleDTO[];

  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeDateExceptionDTO)
  public dateExceptions?: EmployeeDateExceptionDTO[];

  @Expose()
  @IsOptional()
  @IsBoolean()
  public followsSalonHours?: boolean;

  @Expose()
  @IsOptional()
  @IsString()
  public employeeColor?: string;

  @Expose()
  @IsOptional()
  @IsString()
  public employeeColorForBlockedTime?: string;
}

export class UpdateEmployeeConfigBody {
  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeDayScheduleDTO)
  public weeklySchedule?: EmployeeDayScheduleDTO[];

  @Expose()
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => EmployeeDateExceptionDTO)
  public dateExceptions?: EmployeeDateExceptionDTO[];

  @Expose()
  @IsOptional()
  @IsBoolean()
  public followsSalonHours?: boolean;

  @Expose()
  @IsOptional()
  @IsString()
  public employeeColor?: string;

  @Expose()
  @IsOptional()
  @IsString()
  public employeeColorForBlockedTime?: string;
}

export class AddEmployeeExceptionBody {
  @Expose()
  @Type(() => EmployeeDateExceptionDTO)
  @ValidateNested()
  public exception: EmployeeDateExceptionDTO;
}

export class UpdateEmployeeExceptionBody {
  @Expose()
  @Type(() => EmployeeDateExceptionDTO)
  @ValidateNested()
  public exception: EmployeeDateExceptionDTO;
}

// Response types
export class FilterSingleEmployeeConfigResponse {
  @ValidateNested()
  @Type(() => EmployeeConfig)
  public data: EmployeeConfig;
}

export class FilterEmployeeConfigResponse {
  @ValidateNested({ each: true })
  @Type(() => EmployeeConfigType)
  public data: EmployeeConfigType[];

  @ValidateNested()
  public meta: FilterMeta;
}
