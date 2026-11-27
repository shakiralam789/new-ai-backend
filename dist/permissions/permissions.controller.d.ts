import { PermissionsService } from './permissions.service.js';
export declare class PermissionsController {
    private readonly permissionsService;
    constructor(permissionsService: PermissionsService);
    getCustomRoles(): Promise<({
        _count: {
            users: number;
        };
    } & {
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        slug: string;
        description: string | null;
        permissions: string[];
        isSystem: boolean;
    })[]>;
    getAvailablePermissions(): Promise<import("./permissions.service.js").SystemPermissionDef[]>;
    createCustomRole(body: {
        name: string;
        description?: string;
        permissions: string[];
    }): Promise<{
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        slug: string;
        description: string | null;
        permissions: string[];
        isSystem: boolean;
    }>;
    updateCustomRole(id: string, body: {
        name?: string;
        description?: string;
        permissions?: string[];
    }): Promise<{
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        slug: string;
        description: string | null;
        permissions: string[];
        isSystem: boolean;
    }>;
    deleteCustomRole(id: string): Promise<{
        name: string;
        id: string;
        createdAt: Date;
        updatedAt: Date;
        slug: string;
        description: string | null;
        permissions: string[];
        isSystem: boolean;
    }>;
    getTeamMembers(): Promise<{
        id: string;
        email: string;
        name: string | null;
        role: import("@prisma/client").$Enums.UserRole;
        customRoleId: string | null;
        customRole: {
            name: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            slug: string;
            description: string | null;
            permissions: string[];
            isSystem: boolean;
        } | null;
        isActive: boolean;
        avatarUrl: string | null | undefined;
        profession: string | null | undefined;
        createdAt: Date;
    }[]>;
    addTeamMember(body: {
        name: string;
        email: string;
        password?: string;
        customRoleId?: string;
        isSuperAdmin?: boolean;
    }): Promise<{
        customRole: {
            name: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            slug: string;
            description: string | null;
            permissions: string[];
            isSystem: boolean;
        } | null;
    } & {
        name: string | null;
        email: string;
        id: string;
        passwordHash: string;
        role: import("@prisma/client").$Enums.UserRole;
        customRoleId: string | null;
        isActive: boolean;
        onboardingDone: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>;
    updateTeamMember(id: string, body: {
        customRoleId?: string | null;
        isSuperAdmin?: boolean;
        isActive?: boolean;
        name?: string;
    }): Promise<{
        customRole: {
            name: string;
            id: string;
            createdAt: Date;
            updatedAt: Date;
            slug: string;
            description: string | null;
            permissions: string[];
            isSystem: boolean;
        } | null;
    } & {
        name: string | null;
        email: string;
        id: string;
        passwordHash: string;
        role: import("@prisma/client").$Enums.UserRole;
        customRoleId: string | null;
        isActive: boolean;
        onboardingDone: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>;
    removeTeamMember(id: string): Promise<{
        name: string | null;
        email: string;
        id: string;
        passwordHash: string;
        role: import("@prisma/client").$Enums.UserRole;
        customRoleId: string | null;
        isActive: boolean;
        onboardingDone: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>;
}
