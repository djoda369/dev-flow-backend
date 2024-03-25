import { OmitType, PickType } from '@nestjs/swagger';
import { Exclude, Type } from 'class-transformer';
import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

import { ChallengeBonus } from 'api/models/challenges/challenge-bonus.model';
import { ChallengeCollection } from 'api/models/challenges/challenge-collection.model';
import { ChallengeHotspot } from 'api/models/challenges/challenge-hotspot.model';
import { ChallengePhoto } from 'api/models/challenges/challenge-photo.model';
import {
  ChallengeTriviaMultiChoiceModel,
  ChallengeType,
} from 'api/models/challenges/challenge-trivia-multichoice.model';
import { ChallengeTriviaTextInput } from 'api/models/challenges/challenge-trivia-text-input.model';
import { ChallengeVideo } from 'api/models/challenges/challenge-video.model';
import { Challenge } from 'api/models/challenges/challenge.model';

export class CreateChallengeMultichoiceBody extends OmitType(
  ChallengeTriviaMultiChoiceModel,
  ['__v', '_id'],
) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @ValidateNested()
  public challenge: ChallengeType;

  @IsBoolean()
  public training: boolean;

  @IsNumber()
  public points: number;
}

export class CreateChallengeTextInputBody extends OmitType(
  ChallengeTriviaTextInput,
  ['__v', '_id'],
) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsBoolean()
  public training: boolean;

  @IsNumber()
  public points: number;
}

export class CreateChallengePhotoBody extends OmitType(ChallengePhoto, [
  '__v',
  '_id',
]) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsBoolean()
  public training: boolean;

  @IsNumber()
  public points: number;
}

export class CreateChallengeVideoBody extends OmitType(ChallengeVideo, [
  '__v',
  '_id',
]) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsBoolean()
  public training: boolean;

  @IsNumber()
  public timeLimitMin: number;

  @IsNumber()
  public timeLimitMax: number;

  @IsNumber()
  public points: number;
}

export class CreateChallengeBonusBody extends OmitType(ChallengeBonus, [
  '__v',
  '_id',
]) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsNumber()
  public timeLimitMin: number;

  @IsNumber()
  public timeLimitMax: number;

  @IsNumber()
  public points: number;
}

export class CreateChallengeCollectionBody extends OmitType(
  ChallengeCollection,
  ['__v', '_id'],
) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsNumber()
  public points: number;
}

export class CreateChallengeHotspotBody extends OmitType(ChallengeHotspot, [
  '__v',
  '_id',
]) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsString()
  public answer: string;

  @IsNumber()
  public points: number;
}

export class UpdateChallengeMultichoiceBody extends OmitType(
  ChallengeTriviaMultiChoiceModel,
  ['__v', '_id'],
) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @ValidateNested()
  public challenge: ChallengeType;

  @IsNumber()
  @IsOptional()
  public points: number;

  @IsBoolean()
  public training: boolean;
}

export class UpdateChallengeTextInputBody extends OmitType(
  ChallengeTriviaTextInput,
  ['__v', '_id'],
) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsBoolean()
  public training: boolean;

  @IsNumber()
  @IsOptional()
  public points: number;
}

export class UpdateChallengePhotoBody extends OmitType(ChallengePhoto, [
  '__v',
  '_id',
]) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsBoolean()
  public training: boolean;

  @IsNumber()
  @IsOptional()
  public points: number;
}

export class UpdateChallengeVideoBody extends OmitType(ChallengeVideo, [
  '__v',
  '_id',
]) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsBoolean()
  public training: boolean;

  @IsNumber()
  public timeLimitMin: number;

  @IsNumber()
  public timeLimitMax: number;

  @IsNumber()
  @IsOptional()
  public points: number;
}

export class UpdateChallengeBonusBody extends OmitType(ChallengeBonus, [
  '__v',
  '_id',
]) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsNumber()
  public timeLimitMin: number;

  @IsNumber()
  public timeLimitMax: number;

  @IsNumber()
  @IsOptional()
  public points: number;
}

export class UpdateChallengeCollectionBody extends OmitType(
  ChallengeCollection,
  ['__v', '_id'],
) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsNumber()
  @IsOptional()
  public points: number;
}

export class UpdateChallengeHotspotBody extends OmitType(ChallengeHotspot, [
  '__v',
  '_id',
]) {
  @IsString()
  public category: string;

  @IsString()
  public title: string;

  @IsString()
  public image: string;

  @IsString()
  public challenge: string;

  @IsString()
  public answer: string;

  @IsNumber()
  @IsOptional()
  public points: number;
}
export class DeleteChallengeBody extends PickType(Challenge, ['category']) {
  @Exclude()
  @IsOptional()
  protected _: null;
}

export class FilterChalengesResponse {
  @ValidateNested({ each: true })
  @Type(() => Challenge)
  data: Challenge[];
}

export class FilterSingleChallengeResponse {
  @ValidateNested()
  @Type(() => Challenge)
  data: Challenge;
}
