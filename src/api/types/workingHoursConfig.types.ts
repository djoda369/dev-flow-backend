import { OmitType } from '@nestjs/swagger';
import { Exclude, Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { FilterMeta } from 'api/types/filter.types';
import { WorkingHoursConfig } from 'api/models/workingHoursConfig.model';

/**
 * CREATE Body - izbacujemo `_id` i sve što ne želimo da korisnik menja (npr. sistemska polja).
 */
export class CreateWorkingHoursConfigBody extends OmitType(WorkingHoursConfig, [
  '__v',
  '_id',
]) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

/**
 * UPDATE Body - isto, ali izbacujemo `_id`.
 */
export class UpdateWorkingHoursConfigBody extends OmitType(WorkingHoursConfig, [
  '__v',
  '_id',
]) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

/**
 * Filter response - vraća niz servisa + meta podatke za paginaciju/sort.
 */
export class FilterWorkingHoursConfigResponse {
  @ValidateNested({ each: true })
  @Type(() => WorkingHoursConfig)
  data: WorkingHoursConfig[];

  @ValidateNested()
  meta: FilterMeta;
}

/**
 * Response za single WorkingHoursConfig
 */
export class FilterSingleWorkingHoursConfigResponse {
  @ValidateNested()
  @Type(() => WorkingHoursConfig)
  data: WorkingHoursConfig;
}
