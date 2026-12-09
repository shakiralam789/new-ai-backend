import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  // No strength rule here: login must accept any password a user was allowed to set
  // (signup and reset allow 6+ characters). Strength is enforced where passwords are set.
  @MinLength(1)
  @MaxLength(128)
  password: string;
}
