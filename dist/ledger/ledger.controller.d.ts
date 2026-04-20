import { LedgerService } from './ledger.service';
export declare class LedgerController {
    private readonly ledgerService;
    constructor(ledgerService: LedgerService);
    getTransactions(userId: number, asset?: string): Promise<import("../entities/transaction.entity").Transaction[]>;
}
