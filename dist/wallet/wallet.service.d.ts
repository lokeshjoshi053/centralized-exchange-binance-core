import { EntityManager, Repository } from 'typeorm';
import { SupportedAsset } from '../common/constants/assets';
import { Balance } from '../entities/balance.entity';
export declare class WalletService {
    private readonly balancesRepository;
    constructor(balancesRepository: Repository<Balance>);
    getUserBalances(userId: number): Promise<Balance[]>;
    getBalance(userId: number, asset: string): Promise<Balance>;
    assertSufficientAvailable(userId: number, asset: SupportedAsset, amount: string): Promise<void>;
    mutateBalance(manager: EntityManager, userId: number, asset: SupportedAsset, availableDelta: string, lockedDelta: string): Promise<Balance>;
    private sum;
}
