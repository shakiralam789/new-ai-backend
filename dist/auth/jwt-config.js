import { Logger } from '@nestjs/common';
const logger = new Logger('JwtConfig');
const KNOWN_PLACEHOLDER_SECRETS = new Set([
    'dev-secret-change-in-production-32chars-min',
    'change-this-to-a-random-secret-in-production',
]);
const DEV_ONLY_SECRET = 'dev-secret-change-in-production-32chars-min';
const MIN_PRODUCTION_SECRET_LENGTH = 32;
let warnedAboutDevSecret = false;
export function isProduction(config) {
    return config.get('NODE_ENV') === 'production';
}
export function resolveJwtSecret(config) {
    const secret = config.get('JWT_SECRET')?.trim();
    if (isProduction(config)) {
        if (!secret || secret.length < MIN_PRODUCTION_SECRET_LENGTH || KNOWN_PLACEHOLDER_SECRETS.has(secret)) {
            throw new Error(`JWT_SECRET must be set to a random value of at least ${MIN_PRODUCTION_SECRET_LENGTH} characters in production ` +
                '(generate one with: openssl rand -base64 48).');
        }
        return secret;
    }
    if (!secret) {
        if (!warnedAboutDevSecret) {
            logger.warn('JWT_SECRET is not set; using an insecure development-only secret.');
            warnedAboutDevSecret = true;
        }
        return DEV_ONLY_SECRET;
    }
    return secret;
}
export function jwtModuleOptions(config) {
    return {
        secret: resolveJwtSecret(config),
        signOptions: {
            expiresIn: (config.get('JWT_EXPIRES_IN') || '7d'),
        },
    };
}
export function signUserToken(jwtService, user) {
    const payload = { sub: user.id, email: user.email, role: user.role, tv: user.tokenVersion };
    return jwtService.signAsync(payload);
}
//# sourceMappingURL=jwt-config.js.map