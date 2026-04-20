export declare enum ReconciliationRunStatus {
    RUNNING = "running",
    SUCCESS = "success",
    FAILED = "failed"
}
export declare class ReconciliationRun {
    id: string;
    type: string;
    status: ReconciliationRunStatus;
    startedAt: Date;
    finishedAt?: Date;
    metadata?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
}
