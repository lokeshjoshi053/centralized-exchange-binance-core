import { Balance } from './balance.entity';
import { DepositAddress } from './deposit-address.entity';
import { Deposit } from './deposit.entity';
import { TradeRequest } from './trade-request.entity';
import { Transaction } from './transaction.entity';
import { WithdrawalRequest } from './withdrawal-request.entity';
export declare class User {
    id: number;
    email: string;
    passwordHash?: string;
    otpSecret?: string;
    withdrawalLimit: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    balances: Balance[];
    transactions: Transaction[];
    depositAddresses: DepositAddress[];
    deposits: Deposit[];
    withdrawals: WithdrawalRequest[];
    tradeRequests: TradeRequest[];
}
