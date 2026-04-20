import { BuyOrderDto } from './dto/buy-order.dto';
import { ConvertDto } from './dto/convert.dto';
import { SellOrderDto } from './dto/sell-order.dto';
import { TradingService } from './trading.service';
export declare class TradingController {
    private readonly tradingService;
    constructor(tradingService: TradingService);
    buy(userId: number, dto: BuyOrderDto): Promise<import("../entities/trade-request.entity").TradeRequest>;
    sell(userId: number, dto: SellOrderDto): Promise<import("../entities/trade-request.entity").TradeRequest>;
    convert(userId: number, dto: ConvertDto): Promise<import("../entities/trade-request.entity").TradeRequest>;
}
