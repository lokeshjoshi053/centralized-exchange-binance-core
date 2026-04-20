"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertValidWithdrawalAddress = assertValidWithdrawalAddress;
exports.resolveWithdrawalNetwork = resolveWithdrawalNetwork;
const common_1 = require("@nestjs/common");
const assets_1 = require("../constants/assets");
const ADDRESS_PATTERNS = {
    BTC: /^(bc1[ac-hj-np-z02-9]{11,71}|[13][a-km-zA-HJ-NP-Z1-9]{25,34})$/,
    ETH: /^0x[a-fA-F0-9]{40}$/,
    SOL: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/,
    XRP: /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/,
    PEPE: /^0x[a-fA-F0-9]{40}$/,
    SHIB: /^0x[a-fA-F0-9]{40}$/,
    DOGE: /^D{1}[5-9A-HJ-NP-U]{1}[1-9A-HJ-NP-Za-km-z]{32}$/,
};
function assertValidWithdrawalAddress(asset, address, tag) {
    if (!ADDRESS_PATTERNS[asset].test(address)) {
        throw new common_1.BadRequestException(`Invalid ${asset} withdrawal address`);
    }
    if (asset === 'XRP' && (!tag || !/^\d{1,20}$/.test(tag))) {
        throw new common_1.BadRequestException('XRP withdrawal requires a numeric destination tag');
    }
}
function resolveWithdrawalNetwork(asset) {
    return assets_1.DEFAULT_BINANCE_NETWORK[asset];
}
//# sourceMappingURL=address.util.js.map