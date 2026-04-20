"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_BINANCE_NETWORK = exports.BRIDGE_QUOTE_ASSET = exports.SUPPORTED_ASSETS = void 0;
exports.isSupportedAsset = isSupportedAsset;
exports.SUPPORTED_ASSETS = ['BTC', 'ETH', 'SOL', 'XRP', 'PEPE', 'SHIB', 'DOGE'];
exports.BRIDGE_QUOTE_ASSET = 'USDT';
function isSupportedAsset(asset) {
    return exports.SUPPORTED_ASSETS.includes(asset);
}
exports.DEFAULT_BINANCE_NETWORK = {
    BTC: 'BTC',
    ETH: 'ETH',
    SOL: 'SOL',
    XRP: 'XRP',
    PEPE: 'ETH',
    SHIB: 'ETH',
    DOGE: 'DOGE',
};
//# sourceMappingURL=assets.js.map