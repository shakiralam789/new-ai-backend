import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

class InterestCategoryFieldsDto {

  @IsOptional() @IsString() @MaxLength(100)
  nameBn?: string;

  @IsOptional() @IsString() @MaxLength(100) @Matches(/^[a-z0-9-]+$/, { message: 'slug may contain only lowercase letters, digits and dashes' })
  slug?: string;

  @IsOptional() @IsString() @MaxLength(50)
  icon?: string;

  @IsOptional() @IsString() @MaxLength(1000)
  description?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(500) @IsString({ each: true }) @MaxLength(100, { each: true })
  keywords?: string[];

  @IsOptional() @IsArray() @ArrayMaxSize(500) @IsString({ each: true }) @MaxLength(100, { each: true })
  negativeKeywords?: string[];

  @IsOptional() @IsInt()
  sortOrder?: number;

  @IsOptional() @IsBoolean()
  isActive?: boolean;
}

export class UpdateInterestCategoryDto extends InterestCategoryFieldsDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  nameEn?: string;
}

export class CreateInterestCategoryDto extends InterestCategoryFieldsDto {
  @IsString() @MinLength(1) @MaxLength(100)
  nameEn: string;
}

export class SetUserInterestsDto {
  @IsArray() @ArrayMaxSize(100) @IsUUID('all', { each: true })
  categoryIds: string[];
}
