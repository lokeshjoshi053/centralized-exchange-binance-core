"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifyTotp = verifyTotp;
const crypto_1 = require("crypto");
function decodeBase32(secret) {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    const normalized = secret.replace(/=+$/g, '').replace(/\s+/g, '').toUpperCase();
    let bits = '';
    for (const char of normalized) {
        const index = alphabet.indexOf(char);
        if (index === -1) {
            throw new Error('Invalid base32 secret');
        }
        bits += index.toString(2).padStart(5, '0');
    }
    const bytes = [];
    for (let index = 0; index + 8 <= bits.length; index += 8) {
        bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
    }
    return Buffer.from(bytes);
}
function generateTotp(secret, step) {
    const key = decodeBase32(secret);
    const buffer = Buffer.alloc(8);
    buffer.writeBigUInt64BE(BigInt(step));
    const digest = (0, crypto_1.createHmac)('sha1', key).update(buffer).digest();
    const offset = digest[digest.length - 1] & 0x0f;
    const code = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
    return code.toString().padStart(6, '0');
}
function verifyTotp(secret, code, window = 1, periodSeconds = 30) {
    if (!/^\d{6}$/.test(code)) {
        return false;
    }
    const currentStep = Math.floor(Date.now() / 1000 / periodSeconds);
    const provided = Buffer.from(code);
    for (let offset = -window; offset <= window; offset += 1) {
        const expected = Buffer.from(generateTotp(secret, currentStep + offset));
        if (provided.length === expected.length && (0, crypto_1.timingSafeEqual)(provided, expected)) {
            return true;
        }
    }
    return false;
}
//# sourceMappingURL=totp.util.js.map