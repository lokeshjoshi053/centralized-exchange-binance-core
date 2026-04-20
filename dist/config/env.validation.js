"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateEnv = validateEnv;
function validateEnv(config) {
    const nodeEnv = config.NODE_ENV ?? 'development';
    const binanceMockMode = (config.BINANCE_MOCK_MODE ?? 'true').toLowerCase() === 'true';
    const queueInlineMode = (config.QUEUE_INLINE_MODE ?? 'false').toLowerCase() === 'true';
    const allowMockAuth = (config.ALLOW_MOCK_AUTH ?? 'true').toLowerCase() === 'true';
    const dbSynchronize = (config.DB_SYNCHRONIZE ?? 'true').toLowerCase() === 'true';
    const fail = (message) => {
        throw new Error(`Invalid environment configuration: ${message}`);
    };
    if (!binanceMockMode) {
        if (!config.BINANCE_API_KEY || !config.BINANCE_API_SECRET) {
            fail('BINANCE_API_KEY and BINANCE_API_SECRET are required when BINANCE_MOCK_MODE=false');
        }
    }
    if (nodeEnv === 'production') {
        if (dbSynchronize) {
            fail('DB_SYNCHRONIZE must be false in production');
        }
        if (queueInlineMode) {
            fail('QUEUE_INLINE_MODE must be false in production');
        }
        if (allowMockAuth) {
            fail('ALLOW_MOCK_AUTH must be false in production');
        }
        if (!config.INTERNAL_ADMIN_TOKEN) {
            fail('INTERNAL_ADMIN_TOKEN must be set in production');
        }
    }
    return config;
}
//# sourceMappingURL=env.validation.js.map