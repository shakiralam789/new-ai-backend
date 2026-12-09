import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { SourceCategory } from '@prisma/client';

const FEED_URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true };

export class UpdateSourceDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(200)
  name?: string;

  @IsOptional() @IsString() @MinLength(1) @MaxLength(253)
  domain?: string;

  @IsOptional() @IsUrl(FEED_URL_OPTIONS) @MaxLength(2048)
  feedUrl?: string;

  @IsOptional() @IsEnum(SourceCategory)
  category?: SourceCategory;

  @IsOptional() @IsString() @MaxLength(10)
  language?: string;

  @IsOptional() @IsInt() @Min(0) @Max(100)
  reliabilityRating?: number;

  @IsOptional() @IsInt() @Min(5) @Max(10080)
  fetchIntervalMins?: number;

  @IsOptional() @IsBoolean()
  isEnabled?: boolean;
}

export class CreateSourceDto {
  @IsString() @MinLength(1) @MaxLength(200)
  name: string;

  @IsString() @MinLength(1) @MaxLength(253)
  domain: string;

  @IsUrl(FEED_URL_OPTIONS) @MaxLength(2048)
  feedUrl: string;

  @IsOptional() @IsEnum(SourceCategory)
  category?: SourceCategory;

  @IsOptional() @IsString() @MaxLength(10)
  language?: string;

  @IsOptional() @IsInt() @Min(0) @Max(100)
  reliabilityRating?: number;

  @IsOptional() @IsInt() @Min(5) @Max(10080)
  fetchIntervalMins?: number;

  @IsOptional() @IsBoolean()
  isEnabled?: boolean;
}
