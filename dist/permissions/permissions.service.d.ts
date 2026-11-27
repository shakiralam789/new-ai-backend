import { PrismaService } from '../prisma/prisma.service.js';
export interface SystemPermissionDef {
    key: string;
    label: string;
    category: string;
    description: string;
}
export declare const SYSTEM_PERMISSIONS: SystemPermissionDef[];
export declare class PermissionsService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    seedInitialIfNeeded(): Promise<void>;
    getAllCustomRoles(): Promise<({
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
    getAvailablePermissions(): SystemPermissionDef[];
    createCustomRole(data: {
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
    updateCustomRole(id: string, data: {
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
    addTeamMember(data: {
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
    updateTeamMember(id: string, data: {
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
