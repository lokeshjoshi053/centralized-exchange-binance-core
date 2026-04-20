import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('balance_snapshots')
@Index(['userId', 'asset', 'lastTransactionCreatedAt'], { unique: true })
export class BalanceSnapshot {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ name: 'user_id' })
  userId: number;

  @Column()
  asset: string;

  @Column('decimal', { precision: 36, scale: 18 })
  available: string;

  @Column('decimal', { precision: 36, scale: 18 })
  locked: string;

  @Column({ name: 'last_transaction_created_at', type: 'timestamp' })
  lastTransactionCreatedAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
