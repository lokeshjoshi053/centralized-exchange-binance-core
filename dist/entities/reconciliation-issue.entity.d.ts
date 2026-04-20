export declare class ReconciliationIssue {
    id: string;
    issueType: string;
    entityType: string;
    entityId: string;
    severity: string;
    status: string;
    details?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
}
