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

export enum DepositStatus {
  PENDING = 'pending',
  CREDITED = 'credited',
  FAILED = 'failed',
}

@Entity('deposits')
@Index(['externalId'], { unique: true })
export class Deposit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, (user) => user.deposits, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column()
  asset: string;

  @Column()
  network: string;

  @Column()
  address: string;

  @Column({ nullable: true })
  tag?: string;

  @Column('decimal', { precision: 36, scale: 18 })
  amount: string;

  @Column({ type: 'enum', enum: DepositStatus, default: DepositStatus.PENDING })
  status: DepositStatus;

  @Column({ name: 'external_id' })
  externalId: string;

  @Column({ name: 'confirmations', default: 0 })
  confirmations: number;

  @Column({ type: 'jsonb', nullable: true })
  raw?: Record<string, unknown>;

  @Column({ nullable: true, name: 'credited_entry_group_id' })
  creditedEntryGroupId?: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
