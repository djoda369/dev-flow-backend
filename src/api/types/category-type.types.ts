import { OmitType } from '@nestjs/swagger';
import { Exclude, Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { CategoryType } from 'api/models/category-type.model';
import { FilterMeta } from 'api/types/filter.types';

/**
 * CREATE Body - izbacujemo `_id` i sve što ne želimo da korisnik menja.
 */
export class CreateCategoryTypeBody extends OmitType(CategoryType, [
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
export class UpdateCategoryTypeBody extends OmitType(CategoryType, [
  '__v',
  '_id',
]) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

/**
 * Filter response - vraća niz category type-ova + meta podatke za paginaciju/sort.
 */
export class FilterCategoryTypeResponse {
  @ValidateNested({ each: true })
  @Type(() => CategoryType)
  data: CategoryType[];

  @ValidateNested()
  meta: FilterMeta;
}

/**
 * Response za single category type.
 */
export class FilterSingleCategoryTypeResponse {
  @ValidateNested()
  @Type(() => CategoryType)
  data: CategoryType;
}
