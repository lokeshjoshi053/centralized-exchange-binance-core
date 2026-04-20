import { CreateWithdrawalDto } from './dto/create-withdrawal.dto';
import { WithdrawalsService } from './withdrawals.service';
export declare class WithdrawalsController {
    private readonly withdrawalsService;
    constructor(withdrawalsService: WithdrawalsService);
    create(userId: number, dto: CreateWithdrawalDto): Promise<import("../entities/withdrawal-request.entity").WithdrawalRequest>;
    list(userId: number): Promise<import("../entities/withdrawal-request.entity").WithdrawalRequest[]>;
}
