import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Queue } from 'bullmq';
import { TradingService } from './trading.service';
export declare const TRADES_QUEUE = "TRADES_QUEUE";
export declare class TradingProcessor implements OnModuleInit, OnModuleDestroy {
    private readonly tradingService;
    private readonly logger;
    private worker?;
    constructor(tradingService: TradingService);
    onModuleInit(): void;
    enqueue(queue: Queue, tradeRequestId: string): Promise<void>;
    onModuleDestroy(): Promise<void>;
}
