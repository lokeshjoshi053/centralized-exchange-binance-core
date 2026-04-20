"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.decimalToBigInt = decimalToBigInt;
exports.bigIntToDecimal = bigIntToDecimal;
exports.addDecimal = addDecimal;
exports.subtractDecimal = subtractDecimal;
exports.compareDecimal = compareDecimal;
exports.isPositiveDecimal = isPositiveDecimal;
exports.minDecimal = minDecimal;
const SCALE = 18n;
const MULTIPLIER = 10n ** SCALE;
function normalizeInput(value) {
    if (!value || Number.isNaN(Number(value))) {
        throw new Error(`Invalid decimal value: ${value}`);
    }
    return value.trim();
}
function decimalToBigInt(value) {
    const normalized = normalizeInput(value);
    const negative = normalized.startsWith('-');
    const unsigned = negative ? normalized.slice(1) : normalized;
    const [wholeRaw, fractionRaw = ''] = unsigned.split('.');
    const whole = wholeRaw === '' ? '0' : wholeRaw;
    const fraction = `${fractionRaw}000000000000000000`.slice(0, 18);
    const result = BigInt(whole) * MULTIPLIER + BigInt(fraction);
    return negative ? -result : result;
}
function bigIntToDecimal(value) {
    const negative = value < 0n;
    const absolute = negative ? -value : value;
    const whole = absolute / MULTIPLIER;
    const fraction = (absolute % MULTIPLIER).toString().padStart(18, '0').replace(/0+$/, '');
    const formatted = fraction.length > 0 ? `${whole.toString()}.${fraction}` : whole.toString();
    return negative ? `-${formatted}` : formatted;
}
function addDecimal(a, b) {
    return bigIntToDecimal(decimalToBigInt(a) + decimalToBigInt(b));
}
function subtractDecimal(a, b) {
    return bigIntToDecimal(decimalToBigInt(a) - decimalToBigInt(b));
}
function compareDecimal(a, b) {
    const left = decimalToBigInt(a);
    const right = decimalToBigInt(b);
    if (left === right) {
        return 0;
    }
    return left > right ? 1 : -1;
}
function isPositiveDecimal(value) {
    return compareDecimal(value, '0') === 1;
}
function minDecimal(a, b) {
    return compareDecimal(a, b) <= 0 ? a : b;
}
//# sourceMappingURL=decimal.util.js.map