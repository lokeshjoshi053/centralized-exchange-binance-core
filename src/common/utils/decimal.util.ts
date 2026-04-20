const SCALE = 18n;
const MULTIPLIER = 10n ** SCALE;

function normalizeInput(value: string): string {
  if (!value || Number.isNaN(Number(value))) {
    throw new Error(`Invalid decimal value: ${value}`);
  }

  return value.trim();
}

export function decimalToBigInt(value: string): bigint {
  const normalized = normalizeInput(value);
  const negative = normalized.startsWith('-');
  const unsigned = negative ? normalized.slice(1) : normalized;
  const [wholeRaw, fractionRaw = ''] = unsigned.split('.');
  const whole = wholeRaw === '' ? '0' : wholeRaw;
  const fraction = `${fractionRaw}000000000000000000`.slice(0, 18);
  const result = BigInt(whole) * MULTIPLIER + BigInt(fraction);
  return negative ? -result : result;
}

export function bigIntToDecimal(value: bigint): string {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / MULTIPLIER;
  const fraction = (absolute % MULTIPLIER).toString().padStart(18, '0').replace(/0+$/, '');
  const formatted = fraction.length > 0 ? `${whole.toString()}.${fraction}` : whole.toString();
  return negative ? `-${formatted}` : formatted;
}

export function addDecimal(a: string, b: string): string {
  return bigIntToDecimal(decimalToBigInt(a) + decimalToBigInt(b));
}

export function subtractDecimal(a: string, b: string): string {
  return bigIntToDecimal(decimalToBigInt(a) - decimalToBigInt(b));
}

export function compareDecimal(a: string, b: string): number {
  const left = decimalToBigInt(a);
  const right = decimalToBigInt(b);
  if (left === right) {
    return 0;
  }

  return left > right ? 1 : -1;
}

export function isPositiveDecimal(value: string): boolean {
  return compareDecimal(value, '0') === 1;
}

export function minDecimal(a: string, b: string): string {
  return compareDecimal(a, b) <= 0 ? a : b;
}
