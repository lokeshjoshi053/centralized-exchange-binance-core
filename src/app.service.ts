import { Injectable } from '@nestjs/common';
import { SUPPORTED_ASSETS } from './common/constants/assets';

@Injectable()
export class AppService {
  getHealth() {
    return {
      name: 'crypto-exchange-mvp',
      status: 'ok',
      supportedAssets: SUPPORTED_ASSETS,
      queueMode: (process.env.QUEUE_INLINE_MODE ?? 'false') === 'true' ? 'inline' : 'bullmq',
      binanceMode:
        (process.env.BINANCE_MOCK_MODE ?? '').toLowerCase() === 'true' ||
        !process.env.BINANCE_API_KEY ||
        !process.env.BINANCE_API_SECRET
          ? 'mock'
          : 'live',
    };
  }
}
