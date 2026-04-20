import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { isSupportedAsset, SupportedAsset } from '../common/constants/assets';
import { addDecimal, compareDecimal } from '../common/utils/decimal.util';
import { Balance } from '../entities/balance.entity';

@Injectable()
export class WalletService {
  constructor(@InjectRepository(Balance) private readonly balancesRepository: Repository<Balance>) {}

  async getUserBalances(userId: number): Promise<Balance[]> {
    return this.balancesRepository.find({
      where: { userId },
      order: { asset: 'ASC' },
    });
  }

  async getBalance(userId: number, asset: string): Promise<Balance> {
    if (!isSupportedAsset(asset)) {
      throw new NotFoundException(`Unsupported asset ${asset}`);
    }

    const balance = await this.balancesRepository.findOne({ where: { userId, asset } });
    if (!balance) {
      throw new NotFoundException(`Balance for ${asset} not found`);
    }

    return balance;
  }

  async assertSufficientAvailable(userId: number, asset: SupportedAsset, amount: string): Promise<void> {
    const balance = await this.getBalance(userId, asset);
    if (compareDecimal(balance.available, amount) < 0) {
      throw new BadRequestException(`Insufficient ${asset} balance`);
    }
  }

  async mutateBalance(
    manager: EntityManager,
    userId: number,
    asset: SupportedAsset,
    availableDelta: string,
    lockedDelta: string,
  ): Promise<Balance> {
    const repository = manager.getRepository(Balance);
    const balance = await repository
      .createQueryBuilder('balance')
      .setLock('pessimistic_write')
      .where('balance.user_id = :userId', { userId })
      .andWhere('balance.asset = :asset', { asset })
      .getOne();

    if (!balance) {
      throw new NotFoundException(`Balance for ${asset} not found`);
    }

    if (availableDelta !== '0') {
      balance.available = this.sum(balance.available, availableDelta);
      if (compareDecimal(balance.available, '0') < 0) {
        throw new BadRequestException(`Available balance for ${asset} cannot be negative`);
      }
    }

    if (lockedDelta !== '0') {
      balance.locked = this.sum(balance.locked, lockedDelta);
      if (compareDecimal(balance.locked, '0') < 0) {
        throw new BadRequestException(`Locked balance for ${asset} cannot be negative`);
      }
    }

    return repository.save(balance);
  }

  private sum(a: string, b: string): string {
    return addDecimal(a, b);
  }
}
