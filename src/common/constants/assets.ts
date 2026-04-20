export const SUPPORTED_ASSETS = ['BTC', 'ETH', 'SOL', 'XRP', 'PEPE', 'SHIB', 'DOGE'] as const;

export type SupportedAsset = (typeof SUPPORTED_ASSETS)[number];

export const BRIDGE_QUOTE_ASSET = 'USDT';

export function isSupportedAsset(asset: string): asset is SupportedAsset {
  return SUPPORTED_ASSETS.includes(asset as SupportedAsset);
}

export const DEFAULT_BINANCE_NETWORK: Record<SupportedAsset, string> = {
  BTC: 'BTC',
  ETH: 'ETH',
  SOL: 'SOL',
  XRP: 'XRP',
  PEPE: 'ETH',
  SHIB: 'ETH',
  DOGE: 'DOGE',
};
