import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class MetricsService {
  private readonly logger = new Logger('Metrics');

  record(metric: string, value: number, tags?: Record<string, string | number>): void {
    this.logger.debug(`${metric}=${value} ${tags ? JSON.stringify(tags) : ''}`.trim());
  }
}
