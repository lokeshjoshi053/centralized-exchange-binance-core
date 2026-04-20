import { DataSource, Repository } from 'typeorm';
import { Balance } from '../entities/balance.entity';
import { User } from '../entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
export declare class UsersService {
    private readonly dataSource;
    private readonly usersRepository;
    private readonly balancesRepository;
    constructor(dataSource: DataSource, usersRepository: Repository<User>, balancesRepository: Repository<Balance>);
    create(dto: CreateUserDto): Promise<User>;
    findOne(id: number): Promise<User>;
    findAll(): Promise<User[]>;
}
