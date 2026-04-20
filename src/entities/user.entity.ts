import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Balance } from './balance.entity';
import { DepositAddress } from './deposit-address.entity';
import { Deposit } from './deposit.entity';
import { TradeRequest } from './trade-request.entity';
import { Transaction } from './transaction.entity';
import { WithdrawalRequest } from './withdrawal-request.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  email: string;

  @Column({ nullable: true, name: 'password_hash' })
  passwordHash?: string;

  @Column({ nullable: true, name: 'otp_secret' })
  otpSecret?: string;

  @Column('decimal', {
    name: 'withdrawal_limit',
    precision: 36,
    scale: 18,
    default: '100000',
  })
  withdrawalLimit: string;

  @Column({ default: true, name: 'is_active' })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @OneToMany(() => Balance, (balance) => balance.user)
  balances: Balance[];

  @OneToMany(() => Transaction, (transaction) => transaction.user)
  transactions: Transaction[];

  @OneToMany(() => DepositAddress, (depositAddress) => depositAddress.user)
  depositAddresses: DepositAddress[];

  @OneToMany(() => Deposit, (deposit) => deposit.user)
  deposits: Deposit[];

  @OneToMany(() => WithdrawalRequest, (withdrawal) => withdrawal.user)
  withdrawals: WithdrawalRequest[];

  @OneToMany(() => TradeRequest, (tradeRequest) => tradeRequest.user)
  tradeRequests: TradeRequest[];
}
