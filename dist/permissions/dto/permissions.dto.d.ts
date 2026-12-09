export declare class UpdateCustomRoleDto {
    name?: string;
    description?: string;
    permissions?: string[];
}
export declare class CreateCustomRoleDto {
    name: string;
    description?: string;
    permissions: string[];
}
export declare class AddTeamMemberDto {
    name: string;
    email: string;
    password?: string;
    customRoleId?: string;
    isSuperAdmin?: boolean;
}
export declare class UpdateTeamMemberDto {
    customRoleId?: string | null;
    isSuperAdmin?: boolean;
    isActive?: boolean;
    name?: string;
}
export declare class InviteExistingUserDto {
    email: string;
    customRoleId?: string;
}
export declare class DirectCreateTeamMemberDto {
    name: string;
    email: string;
    customRoleId?: string;
}
export declare class SetInvitationPasswordDto {
    password: string;
}
