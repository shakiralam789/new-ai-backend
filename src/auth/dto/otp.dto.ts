import { IsEmail, IsString, MinLength, MaxLength } from 'class-validator';

export class RequestSignupOtpDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  @MaxLength(128)
  password: string;
}

export class VerifySignupOtpDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  @MaxLength(6)
  otp: string;
}

export class RequestForgotPasswordOtpDto {
  @IsEmail()
  email: string;
}

export class ResetPasswordWithOtpDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  @MaxLength(6)
  otp: string;

  @IsString()
  @MinLength(6)
  @MaxLength(128)
  newPassword: string;
}
