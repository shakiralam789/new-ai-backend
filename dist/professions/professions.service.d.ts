import { PrismaService } from '../prisma/prisma.service.js';
export declare const SEED_PROFESSION_GROUPS: {
    category: string;
    roles: string[];
}[];
export declare class ProfessionsService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    seedInitialIfNeeded(): Promise<void>;
    getApprovedProfessions(): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }[]>;
    submitCustomProfession(title: string, category?: string, userId?: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
    getAllProfessionsForAdmin(status?: 'APPROVED' | 'PENDING' | 'REJECTED'): Promise<{
        professions: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            category: string;
            status: import("@prisma/client").$Enums.ProfessionStatus;
            title: string;
            submittedBy: string | null;
        }[];
        counts: {
            pending: number;
            approved: number;
            rejected: number;
            total: number;
        };
    }>;
    createProfessionByAdmin(title: string, category: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
    approveProfession(id: string, category?: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
    rejectProfession(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
    updateProfession(id: string, title?: string, category?: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
    deleteProfession(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
}
