import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { SUPPORTED_ASSETS } from '../../common/constants/assets';

export class SellOrderDto {
  @IsString()
  @IsIn(SUPPORTED_ASSETS)
  baseAsset: string;

  @IsString()
  @IsIn(SUPPORTED_ASSETS)
  quoteAsset: string;

  @IsString()
  @Matches(/^\d+(\.\d+)?$/)
  baseAmount: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  clientRequestId?: string;
}
