import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SYSTEM_PERMISSIONS } from '../permissions.service.js';

const PERMISSION_KEYS = SYSTEM_PERMISSIONS.map((p) => p.key);

export class UpdateCustomRoleDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  name?: string;

  @IsOptional() @IsString() @MaxLength(500)
  description?: string;

  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsIn(PERMISSION_KEYS, { each: true })
  permissions?: string[];
}

export class CreateCustomRoleDto {
  @IsString() @MinLength(1) @MaxLength(100)
  name: string;

  @IsOptional() @IsString() @MaxLength(500)
  description?: string;

  @IsArray() @ArrayMaxSize(50) @IsIn(PERMISSION_KEYS, { each: true })
  permissions: string[];
}

export class AddTeamMemberDto {
  @IsString() @MinLength(1) @MaxLength(100)
  name: string;

  @IsEmail()
  email: string;

  @IsOptional() @IsString() @MinLength(8) @MaxLength(128)
  password?: string;

  @IsOptional() @IsUUID()
  customRoleId?: string;

  @IsOptional() @IsBoolean()
  isSuperAdmin?: boolean;
}

export class UpdateTeamMemberDto {
  @IsOptional() @IsUUID()
  customRoleId?: string | null;

  @IsOptional() @IsBoolean()
  isSuperAdmin?: boolean;

  @IsOptional() @IsBoolean()
  isActive?: boolean;

  @IsOptional() @IsString() @MinLength(1) @MaxLength(100)
  name?: string;
}

export class InviteExistingUserDto {
  @IsEmail()
  email: string;

  @IsOptional() @IsUUID()
  customRoleId?: string;
}

export class DirectCreateTeamMemberDto {
  @IsString() @MinLength(1) @MaxLength(100)
  name: string;

  @IsEmail()
  email: string;

  @IsOptional() @IsUUID()
  customRoleId?: string;
}

export class SetInvitationPasswordDto {
  @IsString() @MinLength(6) @MaxLength(128)
  password: string;
}
