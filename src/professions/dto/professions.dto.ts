import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class SubmitCustomProfessionDto {
  @IsString() @MinLength(2) @MaxLength(120)
  title: string;

  @IsOptional() @IsString() @MaxLength(100)
  category?: string;
}

export class CreateProfessionDto {
  @IsString() @MinLength(2) @MaxLength(120)
  title: string;

  @IsString() @MaxLength(100)
  category: string;
}

export class ApproveProfessionDto {
  @IsOptional() @IsString() @MaxLength(100)
  category?: string;
}

export class UpdateProfessionDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120)
  title?: string;

  @IsOptional() @IsString() @MaxLength(100)
  category?: string;
}
