import { Injectable, Logger } from '@nestjs/common';
import { createHmac } from 'crypto';
import { BRIDGE_QUOTE_ASSET, DEFAULT_BINANCE_NETWORK, SupportedAsset } from '../common/constants/assets';
import { addDecimal, compareDecimal, decimalToBigInt } from '../common/utils/decimal.util';
import { BinanceLimiterService } from '../infra/binance-limiter.service';
import { MetricsService } from '../infra/metrics.service';

type BinanceOrderSide = 'BUY' | 'SELL';
type BinanceOrderStatus =
  | 'NEW'
  | 'PARTIALLY_FILLED'
  | 'FILLED'
  | 'CANCELED'
  | 'PENDING_CANCEL'
  | 'REJECTED'
  | 'EXPIRED';

type BinanceFilter = {
  filterType: string;
  minQty?: string;
  maxQty?: string;
  stepSize?: string;
  minNotional?: string;
  tickSize?: string;
};

type BinanceExchangeSymbol = {
  symbol: string;
  status: string;
  baseAsset: string;
  quoteAsset: string;
  baseAssetPrecision: number;
  quoteAssetPrecision: number;
  quotePrecision: number;
  filters: BinanceFilter[];
};

type BinanceFill = {
  price: string;
  qty: string;
  commission: string;
  commissionAsset: string;
};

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

export type TradeRoutePlan =
  | {
      type: 'DIRECT_BUY' | 'DIRECT_SELL';
      primarySymbol: string;
    }
  | {
      type: 'BRIDGE_USDT';
      primarySymbol: string;
      secondarySymbol: string;
    };

type WithdrawHistoryItem = Record<string, unknown>;

@Injectable()
export class BinanceService {
  private readonly logger = new Logger(BinanceService.name);
  private readonly apiKey = process.env.BINANCE_API_KEY ?? '';
  private readonly apiSecret = process.env.BINANCE_API_SECRET ?? '';
  private readonly baseUrl = process.env.BINANCE_BASE_URL ?? 'https://api.binance.com';
  private readonly sapiUrl = process.env.BINANCE_SAPI_URL ?? 'https://api.binance.com';
  private readonly requestTimeoutMs = Number.parseInt(process.env.BINANCE_REQUEST_TIMEOUT_MS ?? '10000', 10);
  private readonly maxRetries = Number.parseInt(process.env.BINANCE_MAX_RETRIES ?? '3', 10);
  private readonly retryDelayMs = Number.parseInt(process.env.BINANCE_RETRY_DELAY_MS ?? '500', 10);
  private readonly exchangeInfoTtlMs = Number.parseInt(
    process.env.BINANCE_EXCHANGE_INFO_TTL_MS ?? '300000',
    10,
  );
  private readonly mockMode =
    (process.env.BINANCE_MOCK_MODE ?? '').toLowerCase() === 'true' || !this.apiKey || !this.apiSecret;

  private exchangeInfoCache?: {
    expiresAt: number;
    symbols: Map<string, BinanceExchangeSymbol>;
  };

  constructor(
    private readonly binanceLimiterService: BinanceLimiterService,
    private readonly metricsService: MetricsService,
  ) {}

  async getDepositAddress(asset: SupportedAsset): Promise<{ address: string; tag?: string; network: string }> {
    if (this.mockMode) {
      return {
        address: `mock_${asset.toLowerCase()}_${Date.now()}`,
        tag: asset === 'XRP' ? `${Date.now()}` : undefined,
        network: DEFAULT_BINANCE_NETWORK[asset],
      };
    }

    const network = DEFAULT_BINANCE_NETWORK[asset];
    const response = await this.signedRequest('/sapi/v1/capital/deposit/address', 'GET', {
      coin: asset,
      network,
    });

    return {
      address: String(response.address ?? ''),
      tag: response.tag ? String(response.tag) : undefined,
      network: String(response.network ?? network),
    };
  }

  async getDepositHistory(asset?: SupportedAsset): Promise<Record<string, unknown>[]> {
    if (this.mockMode) {
      return [];
    }

    const response = await this.signedRequest(
      '/sapi/v1/capital/deposit/hisrec',
      'GET',
      asset ? { coin: asset } : {},
    );
    return Array.isArray(response) ? response : [];
  }

  async withdraw(
    asset: SupportedAsset,
    address: string,
    amount: string,
    clientRequestId: string,
    tag?: string,
  ): Promise<{ id: string; raw: Record<string, unknown> }> {
    if (this.mockMode) {
      return {
        id: clientRequestId,
        raw: { asset, address, amount, clientRequestId, tag },
      };
    }

    const payload: Record<string, string> = {
      coin: asset,
      address,
      amount,
      network: DEFAULT_BINANCE_NETWORK[asset],
      withdrawOrderId: clientRequestId,
    };

    if (tag) {
      payload.addressTag = tag;
    }

    const response = await this.signedRequest('/sapi/v1/capital/withdraw/apply', 'POST', payload);
    return {
      id: String(response.id ?? clientRequestId),
      raw: response,
    };
  }

  async getWithdrawalByClientRequestId(clientRequestId: string): Promise<WithdrawHistoryItem | null> {
    if (this.mockMode) {
      return null;
    }

    const response = await this.signedRequest('/sapi/v1/capital/withdraw/history', 'GET', {
      withdrawOrderId: clientRequestId,
    });

    if (!Array.isArray(response) || response.length === 0) {
      return null;
    }

    return response[0] as WithdrawHistoryItem;
  }

  async getSpotBalances(): Promise<Record<string, string>> {
    if (this.mockMode) {
      return {};
    }

    const response = await this.signedRequest('/api/v3/account', 'GET', {});
    const balances = Array.isArray(response.balances) ? response.balances : [];

    return balances.reduce(
      (accumulator: Record<string, string>, current: Record<string, string>) => {
        const free = current.free ?? '0';
        const locked = current.locked ?? '0';
        accumulator[current.asset] = addDecimal(free, locked);
        return accumulator;
      },
      {},
    );
  }

  async getOpenOrders(): Promise<Record<string, unknown>[]> {
    if (this.mockMode) {
      return [];
    }

    const response = await this.signedRequest('/api/v3/openOrders', 'GET', {});
    return Array.isArray(response) ? response : [];
  }

  async buildTradeRoute(fromAsset: SupportedAsset, toAsset: SupportedAsset): Promise<TradeRoutePlan> {
    const directBuy = `${toAsset}${fromAsset}`;
    if (await this.symbolExists(directBuy)) {
      return { type: 'DIRECT_BUY', primarySymbol: directBuy };
    }

    const directSell = `${fromAsset}${toAsset}`;
    if (await this.symbolExists(directSell)) {
      return { type: 'DIRECT_SELL', primarySymbol: directSell };
    }

    const sellBridge = `${fromAsset}${BRIDGE_QUOTE_ASSET}`;
    const buyBridge = `${toAsset}${BRIDGE_QUOTE_ASSET}`;
    if ((await this.symbolExists(sellBridge)) && (await this.symbolExists(buyBridge))) {
      return {
        type: 'BRIDGE_USDT',
        primarySymbol: sellBridge,
        secondarySymbol: buyBridge,
      };
    }

    throw new Error(`No supported Binance route for ${fromAsset} -> ${toAsset}`);
  }

  async symbolExists(symbol: string): Promise<boolean> {
    if (this.mockMode) {
      return true;
    }

    const exchangeSymbol = await this.getExchangeSymbol(symbol);
    return Boolean(exchangeSymbol && exchangeSymbol.status === 'TRADING');
  }

  async placeMarketOrder(params: {
    symbol: string;
    side: BinanceOrderSide;
    quantity?: string;
    quoteOrderQty?: string;
    clientOrderId: string;
  }): Promise<NormalizedOrderResult> {
    if (this.mockMode) {
      const [baseAsset, quoteAsset] = this.splitSymbol(params.symbol);
      const spentAmount = params.side === 'BUY' ? params.quoteOrderQty ?? '0' : params.quantity ?? '0';
      const receivedAmount = params.side === 'BUY' ? '0.95' : '0.95';
      return {
        symbol: params.symbol,
        side: params.side,
        status: 'FILLED',
        orderId: `mock-order-${Date.now()}`,
        clientOrderId: params.clientOrderId,
        spentAsset: params.side === 'BUY' ? quoteAsset : baseAsset,
        spentAmount,
        receivedAsset: params.side === 'BUY' ? baseAsset : quoteAsset,
        receivedAmount,
        executedBaseQuantity: params.quantity ?? receivedAmount,
        executedQuoteQuantity: params.quoteOrderQty ?? spentAmount,
        raw: params,
      };
    }

    const exchangeSymbol = await this.requireExchangeSymbol(params.symbol);
    const normalizedPayload = await this.normalizeOrderPayload(exchangeSymbol, params);
    const response = await this.signedRequest('/api/v3/order', 'POST', {
      symbol: params.symbol,
      side: params.side,
      type: 'MARKET',
      newOrderRespType: 'FULL',
      newClientOrderId: params.clientOrderId,
      ...normalizedPayload,
    });

    return this.normalizeOrder(response);
  }

  async getOrderByClientOrderId(symbol: string, clientOrderId: string): Promise<NormalizedOrderResult | null> {
    if (this.mockMode) {
      return null;
    }

    try {
      const response = await this.signedRequest('/api/v3/order', 'GET', {
        symbol,
        origClientOrderId: clientOrderId,
      });
      return this.normalizeOrder(response);
    } catch (error) {
      if (error instanceof Error && error.message.includes('Binance API error')) {
        return null;
      }
      throw error;
    }
  }

  private async getExchangeSymbol(symbol: string): Promise<BinanceExchangeSymbol | undefined> {
    const cache = await this.getExchangeInfoCache();
    return cache.symbols.get(symbol);
  }

  private async requireExchangeSymbol(symbol: string): Promise<BinanceExchangeSymbol> {
    const exchangeSymbol = await this.getExchangeSymbol(symbol);
    if (!exchangeSymbol || exchangeSymbol.status !== 'TRADING') {
      throw new Error(`Binance symbol ${symbol} is not tradable`);
    }

    return exchangeSymbol;
  }

  private async getExchangeInfoCache(): Promise<{ expiresAt: number; symbols: Map<string, BinanceExchangeSymbol> }> {
    if (this.mockMode) {
      return {
        expiresAt: Date.now() + this.exchangeInfoTtlMs,
        symbols: new Map(),
      };
    }

    if (this.exchangeInfoCache && this.exchangeInfoCache.expiresAt > Date.now()) {
      return this.exchangeInfoCache;
    }

    const response = await this.publicRequest('/api/v3/exchangeInfo', {});
    const symbolsArray = Array.isArray(response.symbols) ? (response.symbols as BinanceExchangeSymbol[]) : [];
    const symbols = new Map(symbolsArray.map((symbol) => [symbol.symbol, symbol]));

    this.exchangeInfoCache = {
      expiresAt: Date.now() + this.exchangeInfoTtlMs,
      symbols,
    };

    return this.exchangeInfoCache;
  }

  private async normalizeOrderPayload(
    exchangeSymbol: BinanceExchangeSymbol,
    params: {
      side: BinanceOrderSide;
      quantity?: string;
      quoteOrderQty?: string;
    },
  ): Promise<Record<string, string>> {
    if ((params.quantity && params.quoteOrderQty) || (!params.quantity && !params.quoteOrderQty)) {
      throw new Error('Exactly one of quantity or quoteOrderQty must be provided');
    }

    const lotSize = exchangeSymbol.filters.find((filter) => filter.filterType === 'LOT_SIZE');
    const minNotional = exchangeSymbol.filters.find((filter) => filter.filterType === 'MIN_NOTIONAL');
    const marketLotSize = exchangeSymbol.filters.find((filter) => filter.filterType === 'MARKET_LOT_SIZE');
    const stepSize = marketLotSize?.stepSize ?? lotSize?.stepSize ?? '0.00000001';

    if (params.quantity) {
      const quantity = this.floorToStep(params.quantity, stepSize);
      if (compareDecimal(quantity, lotSize?.minQty ?? '0') < 0) {
        throw new Error(`Quantity ${quantity} is below Binance minimum`);
      }

      const estimatedNotional = await this.estimateNotional(exchangeSymbol.symbol, quantity);
      if (minNotional?.minNotional && compareDecimal(estimatedNotional, minNotional.minNotional) < 0) {
        throw new Error(`Estimated notional ${estimatedNotional} is below Binance minimum`);
      }

      return { quantity };
    }

    const quoteOrderQty = this.trimScale(params.quoteOrderQty ?? '0', exchangeSymbol.quotePrecision);
    if (minNotional?.minNotional && compareDecimal(quoteOrderQty, minNotional.minNotional) < 0) {
      throw new Error(`Quote amount ${quoteOrderQty} is below Binance minimum notional`);
    }

    return { quoteOrderQty };
  }

  private normalizeOrder(order: Record<string, unknown>): NormalizedOrderResult {
    const symbol = String(order.symbol);
    const side = String(order.side) as BinanceOrderSide;
    const status = String(order.status ?? 'FILLED') as BinanceOrderStatus;
    const [baseAsset, quoteAsset] = this.splitSymbol(symbol);
    const fills = Array.isArray(order.fills) ? (order.fills as BinanceFill[]) : [];
    const commissionInBase = fills
      .filter((fill) => fill.commissionAsset === baseAsset)
      .reduce((sum, fill) => addDecimal(sum, fill.commission), '0');
    const commissionInQuote = fills
      .filter((fill) => fill.commissionAsset === quoteAsset)
      .reduce((sum, fill) => addDecimal(sum, fill.commission), '0');
    const executedQty = String(order.executedQty ?? '0');
    const cumulativeQuoteQty = String(order.cummulativeQuoteQty ?? '0');

    if (side === 'BUY') {
      return {
        symbol,
        side,
        status,
        orderId: String(order.orderId),
        clientOrderId: String(order.clientOrderId ?? order.origClientOrderId ?? ''),
        spentAsset: quoteAsset,
        spentAmount: addDecimal(cumulativeQuoteQty, commissionInQuote),
        receivedAsset: baseAsset,
        receivedAmount:
          compareDecimal(executedQty, commissionInBase) >= 0
            ? addDecimal(executedQty, `-${commissionInBase}`)
            : '0',
        executedBaseQuantity: executedQty,
        executedQuoteQuantity: cumulativeQuoteQty,
        raw: order,
      };
    }

    return {
      symbol,
      side,
      status,
      orderId: String(order.orderId),
      clientOrderId: String(order.clientOrderId ?? order.origClientOrderId ?? ''),
      spentAsset: baseAsset,
      spentAmount: addDecimal(executedQty, commissionInBase),
      receivedAsset: quoteAsset,
      receivedAmount:
        compareDecimal(cumulativeQuoteQty, commissionInQuote) >= 0
          ? addDecimal(cumulativeQuoteQty, `-${commissionInQuote}`)
          : '0',
      executedBaseQuantity: executedQty,
      executedQuoteQuantity: cumulativeQuoteQty,
      raw: order,
    };
  }

  private splitSymbol(symbol: string): [string, string] {
    const assets = [BRIDGE_QUOTE_ASSET, 'BTC', 'ETH', 'SOL', 'XRP', 'PEPE', 'SHIB', 'DOGE'];
    for (const quote of assets) {
      if (symbol.endsWith(quote) && symbol.length > quote.length) {
        return [symbol.slice(0, -quote.length), quote];
      }
    }

    throw new Error(`Unable to split Binance symbol ${symbol}`);
  }

  private async estimateNotional(symbol: string, quantity: string): Promise<string> {
    if (this.mockMode) {
      return quantity;
    }

    const response = await this.publicRequest('/api/v3/ticker/price', { symbol });
    const price = String(response.price ?? '0');
    return this.multiplyDecimal(quantity, price);
  }

  private async publicRequest(path: string, params: Record<string, string>): Promise<Record<string, unknown>> {
    const query = new URLSearchParams(params).toString();
    return this.fetchJson(`${this.baseUrl}${path}${query ? `?${query}` : ''}`, {
      method: 'GET',
    }, this.resolveWeight(path));
  }

  private async signedRequest(
    path: string,
    method: 'GET' | 'POST',
    params: Record<string, string>,
  ): Promise<Record<string, unknown>> {
    const timestamp = Date.now().toString();
    const payload = new URLSearchParams({
      ...params,
      timestamp,
      recvWindow: process.env.BINANCE_RECV_WINDOW ?? '5000',
    });
    const signature = createHmac('sha256', this.apiSecret).update(payload.toString()).digest('hex');
    payload.append('signature', signature);
    const baseUrl = path.startsWith('/sapi/') ? this.sapiUrl : this.baseUrl;
    const requestUrl = method === 'GET' ? `${baseUrl}${path}?${payload.toString()}` : `${baseUrl}${path}`;

    return this.fetchJson(requestUrl, {
      method,
      headers: {
        'X-MBX-APIKEY': this.apiKey,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: method === 'POST' ? payload.toString() : undefined,
    }, this.resolveWeight(path));
  }

  private async fetchJson(url: string, init: RequestInit, weight: number): Promise<Record<string, unknown>> {
    let attempt = 0;
    let lastError: Error | undefined;

    while (attempt <= this.maxRetries) {
      await this.binanceLimiterService.consume(weight);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
      const startedAt = Date.now();

      try {
        const response = await fetch(url, { ...init, signal: controller.signal });
        clearTimeout(timeout);
        const payload = (await response.json()) as Record<string, unknown>;
        this.metricsService.record('binance_request_latency_ms', Date.now() - startedAt, {
          method: init.method ?? 'GET',
        });

        if (response.ok) {
          await this.binanceLimiterService.recordSuccess();
          return payload;
        }

        const shouldRetry = response.status === 429 || response.status >= 500;
        lastError = new Error(`Binance API error: ${JSON.stringify(payload)}`);
        await this.binanceLimiterService.recordFailure();
        if (!shouldRetry || attempt === this.maxRetries) {
          throw lastError;
        }
      } catch (error) {
        clearTimeout(timeout);
        lastError = error instanceof Error ? error : new Error('Unknown Binance request error');
        await this.binanceLimiterService.recordFailure();
        if (attempt === this.maxRetries) {
          throw lastError;
        }
      }

      attempt += 1;
      await this.sleep(this.retryDelayMs * 2 ** (attempt - 1));
    }

    throw lastError ?? new Error('Binance request failed');
  }

  private resolveWeight(path: string): number {
    if (path.includes('/exchangeInfo')) {
      return 10;
    }
    if (path.includes('/ticker/price')) {
      return 1;
    }
    if (path.includes('/openOrders')) {
      return 3;
    }
    if (path.includes('/order')) {
      return 2;
    }
    return 1;
  }

  private floorToStep(value: string, stepSize: string): string {
    const step = decimalToBigInt(stepSize);
    const amount = decimalToBigInt(value);
    if (step <= 0n) {
      return value;
    }

    return this.bigIntToTrimmedDecimal((amount / step) * step);
  }

  private trimScale(value: string, precision: number): string {
    const [whole, fraction = ''] = value.split('.');
    const trimmedFraction = fraction.slice(0, precision).replace(/0+$/, '');
    return trimmedFraction.length > 0 ? `${whole}.${trimmedFraction}` : whole;
  }

  private multiplyDecimal(a: string, b: string): string {
    const scale = 10n ** 18n;
    const product = (decimalToBigInt(a) * decimalToBigInt(b)) / scale;
    return this.bigIntToTrimmedDecimal(product);
  }

  private bigIntToTrimmedDecimal(value: bigint): string {
    const scale = 10n ** 18n;
    const whole = value / scale;
    const fraction = (value % scale).toString().padStart(18, '0').replace(/0+$/, '');
    return fraction.length > 0 ? `${whole.toString()}.${fraction}` : whole.toString();
  }

  private async sleep(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
  }
}
