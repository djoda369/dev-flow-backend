import { OmitType } from '@nestjs/swagger';
import { Exclude, Expose, Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsMongoId,
  IsNumber,
  IsOptional,
  ValidateNested,
} from 'class-validator';

import { Category } from 'api/models/category.modal';
import { Service } from 'api/models/service.modal';
import { FilterMeta } from 'api/types/filter.types';

/**
 * CREATE Body - izbacujemo `_id` i sve što ne želimo da korisnik menja (npr. sistemska polja).
 */
export class ServiceType extends OmitType(Service, ['__v', 'category']) {
  @Expose()
  @ValidateNested()
  @Type(() => Category)
  category: Category;
}

export class CreateServiceBody extends OmitType(Service, ['__v', '_id']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

/**
 * UPDATE Body - isto, ali izbacujemo `_id`.
 */
export class UpdateServiceBody extends OmitType(Service, ['__v', '_id']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

/**
 * Filter response - vraća niz servisa + meta podatke za paginaciju/sort.
 */
export class FilterServiceResponse {
  @ValidateNested({ each: true })
  @Type(() => Service)
  data: Service[];

  @ValidateNested()
  meta: FilterMeta;
}

/**
 * Response za single service.
 */
export class FilterSingleServiceResponse {
  @ValidateNested()
  @Type(() => Service)
  data: Service;
}

/**
 * Type za ažuriranje indeksa servisa
 */
export class ServiceIndexUpdate {
  @Expose()
  @IsMongoId()
  id: string;

  @Expose()
  @Transform(({ value }) => parseInt(value, 10))
  @IsNumber({}, { each: false })
  index: number;
}

/**
 * Body za updateServiceIndexes endpoint
 */
export class UpdateServiceIndexesBody {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ServiceIndexUpdate)
  services: ServiceIndexUpdate[];
}
