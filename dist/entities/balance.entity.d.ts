import { User } from './user.entity';
export declare class Balance {
    id: number;
    userId: number;
    user: User;
    asset: string;
    available: string;
    locked: string;
    createdAt: Date;
    updatedAt: Date;
}
