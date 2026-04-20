import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { SUPPORTED_ASSETS } from '../../common/constants/assets';

export class ConvertDto {
  @IsString()
  @IsIn(SUPPORTED_ASSETS)
  fromAsset: string;

  @IsString()
  @IsIn(SUPPORTED_ASSETS)
  toAsset: string;

  @IsString()
  @Matches(/^\d+(\.\d+)?$/)
  fromAmount: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  clientRequestId?: string;
}
