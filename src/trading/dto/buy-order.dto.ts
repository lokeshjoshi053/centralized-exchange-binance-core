import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { SUPPORTED_ASSETS } from '../../common/constants/assets';

export class BuyOrderDto {
  @IsString()
  @IsIn(SUPPORTED_ASSETS)
  baseAsset: string;

  @IsString()
  @IsIn(SUPPORTED_ASSETS)
  quoteAsset: string;

  @IsString()
  @Matches(/^\d+(\.\d+)?$/)
  quoteAmount: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  clientRequestId?: string;
}
