import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { SUPPORTED_ASSETS } from '../common/constants/assets';
import { Balance } from '../entities/balance.entity';
import { User } from '../entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(User) private readonly usersRepository: Repository<User>,
    @InjectRepository(Balance) private readonly balancesRepository: Repository<Balance>,
  ) {}

  async create(dto: CreateUserDto): Promise<User> {
    const existing = await this.usersRepository.findOne({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('User already exists');
    }

    const user = await this.dataSource.transaction(async (manager) => {
      const createdUser = await manager.getRepository(User).save(
        manager.getRepository(User).create({
          email: dto.email,
          passwordHash: dto.passwordHash,
        }),
      );

      await manager.getRepository(Balance).save(
        SUPPORTED_ASSETS.map((asset) =>
          manager.getRepository(Balance).create({
            userId: createdUser.id,
            asset,
            available: '0',
            locked: '0',
          }),
        ),
      );

      return createdUser;
    });

    return this.findOne(user.id);
  }

  async findOne(id: number): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: { balances: true },
    });

    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }

    return user;
  }

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({ relations: { balances: true }, order: { id: 'ASC' } });
  }
}
