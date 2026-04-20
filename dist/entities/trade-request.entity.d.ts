import { User } from './user.entity';
export declare enum TradeRequestStatus {
    RESERVED = "reserved",
    EXECUTING = "executing",
    FILLED = "filled",
    PARTIALLY_FILLED = "partially_filled",
    FAILED = "failed",
    RECONCILING = "reconciling"
}
export declare enum TradeRouteType {
    DIRECT = "direct",
    BRIDGE_USDT = "bridge_usdt"
}
export declare class TradeRequest {
    id: string;
    userId: number;
    user: User;
    clientRequestId: string;
    fromAsset: string;
    toAsset: string;
    requestedAmount: string;
    reservedAmount: string;
    executedSpentAmount: string;
    executedReceivedAmount: string;
    route: TradeRouteType;
    status: TradeRequestStatus;
    primarySymbol: string;
    secondarySymbol?: string;
    primaryClientOrderId: string;
    secondaryClientOrderId?: string;
    primaryOrderId?: string;
    secondaryOrderId?: string;
    reserveEntryGroupId?: string;
    releaseEntryGroupId?: string;
    settlementEntryGroupId?: string;
    failureReason?: string;
    metadata?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
}
