declare class InterestCategoryFieldsDto {
    nameBn?: string;
    slug?: string;
    icon?: string;
    description?: string;
    keywords?: string[];
    negativeKeywords?: string[];
    sortOrder?: number;
    isActive?: boolean;
}
export declare class UpdateInterestCategoryDto extends InterestCategoryFieldsDto {
    nameEn?: string;
}
export declare class CreateInterestCategoryDto extends InterestCategoryFieldsDto {
    nameEn: string;
}
export declare class SetUserInterestsDto {
    categoryIds: string[];
}
export {};
