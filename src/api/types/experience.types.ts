import { OmitType } from '@nestjs/swagger';
import { Ref } from '@typegoose/typegoose';
import { Expose, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsMongoId,
  ValidateNested,
} from 'class-validator';

import {
  ChallengeTypeForPopulate,
  Experience,
} from 'api/models/experience.model';
import { Rule } from 'api/models/rules.models';
import { Document } from 'api/types/document.types';

import { FilterMeta } from './filter.types';

// create
export class CreateExperienceBody extends OmitType(Experience, [
  '__v',
  '_id',
  'experienceDate',
]) {
  @Expose()
  @IsDateString()
  public experienceDate: string;

  @IsMongoId({ each: true })
  public rules: Ref<Rule>[];
}

// find
export class ChallengeTypeForPopulatePopulated extends OmitType(
  ChallengeTypeForPopulate,
  ['challenge'],
) {
  @ValidateNested()
  @Type(() => Document)
  public challenge: Document;
}

export class ExperienceType extends OmitType(Experience, [
  '__v',
  'rules',
  'experienceDate',
  'challenges',
]) {
  @Expose()
  @IsDateString()
  public experienceDate: string;

  @ValidateNested({ each: true })
  @Type(() => Rule)
  public rules: Rule[];

  @ValidateNested({ each: true })
  @Type(() => ChallengeTypeForPopulatePopulated)
  public challenges: ChallengeTypeForPopulatePopulated[];
}

export class ExperienceTypeWithRules extends OmitType(Experience, [
  '__v',
  'rules',
]) {
  @ValidateNested({ each: true })
  @Type(() => Rule)
  public rules: Rule[];
}
// update
export class UpdateExperienceBody extends OmitType(Experience, [
  '__v',
  '_id',
  'experienceDate',
]) {
  @Expose()
  @IsDateString()
  public experienceDate: string;

  @IsMongoId({ each: true })
  public rules: Ref<Rule>[];
}

export class UpdateExperiencePublishedStatus {
  @IsBoolean()
  public published: boolean;
}

//Filter
export class FilterExperienceResponse {
  @ValidateNested({ each: true })
  @Type(() => ExperienceType)
  data: ExperienceType[];

  @ValidateNested()
  meta: FilterMeta;
}

export class FilterExperienceResponseList {
  @ValidateNested({ each: true })
  @Type(() => ExperienceType)
  data: ExperienceType[];
}

export class FilterSingleExperienceResponse {
  @ValidateNested()
  @Type(() => ExperienceType)
  data: ExperienceType;
}
