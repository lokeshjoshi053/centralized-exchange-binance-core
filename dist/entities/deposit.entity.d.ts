import { User } from './user.entity';
export declare enum DepositStatus {
    PENDING = "pending",
    CREDITED = "credited",
    FAILED = "failed"
}
export declare class Deposit {
    id: string;
    userId: number;
    user: User;
    asset: string;
    network: string;
    address: string;
    tag?: string;
    amount: string;
    status: DepositStatus;
    externalId: string;
    confirmations: number;
    raw?: Record<string, unknown>;
    creditedEntryGroupId?: string;
    createdAt: Date;
    updatedAt: Date;
}
