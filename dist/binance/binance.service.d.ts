import { SupportedAsset } from '../common/constants/assets';
import { BinanceLimiterService } from '../infra/binance-limiter.service';
import { MetricsService } from '../infra/metrics.service';
type BinanceOrderSide = 'BUY' | 'SELL';
type BinanceOrderStatus = 'NEW' | 'PARTIALLY_FILLED' | 'FILLED' | 'CANCELED' | 'PENDING_CANCEL' | 'REJECTED' | 'EXPIRED';
export type NormalizedOrderResult = {
    symbol: string;
    side: BinanceOrderSide;
    status: BinanceOrderStatus;
    orderId: string;
    clientOrderId: string;
    spentAsset: string;
    spentAmount: string;
    receivedAsset: string;
    receivedAmount: string;
    executedBaseQuantity: string;
    executedQuoteQuantity: string;
    raw: Record<string, unknown>;
};
export type TradeRoutePlan = {
    type: 'DIRECT_BUY' | 'DIRECT_SELL';
    primarySymbol: string;
} | {
    type: 'BRIDGE_USDT';
    primarySymbol: string;
    secondarySymbol: string;
};
type WithdrawHistoryItem = Record<string, unknown>;
export declare class BinanceService {
    private readonly binanceLimiterService;
    private readonly metricsService;
    private readonly logger;
    private readonly apiKey;
    private readonly apiSecret;
    private readonly baseUrl;
    private readonly sapiUrl;
    private readonly requestTimeoutMs;
    private readonly maxRetries;
    private readonly retryDelayMs;
    private readonly exchangeInfoTtlMs;
    private readonly mockMode;
    private exchangeInfoCache?;
    constructor(binanceLimiterService: BinanceLimiterService, metricsService: MetricsService);
    getDepositAddress(asset: SupportedAsset): Promise<{
        address: string;
        tag?: string;
        network: string;
    }>;
    getDepositHistory(asset?: SupportedAsset): Promise<Record<string, unknown>[]>;
    withdraw(asset: SupportedAsset, address: string, amount: string, clientRequestId: string, tag?: string): Promise<{
        id: string;
        raw: Record<string, unknown>;
    }>;
    getWithdrawalByClientRequestId(clientRequestId: string): Promise<WithdrawHistoryItem | null>;
    getSpotBalances(): Promise<Record<string, string>>;
    getOpenOrders(): Promise<Record<string, unknown>[]>;
    buildTradeRoute(fromAsset: SupportedAsset, toAsset: SupportedAsset): Promise<TradeRoutePlan>;
    symbolExists(symbol: string): Promise<boolean>;
    placeMarketOrder(params: {
        symbol: string;
        side: BinanceOrderSide;
        quantity?: string;
        quoteOrderQty?: string;
        clientOrderId: string;
    }): Promise<NormalizedOrderResult>;
    getOrderByClientOrderId(symbol: string, clientOrderId: string): Promise<NormalizedOrderResult | null>;
    private getExchangeSymbol;
    private requireExchangeSymbol;
    private getExchangeInfoCache;
    private normalizeOrderPayload;
    private normalizeOrder;
    private splitSymbol;
    private estimateNotional;
    private publicRequest;
    private signedRequest;
    private fetchJson;
    private resolveWeight;
    private floorToStep;
    private trimScale;
    private multiplyDecimal;
    private bigIntToTrimmedDecimal;
    private sleep;
}
export {};
