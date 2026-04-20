"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.UsersService = void 0;
const common_1 = require("@nestjs/common");
const typeorm_1 = require("@nestjs/typeorm");
const typeorm_2 = require("typeorm");
const assets_1 = require("../common/constants/assets");
const balance_entity_1 = require("../entities/balance.entity");
const user_entity_1 = require("../entities/user.entity");
let UsersService = class UsersService {
    constructor(dataSource, usersRepository, balancesRepository) {
        this.dataSource = dataSource;
        this.usersRepository = usersRepository;
        this.balancesRepository = balancesRepository;
    }
    async create(dto) {
        const existing = await this.usersRepository.findOne({ where: { email: dto.email } });
        if (existing) {
            throw new common_1.ConflictException('User already exists');
        }
        const user = await this.dataSource.transaction(async (manager) => {
            const createdUser = await manager.getRepository(user_entity_1.User).save(manager.getRepository(user_entity_1.User).create({
                email: dto.email,
                passwordHash: dto.passwordHash,
            }));
            await manager.getRepository(balance_entity_1.Balance).save(assets_1.SUPPORTED_ASSETS.map((asset) => manager.getRepository(balance_entity_1.Balance).create({
                userId: createdUser.id,
                asset,
                available: '0',
                locked: '0',
            })));
            return createdUser;
        });
        return this.findOne(user.id);
    }
    async findOne(id) {
        const user = await this.usersRepository.findOne({
            where: { id },
            relations: { balances: true },
        });
        if (!user) {
            throw new common_1.NotFoundException(`User ${id} not found`);
        }
        return user;
    }
    async findAll() {
        return this.usersRepository.find({ relations: { balances: true }, order: { id: 'ASC' } });
    }
};
exports.UsersService = UsersService;
exports.UsersService = UsersService = __decorate([
    (0, common_1.Injectable)(),
    __param(1, (0, typeorm_1.InjectRepository)(user_entity_1.User)),
    __param(2, (0, typeorm_1.InjectRepository)(balance_entity_1.Balance)),
    __metadata("design:paramtypes", [typeorm_2.DataSource,
        typeorm_2.Repository,
        typeorm_2.Repository])
], UsersService);
//# sourceMappingURL=users.service.js.map