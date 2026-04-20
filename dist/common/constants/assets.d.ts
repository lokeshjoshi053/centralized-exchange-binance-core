export declare const SUPPORTED_ASSETS: readonly ["BTC", "ETH", "SOL", "XRP", "PEPE", "SHIB", "DOGE"];
export type SupportedAsset = (typeof SUPPORTED_ASSETS)[number];
export declare const BRIDGE_QUOTE_ASSET = "USDT";
export declare function isSupportedAsset(asset: string): asset is SupportedAsset;
export declare const DEFAULT_BINANCE_NETWORK: Record<SupportedAsset, string>;
