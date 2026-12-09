import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class TranslateArticleDto {
  @IsOptional() @IsIn(['bn', 'en'])
  targetLang?: 'bn' | 'en';
}

export class ArticleFeedbackDto {
  @IsIn(['helpful', 'misleading', 'RELEVANT', 'IRRELEVANT', 'MORE_LIKE_THIS', 'LESS_LIKE_THIS'])
  type: string;
}

export class RecordReadDto {
  @IsOptional() @IsInt() @Min(0) @Max(86400)
  durationSecs?: number;
}

export class ChatHistoryItemDto {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @IsString() @MaxLength(10000)
  content: string;
}

export class ChatWithArticleDto {
  @IsString() @MaxLength(1000)
  message: string;

  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => ChatHistoryItemDto)
  history?: ChatHistoryItemDto[];

  @IsOptional() @IsIn(['bn', 'en'])
  lang?: 'bn' | 'en';
}
