import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { AnalysisDepth, PreferredLanguage } from '@prisma/client';

/** Image URLs a profile may point at: our own upload paths, or an absolute http(s) URL. */
const PROFILE_IMAGE_URL = /^(\/uploads\/(avatars|covers)\/[\w.-]+|https?:\/\/[^\s"'<>]+)$/;

export class UpdateProfileDto {
  @IsOptional() @IsString() @MaxLength(100)
  name?: string;

  @IsOptional() @IsString() @MaxLength(200)
  profession?: string;

  @IsOptional() @IsString() @MaxLength(200)
  industry?: string;

  @IsOptional() @IsString() @MaxLength(200)
  company?: string;

  @IsOptional() @IsString() @MaxLength(200)
  location?: string;

  @IsOptional() @IsString() @MaxLength(2000)
  bio?: string;

  @IsOptional() @IsString() @MaxLength(2048) @Matches(PROFILE_IMAGE_URL, { message: 'avatarUrl must be an uploaded image path or http(s) URL' })
  avatarUrl?: string | null;

  @IsOptional() @IsString() @MaxLength(2048) @Matches(PROFILE_IMAGE_URL, { message: 'coverUrl must be an uploaded image path or http(s) URL' })
  coverUrl?: string | null;
}

export class UpdatePreferencesDto {
  @IsOptional() @IsEnum(PreferredLanguage)
  preferredLanguage?: PreferredLanguage;

  @IsOptional() @IsEnum(AnalysisDepth)
  analysisDepth?: AnalysisDepth;

  @IsOptional() @IsString() @MaxLength(20)
  notificationFrequency?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) @MaxLength(50, { each: true })
  geographicCoverage?: string[];

  @IsOptional() @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  quietHoursStart?: string;

  @IsOptional() @IsString() @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  quietHoursEnd?: string;

  @IsOptional() @IsBoolean()
  darkMode?: boolean;
}

export class UploadImageDto {
  // ~10 MB of image data is ~13.4 MB once base64-encoded.
  @IsString() @MaxLength(14 * 1024 * 1024)
  dataUrl: string;

  @IsIn(['avatar', 'cover'])
  type: 'avatar' | 'cover';
}

export class UpdateUserStatusDto {
  @IsBoolean()
  isActive: boolean;
}
