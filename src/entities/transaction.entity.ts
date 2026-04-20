import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum LedgerDirection {
  DEBIT = 'debit',
  CREDIT = 'credit',
}

export enum TransactionOwnerType {
  USER = 'user',
  SYSTEM = 'system',
}

export enum TransactionBucket {
  AVAILABLE = 'available',
  LOCKED = 'locked',
  OFF_LEDGER = 'off_ledger',
}

export enum TransactionType {
  DEPOSIT_CREDIT = 'deposit_credit',
  DEPOSIT_PENDING = 'deposit_pending',
  TRADE_RESERVE = 'trade_reserve',
  TRADE_RELEASE = 'trade_release',
  TRADE_SETTLED = 'trade_settled',
  WITHDRAWAL_HOLD = 'withdrawal_hold',
  WITHDRAWAL_RELEASE = 'withdrawal_release',
  WITHDRAWAL_SETTLED = 'withdrawal_settled',
  RECONCILIATION_ADJUSTMENT = 'reconciliation_adjustment',
}

@Entity('transactions')
@Index(['entryGroupId'])
@Index(['referenceId'])
@Index(['userId', 'createdAt'])
@Index(['externalReference'])
export class Transaction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'entry_group_id' })
  entryGroupId: string;

  @Index({ unique: true })
  @Column({ name: 'operation_id', unique: true })
  operationId: string;

  @Column({ nullable: true, name: 'user_id' })
  userId?: number;

  @ManyToOne(() => User, (user) => user.transactions, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'owner_type', type: 'enum', enum: TransactionOwnerType })
  ownerType: TransactionOwnerType;

  @Column()
  asset: string;

  @Column({ type: 'enum', enum: LedgerDirection })
  direction: LedgerDirection;

  @Column({ type: 'enum', enum: TransactionBucket })
  bucket: TransactionBucket;

  @Column({ type: 'enum', enum: TransactionType })
  type: TransactionType;

  @Column('decimal', { precision: 36, scale: 18 })
  amount: string;

  @Column({ nullable: true, name: 'reference_id' })
  referenceId?: string;

  @Column({ nullable: true, name: 'external_reference' })
  externalReference?: string;

  @Column({ type: 'jsonb', nullable: true })
  metadata?: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
