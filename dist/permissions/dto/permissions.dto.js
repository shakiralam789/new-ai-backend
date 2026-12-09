var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
import { ArrayMaxSize, IsArray, IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength, } from 'class-validator';
import { SYSTEM_PERMISSIONS } from '../permissions.service.js';
const PERMISSION_KEYS = SYSTEM_PERMISSIONS.map((p) => p.key);
export class UpdateCustomRoleDto {
    name;
    description;
    permissions;
}
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], UpdateCustomRoleDto.prototype, "name", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(500),
    __metadata("design:type", String)
], UpdateCustomRoleDto.prototype, "description", void 0);
__decorate([
    IsOptional(),
    IsArray(),
    ArrayMaxSize(50),
    IsIn(PERMISSION_KEYS, { each: true }),
    __metadata("design:type", Array)
], UpdateCustomRoleDto.prototype, "permissions", void 0);
export class CreateCustomRoleDto {
    name;
    description;
    permissions;
}
__decorate([
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], CreateCustomRoleDto.prototype, "name", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MaxLength(500),
    __metadata("design:type", String)
], CreateCustomRoleDto.prototype, "description", void 0);
__decorate([
    IsArray(),
    ArrayMaxSize(50),
    IsIn(PERMISSION_KEYS, { each: true }),
    __metadata("design:type", Array)
], CreateCustomRoleDto.prototype, "permissions", void 0);
export class AddTeamMemberDto {
    name;
    email;
    password;
    customRoleId;
    isSuperAdmin;
}
__decorate([
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], AddTeamMemberDto.prototype, "name", void 0);
__decorate([
    IsEmail(),
    __metadata("design:type", String)
], AddTeamMemberDto.prototype, "email", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MinLength(8),
    MaxLength(128),
    __metadata("design:type", String)
], AddTeamMemberDto.prototype, "password", void 0);
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], AddTeamMemberDto.prototype, "customRoleId", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], AddTeamMemberDto.prototype, "isSuperAdmin", void 0);
export class UpdateTeamMemberDto {
    customRoleId;
    isSuperAdmin;
    isActive;
    name;
}
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", Object)
], UpdateTeamMemberDto.prototype, "customRoleId", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateTeamMemberDto.prototype, "isSuperAdmin", void 0);
__decorate([
    IsOptional(),
    IsBoolean(),
    __metadata("design:type", Boolean)
], UpdateTeamMemberDto.prototype, "isActive", void 0);
__decorate([
    IsOptional(),
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], UpdateTeamMemberDto.prototype, "name", void 0);
export class InviteExistingUserDto {
    email;
    customRoleId;
}
__decorate([
    IsEmail(),
    __metadata("design:type", String)
], InviteExistingUserDto.prototype, "email", void 0);
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], InviteExistingUserDto.prototype, "customRoleId", void 0);
export class DirectCreateTeamMemberDto {
    name;
    email;
    customRoleId;
}
__decorate([
    IsString(),
    MinLength(1),
    MaxLength(100),
    __metadata("design:type", String)
], DirectCreateTeamMemberDto.prototype, "name", void 0);
__decorate([
    IsEmail(),
    __metadata("design:type", String)
], DirectCreateTeamMemberDto.prototype, "email", void 0);
__decorate([
    IsOptional(),
    IsUUID(),
    __metadata("design:type", String)
], DirectCreateTeamMemberDto.prototype, "customRoleId", void 0);
export class SetInvitationPasswordDto {
    password;
}
__decorate([
    IsString(),
    MinLength(6),
    MaxLength(128),
    __metadata("design:type", String)
], SetInvitationPasswordDto.prototype, "password", void 0);
//# sourceMappingURL=permissions.dto.js.map