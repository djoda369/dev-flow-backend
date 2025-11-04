import { OmitType } from '@nestjs/swagger';
import { Ref } from '@typegoose/typegoose';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsMongoId,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

import { BookedTime } from 'api/models/booked-time.model';
import { User } from 'api/models/user.model';

import { FilterMeta } from './filter.types';

/** -------------------- CREATE -------------------- */
/**
 * Create – dobija sva polja iz BookedTime (bez __v i _id).
 * duration ili endDateTime mogu biti priloženi, ali ako nisu oba,
 * endDateTime se izračunava automatski.
 */
export class CreateBookedTimeBody extends OmitType(BookedTime, [
  '__v',
  '_id',
  'endDateTime',
  'startDateTime',
  'duration',
  'employee',
  'notes',
]) {
  @IsDate()
  @Type(() => Date)
  public startDateTime!: Date | string;

  @IsNumber()
  public duration!: number; // u minutama

  @IsOptional()
  @IsMongoId()
  public employee?: Ref<User>; // null = za sve zaposlene

  @IsOptional()
  @IsString()
  public notes?: string;
}

/** -------------------- UPDATE -------------------- */
/**
 * Update – dozvoljava menjanje polja.
 * Ako se menja startDateTime ili duration, endDateTime se automatski izračunava.
 */
export class UpdateBookedTimeBody extends OmitType(BookedTime, [
  '__v',
  '_id',
  'endDateTime',
  'startDateTime',
  'duration',
  'employee',
  'notes',
]) {
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  public startDateTime?: Date | string;

  @IsOptional()
  @IsNumber()
  public duration?: number; // u minutama

  @IsOptional()
  @IsMongoId()
  public employee?: Ref<User> | null; // null = za sve zaposlene

  @IsOptional()
  @IsString()
  public notes?: string;
}

/** -------------------- RESPONSE TYPES -------------------- */
/**
 * BookedTimeType – sa popolovanim employee ako postoji.
 */
export class BookedTimeType extends OmitType(BookedTime, ['__v', 'employee']) {
  @IsOptional()
  @ValidateNested()
  @Type(() => User)
  public employee?: User;
}

/** -------------------- FILTER RESPONSES -------------------- */
export class FilterBookedTimeResponse {
  @ValidateNested({ each: true })
  @Type(() => BookedTimeType)
  data!: BookedTimeType[];

  @ValidateNested()
  @Type(() => FilterMeta)
  meta!: FilterMeta;
}

export class FilterSingleBookedTimeResponse {
  @ValidateNested()
  @Type(() => BookedTimeType)
  data!: BookedTimeType;
}
