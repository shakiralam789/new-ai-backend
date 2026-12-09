import { ProfessionsService } from './professions.service.js';
import { ApproveProfessionDto, CreateProfessionDto, SubmitCustomProfessionDto, UpdateProfessionDto } from './dto/professions.dto.js';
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
    submitCustomProfession(body: SubmitCustomProfessionDto, userId: string): Promise<{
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
    createProfession(body: CreateProfessionDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        status: import("@prisma/client").$Enums.ProfessionStatus;
        title: string;
        submittedBy: string | null;
    }>;
    approveProfession(id: string, body?: ApproveProfessionDto): Promise<{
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
    updateProfession(id: string, body: UpdateProfessionDto): Promise<{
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
