import { AnalysisDepth, PreferredLanguage } from '@prisma/client';
export declare class UpdateProfileDto {
    name?: string;
    profession?: string;
    industry?: string;
    company?: string;
    location?: string;
    bio?: string;
    avatarUrl?: string | null;
    coverUrl?: string | null;
}
export declare class UpdatePreferencesDto {
    preferredLanguage?: PreferredLanguage;
    analysisDepth?: AnalysisDepth;
    notificationFrequency?: string;
    geographicCoverage?: string[];
    quietHoursStart?: string;
    quietHoursEnd?: string;
    darkMode?: boolean;
}
export declare class UploadImageDto {
    dataUrl: string;
    type: 'avatar' | 'cover';
}
export declare class UpdateUserStatusDto {
    isActive: boolean;
}
