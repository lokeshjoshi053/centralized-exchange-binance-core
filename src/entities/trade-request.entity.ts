import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum TradeRequestStatus {
  RESERVED = 'reserved',
  EXECUTING = 'executing',
  FILLED = 'filled',
  PARTIALLY_FILLED = 'partially_filled',
  FAILED = 'failed',
  RECONCILING = 'reconciling',
}

export enum TradeRouteType {
  DIRECT = 'direct',
  BRIDGE_USDT = 'bridge_usdt',
}

@Entity('trade_requests')
@Index(['userId', 'clientRequestId'], { unique: true })
export class TradeRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, (user) => user.tradeRequests, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'client_request_id' })
  clientRequestId: string;

  @Column({ name: 'from_asset' })
  fromAsset: string;

  @Column({ name: 'to_asset' })
  toAsset: string;

  @Column('decimal', { name: 'requested_amount', precision: 36, scale: 18 })
  requestedAmount: string;

  @Column('decimal', { name: 'reserved_amount', precision: 36, scale: 18 })
  reservedAmount: string;

  @Column('decimal', { name: 'executed_spent_amount', precision: 36, scale: 18, default: '0' })
  executedSpentAmount: string;

  @Column('decimal', { name: 'executed_received_amount', precision: 36, scale: 18, default: '0' })
  executedReceivedAmount: string;

  @Column({ type: 'enum', enum: TradeRouteType })
  route: TradeRouteType;

  @Column({ type: 'enum', enum: TradeRequestStatus, default: TradeRequestStatus.RESERVED })
  status: TradeRequestStatus;

  @Column({ name: 'primary_symbol' })
  primarySymbol: string;

  @Column({ nullable: true, name: 'secondary_symbol' })
  secondarySymbol?: string;

  @Column({ name: 'primary_client_order_id', unique: true })
  primaryClientOrderId: string;

  @Column({ nullable: true, name: 'secondary_client_order_id', unique: true })
  secondaryClientOrderId?: string;

  @Column({ nullable: true, name: 'primary_order_id' })
  primaryOrderId?: string;

  @Column({ nullable: true, name: 'secondary_order_id' })
  secondaryOrderId?: string;

  @Column({ nullable: true, name: 'reserve_entry_group_id' })
  reserveEntryGroupId?: string;

  @Column({ nullable: true, name: 'release_entry_group_id' })
  releaseEntryGroupId?: string;

  @Column({ nullable: true, name: 'settlement_entry_group_id' })
  settlementEntryGroupId?: string;

  @Column({ nullable: true, name: 'failure_reason' })
  failureReason?: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
