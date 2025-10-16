import { OmitType } from '@nestjs/swagger';
import { Exclude, Expose, Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsMongoId,
  IsNumber,
  IsOptional,
  ValidateNested,
} from 'class-validator';

import { CategoryType } from 'api/models/category-type.model';
import { Category } from 'api/models/category.modal';
import { FilterMeta } from 'api/types/filter.types';

/**
 * Category type sa populated type poljem
 */
export class CategoryWithType extends OmitType(Category, ['__v', 'type']) {
  @Expose()
  @ValidateNested()
  @Type(() => CategoryType)
  type: CategoryType;
}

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

/**
 * Type za ažuriranje indeksa kategorija
 */
export class CategoryIndexUpdate {
  @Expose()
  @IsMongoId()
  id: string;

  @Expose()
  @Transform(({ value }) => parseInt(value, 10))
  @IsNumber({}, { each: false })
  index: number;
}

/**
 * Body za updateCategoryIndexes endpoint
 */
export class UpdateCategoryIndexesBody {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CategoryIndexUpdate)
  categories: CategoryIndexUpdate[];
}
