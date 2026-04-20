import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import { WithdrawalsService } from './withdrawals.service';
export declare const WITHDRAWALS_QUEUE = "WITHDRAWALS_QUEUE";
export declare class WithdrawalsProcessor implements OnModuleInit, OnModuleDestroy {
    private readonly withdrawalsService;
    private readonly logger;
    private worker?;
    constructor(withdrawalsService: WithdrawalsService);
    onModuleInit(): void;
    enqueue(queue: Queue, withdrawalId: string): Promise<void>;
    onModuleDestroy(): Promise<void>;
}
