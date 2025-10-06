import { OmitType } from '@nestjs/swagger';
import { Exclude, Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { Category, CategoryType } from 'api/models/category.modal';
import { FilterMeta } from 'api/types/filter.types';

// Export CategoryType enum for frontend use
export { CategoryType };

/**
 * CREATE Body - izbacujemo `_id` i sve što ne želimo da korisnik menja (npr. sistemska polja).
 */
export class CreateCategoryeBody extends OmitType(Category, ['__v', '_id']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

/**
 * UPDATE Body - isto, ali izbacujemo `_id`.
 */
export class UpdateCategoryBody extends OmitType(Category, ['__v', '_id']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

/**
 * Filter response - vraća niz servisa + meta podatke za paginaciju/sort.
 */
export class FilterCategoryeResponse {
  @ValidateNested({ each: true })
  @Type(() => Category)
  data: Category[];

  @ValidateNested()
  meta: FilterMeta;
}

/**
 * Response za single service.
 */
export class FilterSingleCategoryResponse {
  @ValidateNested()
  @Type(() => Category)
  data: Category;
}
