import { User } from './user.entity';
export declare enum WithdrawalStatus {
    PENDING = "pending",
    PROCESSING = "processing",
    SUCCESS = "success",
    FAILED = "failed"
}
export declare class WithdrawalRequest {
    id: string;
    userId: number;
    user: User;
    asset: string;
    amount: string;
    address: string;
    tag?: string;
    status: WithdrawalStatus;
    failureReason?: string;
    providerReference?: string;
    clientRequestId: string;
    holdEntryGroupId?: string;
    createdAt: Date;
    updatedAt: Date;
}
