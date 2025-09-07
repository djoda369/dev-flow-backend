import { OmitType } from '@nestjs/swagger';
import { Exclude, Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { FilterMeta } from 'api/types/filter.types';
import { Service } from 'api/models/service.modal';

/**
 * CREATE Body - izbacujemo `_id` i sve što ne želimo da korisnik menja (npr. sistemska polja).
 */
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
