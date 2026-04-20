import { BadRequestException } from '@nestjs/common';
import { DEFAULT_BINANCE_NETWORK, SupportedAsset } from '../constants/assets';

const ADDRESS_PATTERNS: Record<SupportedAsset, RegExp> = {
  BTC: /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
  ETH: /^0x[a-fA-F0-9]{40}$/,
  SOL: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
  XRP: /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/,
  PEPE: /^0x[a-fA-F0-9]{40}$/,
  SHIB: /^0x[a-fA-F0-9]{40}$/,
  DOGE: /^D{1}[5-9A-HJ-NP-U]{1}[1-9A-HJ-NP-Za-km-z]{32}$/,
};

export function assertValidWithdrawalAddress(asset: SupportedAsset, address: string, tag?: string): void {
  if (!ADDRESS_PATTERNS[asset].test(address)) {
    throw new BadRequestException(`Invalid ${asset} withdrawal address`);
  }

  if (asset === 'XRP' && (!tag || !/^\d{1,20}$/.test(tag))) {
    throw new BadRequestException('XRP withdrawal requires a numeric destination tag');
  }
}

export function resolveWithdrawalNetwork(asset: SupportedAsset): string {
  return DEFAULT_BINANCE_NETWORK[asset];
}
