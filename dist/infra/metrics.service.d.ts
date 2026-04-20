export declare class MetricsService {
    private readonly logger;
    record(metric: string, value: number, tags?: Record<string, string | number>): void;
}
