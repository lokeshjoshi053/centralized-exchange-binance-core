import { SupportedAsset } from '../constants/assets';
export declare function assertValidWithdrawalAddress(asset: SupportedAsset, address: string, tag?: string): void;
export declare function resolveWithdrawalNetwork(asset: SupportedAsset): string;
