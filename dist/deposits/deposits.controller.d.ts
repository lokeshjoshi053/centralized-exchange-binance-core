import { DepositsService } from './deposits.service';
export declare class DepositsController {
    private readonly depositsService;
    constructor(depositsService: DepositsService);
    createDepositAddress(userId: number, asset: string): Promise<import("../entities/deposit-address.entity").DepositAddress>;
    sync(): Promise<{
        scanned: number;
        credited: number;
    }>;
}
