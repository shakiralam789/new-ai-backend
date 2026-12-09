import { ConfigService } from '@nestjs/config';
import type { JwtModuleOptions, JwtService } from '@nestjs/jwt';
export declare function isProduction(config: ConfigService): boolean;
export declare function resolveJwtSecret(config: ConfigService): string;
export declare function jwtModuleOptions(config: ConfigService): JwtModuleOptions;
export interface JwtPayload {
    sub: string;
    email: string;
    role: string;
    tv?: number;
}
export declare function signUserToken(jwtService: JwtService, user: {
    id: string;
    email: string;
    role: string;
    tokenVersion: number;
}): Promise<string>;
