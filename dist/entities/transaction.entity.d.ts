import { User } from './user.entity';
export declare enum LedgerDirection {
    DEBIT = "debit",
    CREDIT = "credit"
}
export declare enum TransactionOwnerType {
    USER = "user",
    SYSTEM = "system"
}
export declare enum TransactionBucket {
    AVAILABLE = "available",
    LOCKED = "locked",
    OFF_LEDGER = "off_ledger"
}
export declare enum TransactionType {
    DEPOSIT_CREDIT = "deposit_credit",
    DEPOSIT_PENDING = "deposit_pending",
    TRADE_RESERVE = "trade_reserve",
    TRADE_RELEASE = "trade_release",
    TRADE_SETTLED = "trade_settled",
    WITHDRAWAL_HOLD = "withdrawal_hold",
    WITHDRAWAL_RELEASE = "withdrawal_release",
    WITHDRAWAL_SETTLED = "withdrawal_settled",
    RECONCILIATION_ADJUSTMENT = "reconciliation_adjustment"
}
export declare class Transaction {
    id: string;
    entryGroupId: string;
    operationId: string;
    userId?: number;
    user?: User;
    ownerType: TransactionOwnerType;
    asset: string;
    direction: LedgerDirection;
    bucket: TransactionBucket;
    type: TransactionType;
    amount: string;
    referenceId?: string;
    externalReference?: string;
    metadata?: Record<string, unknown>;
    createdAt: Date;
}
