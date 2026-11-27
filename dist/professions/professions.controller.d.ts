import { ProfessionsService } from './professions.service.js';
export declare class ProfessionsController {
    private readonly professionsService;
    constructor(professionsService: ProfessionsService);
    getApprovedProfessions(): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }[]>;
    submitCustomProfession(body: {
        title: string;
        category?: string;
    }, userId: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
    getAdminProfessions(status?: 'APPROVED' | 'PENDING' | 'REJECTED'): Promise<{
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
    createProfession(body: {
        title: string;
        category: string;
    }): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
    approveProfession(id: string, body?: {
        category?: string;
    }): Promise<{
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
    updateProfession(id: string, body: {
        title?: string;
        category?: string;
    }): Promise<{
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
