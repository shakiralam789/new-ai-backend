import { IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateIndicatorDto {
  @IsOptional() @IsNumber()
  value?: number;

  @IsOptional() @IsNumber()
  previousValue?: number;

  @IsOptional() @IsString() @MaxLength(50)
  referencePeriod?: string;

  @IsOptional() @IsString() @MaxLength(2000)
  interpretation?: string;

  @IsOptional() @IsString() @MaxLength(50)
  unit?: string;

  @IsOptional() @IsString() @MaxLength(200)
  name?: string;

  @IsOptional() @IsString() @MaxLength(200)
  nameBn?: string;
}
