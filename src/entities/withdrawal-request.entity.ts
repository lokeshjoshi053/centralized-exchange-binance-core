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

export enum WithdrawalStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SUCCESS = 'success',
  FAILED = 'failed',
}

@Entity('withdrawal_requests')
export class WithdrawalRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, (user) => user.withdrawals, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column()
  asset: string;

  @Column('decimal', { precision: 36, scale: 18 })
  amount: string;

  @Column()
  address: string;

  @Column({ nullable: true })
  tag?: string;

  @Column({ type: 'enum', enum: WithdrawalStatus, default: WithdrawalStatus.PENDING })
  status: WithdrawalStatus;

  @Column({ nullable: true, name: 'failure_reason' })
  failureReason?: string;

  @Column({ nullable: true, name: 'provider_reference' })
  providerReference?: string;

  @Index({ unique: true })
  @Column({ name: 'client_request_id', unique: true })
  clientRequestId: string;

  @Column({ nullable: true, name: 'hold_entry_group_id' })
  holdEntryGroupId?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
