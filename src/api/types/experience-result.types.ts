import { OmitType } from '@nestjs/swagger';
import { Exclude, Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { ExperienceResult } from 'api/models/experience-result.model';
import { Experience } from 'api/models/experience.model';

import { FilterMeta } from './filter.types';

//* Create
export class CreateExperienceResultBody extends OmitType(ExperienceResult, [
  '_id',
  '__v',
]) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

//* Find
export class ExperienceResultWithExperience extends OmitType(ExperienceResult, [
  'experience',
]) {
  @ValidateNested()
  @Type(() => Experience)
  public experience: Experience;
}

//* Filter
export class FilterExperienceResultsResponse {
  @ValidateNested({ each: true })
  @Type(() => ExperienceResult)
  data: ExperienceResult[];

  @ValidateNested()
  meta: FilterMeta;
}

export class FilterSingleExperienceResultResponse {
  @ValidateNested()
  @Type(() => ExperienceResultWithExperience)
  data: ExperienceResultWithExperience;
}
