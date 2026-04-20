"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var BinanceService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.BinanceService = void 0;
const common_1 = require("@nestjs/common");
const crypto_1 = require("crypto");
const assets_1 = require("../common/constants/assets");
const decimal_util_1 = require("../common/utils/decimal.util");
const binance_limiter_service_1 = require("../infra/binance-limiter.service");
const metrics_service_1 = require("../infra/metrics.service");
let BinanceService = BinanceService_1 = class BinanceService {
    constructor(binanceLimiterService, metricsService) {
        this.binanceLimiterService = binanceLimiterService;
        this.metricsService = metricsService;
        this.logger = new common_1.Logger(BinanceService_1.name);
        this.apiKey = process.env.BINANCE_API_KEY ?? '';
        this.apiSecret = process.env.BINANCE_API_SECRET ?? '';
        this.baseUrl = process.env.BINANCE_BASE_URL ?? 'https://api.binance.com';
        this.sapiUrl = process.env.BINANCE_SAPI_URL ?? 'https://api.binance.com';
        this.requestTimeoutMs = Number.parseInt(process.env.BINANCE_REQUEST_TIMEOUT_MS ?? '10000', 10);
        this.maxRetries = Number.parseInt(process.env.BINANCE_MAX_RETRIES ?? '3', 10);
        this.retryDelayMs = Number.parseInt(process.env.BINANCE_RETRY_DELAY_MS ?? '500', 10);
        this.exchangeInfoTtlMs = Number.parseInt(process.env.BINANCE_EXCHANGE_INFO_TTL_MS ?? '300000', 10);
        this.mockMode = (process.env.BINANCE_MOCK_MODE ?? '').toLowerCase() === 'true' || !this.apiKey || !this.apiSecret;
    }
    async getDepositAddress(asset) {
        if (this.mockMode) {
            return {
                address: `mock_${asset.toLowerCase()}_${Date.now()}`,
                tag: asset === 'XRP' ? `${Date.now()}` : undefined,
                network: assets_1.DEFAULT_BINANCE_NETWORK[asset],
            };
        }
        const network = assets_1.DEFAULT_BINANCE_NETWORK[asset];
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
    async getDepositHistory(asset) {
        if (this.mockMode) {
            return [];
        }
        const response = await this.signedRequest('/sapi/v1/capital/deposit/hisrec', 'GET', asset ? { coin: asset } : {});
        return Array.isArray(response) ? response : [];
    }
    async withdraw(asset, address, amount, clientRequestId, tag) {
        if (this.mockMode) {
            return {
                id: clientRequestId,
                raw: { asset, address, amount, clientRequestId, tag },
            };
        }
        const payload = {
            coin: asset,
            address,
            amount,
            network: assets_1.DEFAULT_BINANCE_NETWORK[asset],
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
    async getWithdrawalByClientRequestId(clientRequestId) {
        if (this.mockMode) {
            return null;
        }
        const response = await this.signedRequest('/sapi/v1/capital/withdraw/history', 'GET', {
            withdrawOrderId: clientRequestId,
        });
        if (!Array.isArray(response) || response.length === 0) {
            return null;
        }
        return response[0];
    }
    async getSpotBalances() {
        if (this.mockMode) {
            return {};
        }
        const response = await this.signedRequest('/api/v3/account', 'GET', {});
        const balances = Array.isArray(response.balances) ? response.balances : [];
        return balances.reduce((accumulator, current) => {
            const free = current.free ?? '0';
            const locked = current.locked ?? '0';
            accumulator[current.asset] = (0, decimal_util_1.addDecimal)(free, locked);
            return accumulator;
        }, {});
    }
    async getOpenOrders() {
        if (this.mockMode) {
            return [];
        }
        const response = await this.signedRequest('/api/v3/openOrders', 'GET', {});
        return Array.isArray(response) ? response : [];
    }
    async buildTradeRoute(fromAsset, toAsset) {
        const directBuy = `${toAsset}${fromAsset}`;
        if (await this.symbolExists(directBuy)) {
            return { type: 'DIRECT_BUY', primarySymbol: directBuy };
        }
        const directSell = `${fromAsset}${toAsset}`;
        if (await this.symbolExists(directSell)) {
            return { type: 'DIRECT_SELL', primarySymbol: directSell };
        }
        const sellBridge = `${fromAsset}${assets_1.BRIDGE_QUOTE_ASSET}`;
        const buyBridge = `${toAsset}${assets_1.BRIDGE_QUOTE_ASSET}`;
        if ((await this.symbolExists(sellBridge)) && (await this.symbolExists(buyBridge))) {
            return {
                type: 'BRIDGE_USDT',
                primarySymbol: sellBridge,
                secondarySymbol: buyBridge,
            };
        }
        throw new Error(`No supported Binance route for ${fromAsset} -> ${toAsset}`);
    }
    async symbolExists(symbol) {
        if (this.mockMode) {
            return true;
        }
        const exchangeSymbol = await this.getExchangeSymbol(symbol);
        return Boolean(exchangeSymbol && exchangeSymbol.status === 'TRADING');
    }
    async placeMarketOrder(params) {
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
    async getOrderByClientOrderId(symbol, clientOrderId) {
        if (this.mockMode) {
            return null;
        }
        try {
            const response = await this.signedRequest('/api/v3/order', 'GET', {
                symbol,
                origClientOrderId: clientOrderId,
            });
            return this.normalizeOrder(response);
        }
        catch (error) {
            if (error instanceof Error && error.message.includes('Binance API error')) {
                return null;
            }
            throw error;
        }
    }
    async getExchangeSymbol(symbol) {
        const cache = await this.getExchangeInfoCache();
        return cache.symbols.get(symbol);
    }
    async requireExchangeSymbol(symbol) {
        const exchangeSymbol = await this.getExchangeSymbol(symbol);
        if (!exchangeSymbol || exchangeSymbol.status !== 'TRADING') {
            throw new Error(`Binance symbol ${symbol} is not tradable`);
        }
        return exchangeSymbol;
    }
    async getExchangeInfoCache() {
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
        const symbolsArray = Array.isArray(response.symbols) ? response.symbols : [];
        const symbols = new Map(symbolsArray.map((symbol) => [symbol.symbol, symbol]));
        this.exchangeInfoCache = {
            expiresAt: Date.now() + this.exchangeInfoTtlMs,
            symbols,
        };
        return this.exchangeInfoCache;
    }
    async normalizeOrderPayload(exchangeSymbol, params) {
        if ((params.quantity && params.quoteOrderQty) || (!params.quantity && !params.quoteOrderQty)) {
            throw new Error('Exactly one of quantity or quoteOrderQty must be provided');
        }
        const lotSize = exchangeSymbol.filters.find((filter) => filter.filterType === 'LOT_SIZE');
        const minNotional = exchangeSymbol.filters.find((filter) => filter.filterType === 'MIN_NOTIONAL');
        const marketLotSize = exchangeSymbol.filters.find((filter) => filter.filterType === 'MARKET_LOT_SIZE');
        const stepSize = marketLotSize?.stepSize ?? lotSize?.stepSize ?? '0.00000001';
        if (params.quantity) {
            const quantity = this.floorToStep(params.quantity, stepSize);
            if ((0, decimal_util_1.compareDecimal)(quantity, lotSize?.minQty ?? '0') < 0) {
                throw new Error(`Quantity ${quantity} is below Binance minimum`);
            }
            const estimatedNotional = await this.estimateNotional(exchangeSymbol.symbol, quantity);
            if (minNotional?.minNotional && (0, decimal_util_1.compareDecimal)(estimatedNotional, minNotional.minNotional) < 0) {
                throw new Error(`Estimated notional ${estimatedNotional} is below Binance minimum`);
            }
            return { quantity };
        }
        const quoteOrderQty = this.trimScale(params.quoteOrderQty ?? '0', exchangeSymbol.quotePrecision);
        if (minNotional?.minNotional && (0, decimal_util_1.compareDecimal)(quoteOrderQty, minNotional.minNotional) < 0) {
            throw new Error(`Quote amount ${quoteOrderQty} is below Binance minimum notional`);
        }
        return { quoteOrderQty };
    }
    normalizeOrder(order) {
        const symbol = String(order.symbol);
        const side = String(order.side);
        const status = String(order.status ?? 'FILLED');
        const [baseAsset, quoteAsset] = this.splitSymbol(symbol);
        const fills = Array.isArray(order.fills) ? order.fills : [];
        const commissionInBase = fills
            .filter((fill) => fill.commissionAsset === baseAsset)
            .reduce((sum, fill) => (0, decimal_util_1.addDecimal)(sum, fill.commission), '0');
        const commissionInQuote = fills
            .filter((fill) => fill.commissionAsset === quoteAsset)
            .reduce((sum, fill) => (0, decimal_util_1.addDecimal)(sum, fill.commission), '0');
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
                spentAmount: (0, decimal_util_1.addDecimal)(cumulativeQuoteQty, commissionInQuote),
                receivedAsset: baseAsset,
                receivedAmount: (0, decimal_util_1.compareDecimal)(executedQty, commissionInBase) >= 0
                    ? (0, decimal_util_1.addDecimal)(executedQty, `-${commissionInBase}`)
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
            spentAmount: (0, decimal_util_1.addDecimal)(executedQty, commissionInBase),
            receivedAsset: quoteAsset,
            receivedAmount: (0, decimal_util_1.compareDecimal)(cumulativeQuoteQty, commissionInQuote) >= 0
                ? (0, decimal_util_1.addDecimal)(cumulativeQuoteQty, `-${commissionInQuote}`)
                : '0',
            executedBaseQuantity: executedQty,
            executedQuoteQuantity: cumulativeQuoteQty,
            raw: order,
        };
    }
    splitSymbol(symbol) {
        const assets = [assets_1.BRIDGE_QUOTE_ASSET, 'BTC', 'ETH', 'SOL', 'XRP', 'PEPE', 'SHIB', 'DOGE'];
        for (const quote of assets) {
            if (symbol.endsWith(quote) && symbol.length > quote.length) {
                return [symbol.slice(0, -quote.length), quote];
            }
        }
        throw new Error(`Unable to split Binance symbol ${symbol}`);
    }
    async estimateNotional(symbol, quantity) {
        if (this.mockMode) {
            return quantity;
        }
        const response = await this.publicRequest('/api/v3/ticker/price', { symbol });
        const price = String(response.price ?? '0');
        return this.multiplyDecimal(quantity, price);
    }
    async publicRequest(path, params) {
        const query = new URLSearchParams(params).toString();
        return this.fetchJson(`${this.baseUrl}${path}${query ? `?${query}` : ''}`, {
            method: 'GET',
        }, this.resolveWeight(path));
    }
    async signedRequest(path, method, params) {
        const timestamp = Date.now().toString();
        const payload = new URLSearchParams({
            ...params,
            timestamp,
            recvWindow: process.env.BINANCE_RECV_WINDOW ?? '5000',
        });
        const signature = (0, crypto_1.createHmac)('sha256', this.apiSecret).update(payload.toString()).digest('hex');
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
    async fetchJson(url, init, weight) {
        let attempt = 0;
        let lastError;
        while (attempt <= this.maxRetries) {
            await this.binanceLimiterService.consume(weight);
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
            const startedAt = Date.now();
            try {
                const response = await fetch(url, { ...init, signal: controller.signal });
                clearTimeout(timeout);
                const payload = (await response.json());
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
            }
            catch (error) {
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
    resolveWeight(path) {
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
    floorToStep(value, stepSize) {
        const step = (0, decimal_util_1.decimalToBigInt)(stepSize);
        const amount = (0, decimal_util_1.decimalToBigInt)(value);
        if (step <= 0n) {
            return value;
        }
        return this.bigIntToTrimmedDecimal((amount / step) * step);
    }
    trimScale(value, precision) {
        const [whole, fraction = ''] = value.split('.');
        const trimmedFraction = fraction.slice(0, precision).replace(/0+$/, '');
        return trimmedFraction.length > 0 ? `${whole}.${trimmedFraction}` : whole;
    }
    multiplyDecimal(a, b) {
        const scale = 10n ** 18n;
        const product = ((0, decimal_util_1.decimalToBigInt)(a) * (0, decimal_util_1.decimalToBigInt)(b)) / scale;
        return this.bigIntToTrimmedDecimal(product);
    }
    bigIntToTrimmedDecimal(value) {
        const scale = 10n ** 18n;
        const whole = value / scale;
        const fraction = (value % scale).toString().padStart(18, '0').replace(/0+$/, '');
        return fraction.length > 0 ? `${whole.toString()}.${fraction}` : whole.toString();
    }
    async sleep(ms) {
        await new Promise((resolve) => setTimeout(resolve, ms));
    }
};
exports.BinanceService = BinanceService;
exports.BinanceService = BinanceService = BinanceService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [binance_limiter_service_1.BinanceLimiterService,
        metrics_service_1.MetricsService])
], BinanceService);
//# sourceMappingURL=binance.service.js.map