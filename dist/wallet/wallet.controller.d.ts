import { WalletService } from './wallet.service';
export declare class WalletController {
    private readonly walletService;
    constructor(walletService: WalletService);
    getBalances(userId: number): Promise<import("../entities/balance.entity").Balance[]>;
}
