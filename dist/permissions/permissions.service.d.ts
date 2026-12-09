import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailService } from '../mail/mail.service.js';
export interface SystemPermissionDef {
    key: string;
    label: string;
    category: string;
    description: string;
}
export declare const SYSTEM_PERMISSIONS: SystemPermissionDef[];
export declare class PermissionsService {
    private readonly prisma;
    private readonly mailService;
    private readonly configService;
    private readonly jwtService;
    private readonly logger;
    constructor(prisma: PrismaService, mailService: MailService, configService: ConfigService, jwtService: JwtService);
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
        tokenVersion: number;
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
        tokenVersion: number;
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
        tokenVersion: number;
        createdAt: Date;
        updatedAt: Date;
    }>;
    inviteExistingUser(inviterId: string, data: {
        email: string;
        customRoleId?: string;
    }): Promise<{
        invitation: {
            user: {
                name: string | null;
                email: string;
                id: string;
                passwordHash: string;
                role: import("@prisma/client").$Enums.UserRole;
                customRoleId: string | null;
                isActive: boolean;
                onboardingDone: boolean;
                tokenVersion: number;
                createdAt: Date;
                updatedAt: Date;
            } | null;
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
            email: string;
            id: string;
            customRoleId: string | null;
            createdAt: Date;
            updatedAt: Date;
            expiresAt: Date;
            userId: string | null;
            status: import("@prisma/client").$Enums.InvitationStatus;
            invitedById: string;
            token: string;
            needsPasswordSetup: boolean;
        };
        message: string;
    }>;
    directCreateTeamMember(inviterId: string, data: {
        name: string;
        email: string;
        customRoleId?: string;
    }): Promise<{
        invitation: {
            user: {
                name: string | null;
                email: string;
                id: string;
                passwordHash: string;
                role: import("@prisma/client").$Enums.UserRole;
                customRoleId: string | null;
                isActive: boolean;
                onboardingDone: boolean;
                tokenVersion: number;
                createdAt: Date;
                updatedAt: Date;
            } | null;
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
            email: string;
            id: string;
            customRoleId: string | null;
            createdAt: Date;
            updatedAt: Date;
            expiresAt: Date;
            userId: string | null;
            status: import("@prisma/client").$Enums.InvitationStatus;
            invitedById: string;
            token: string;
            needsPasswordSetup: boolean;
        };
        message: string;
    }>;
    getAllInvitations(): Promise<({
        user: {
            name: string | null;
            email: string;
            id: string;
            profile: {
                profession: string | null;
                avatarUrl: string | null;
            } | null;
        } | null;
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
        invitedBy: {
            name: string | null;
            email: string;
            id: string;
        };
    } & {
        email: string;
        id: string;
        customRoleId: string | null;
        createdAt: Date;
        updatedAt: Date;
        expiresAt: Date;
        userId: string | null;
        status: import("@prisma/client").$Enums.InvitationStatus;
        invitedById: string;
        token: string;
        needsPasswordSetup: boolean;
    })[]>;
    revokeInvitation(id: string): Promise<{
        email: string;
        id: string;
        customRoleId: string | null;
        createdAt: Date;
        updatedAt: Date;
        expiresAt: Date;
        userId: string | null;
        status: import("@prisma/client").$Enums.InvitationStatus;
        invitedById: string;
        token: string;
        needsPasswordSetup: boolean;
    }>;
    resendInvitation(id: string): Promise<{
        message: string;
    }>;
    getPendingInvitationsForUser(email: string, userId: string): Promise<({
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
        invitedBy: {
            name: string | null;
            email: string;
        };
    } & {
        email: string;
        id: string;
        customRoleId: string | null;
        createdAt: Date;
        updatedAt: Date;
        expiresAt: Date;
        userId: string | null;
        status: import("@prisma/client").$Enums.InvitationStatus;
        invitedById: string;
        token: string;
        needsPasswordSetup: boolean;
    })[]>;
    acceptInvitation(invitationId: string, userId: string): Promise<{
        message: string;
    }>;
    declineInvitation(invitationId: string, userId: string): Promise<{
        message: string;
    }>;
    getInvitationByToken(token: string): Promise<{
        id: string;
        email: string;
        name: string | null;
        roleName: string;
        roleDescription: string | null | undefined;
        permissions: string[];
        inviterName: string;
        status: import("@prisma/client").$Enums.InvitationStatus;
        isExpired: boolean;
        expiresAt: Date;
        needsPasswordSetup: boolean;
    }>;
    setPasswordForInvitation(token: string, password: string): Promise<{
        token: string;
        user: {
            name: string | null;
            email: string;
            id: string;
            role: import("@prisma/client").$Enums.UserRole;
            customRoleId: string | null;
            onboardingDone: boolean;
        };
        message: string;
    }>;
    searchUsersForInvite(search: string): Promise<{
        id: string;
        name: string | null;
        email: string;
        role: import("@prisma/client").$Enums.UserRole;
        avatarUrl: string | null;
        customRoleName: string | null;
        isTeamMember: boolean;
        hasPendingInvite: boolean;
    }[]>;
}
