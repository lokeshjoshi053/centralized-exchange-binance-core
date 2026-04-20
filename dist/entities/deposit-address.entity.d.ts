import { User } from './user.entity';
export declare class DepositAddress {
    id: number;
    userId: number;
    user: User;
    asset: string;
    network: string;
    address: string;
    tag?: string;
    providerName: string;
    createdAt: Date;
    updatedAt: Date;
}
