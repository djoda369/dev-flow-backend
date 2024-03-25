import { PickType } from '@nestjs/swagger';
import { Exclude, Type } from 'class-transformer';
import { IsOptional, ValidateNested } from 'class-validator';

import { Rule } from 'api/models/rules.models';

import { FilterMeta } from './filter.types';

//* Create Rule
export class CreateRuleBody extends PickType(Rule, ['ruleText', 'title']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}
//* Update Rule
export class UpdateRuleBody extends PickType(Rule, ['ruleText', 'title']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

// * Filter Rule
export class FilterRulesResponse {
  @ValidateNested({ each: true })
  @Type(() => Rule)
  data: Rule[];

  @ValidateNested()
  meta: FilterMeta;
}

export class FilterSingleRuleResponse {
  @ValidateNested()
  @Type(() => Rule)
  data: Rule;
}
