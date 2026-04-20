"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReconciliationRun = exports.ReconciliationRunStatus = void 0;
const typeorm_1 = require("typeorm");
var ReconciliationRunStatus;
(function (ReconciliationRunStatus) {
    ReconciliationRunStatus["RUNNING"] = "running";
    ReconciliationRunStatus["SUCCESS"] = "success";
    ReconciliationRunStatus["FAILED"] = "failed";
})(ReconciliationRunStatus || (exports.ReconciliationRunStatus = ReconciliationRunStatus = {}));
let ReconciliationRun = class ReconciliationRun {
};
exports.ReconciliationRun = ReconciliationRun;
__decorate([
    (0, typeorm_1.PrimaryGeneratedColumn)('uuid'),
    __metadata("design:type", String)
], ReconciliationRun.prototype, "id", void 0);
__decorate([
    (0, typeorm_1.Column)(),
    __metadata("design:type", String)
], ReconciliationRun.prototype, "type", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'enum', enum: ReconciliationRunStatus }),
    __metadata("design:type", String)
], ReconciliationRun.prototype, "status", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'started_at', type: 'timestamp' }),
    __metadata("design:type", Date)
], ReconciliationRun.prototype, "startedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ name: 'finished_at', type: 'timestamp', nullable: true }),
    __metadata("design:type", Date)
], ReconciliationRun.prototype, "finishedAt", void 0);
__decorate([
    (0, typeorm_1.Column)({ type: 'jsonb', nullable: true }),
    __metadata("design:type", Object)
], ReconciliationRun.prototype, "metadata", void 0);
__decorate([
    (0, typeorm_1.CreateDateColumn)({ name: 'created_at' }),
    __metadata("design:type", Date)
], ReconciliationRun.prototype, "createdAt", void 0);
__decorate([
    (0, typeorm_1.UpdateDateColumn)({ name: 'updated_at' }),
    __metadata("design:type", Date)
], ReconciliationRun.prototype, "updatedAt", void 0);
exports.ReconciliationRun = ReconciliationRun = __decorate([
    (0, typeorm_1.Entity)('reconciliation_runs')
], ReconciliationRun);
//# sourceMappingURL=reconciliation-run.entity.js.map