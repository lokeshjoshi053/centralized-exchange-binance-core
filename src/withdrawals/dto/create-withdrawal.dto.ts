import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { SUPPORTED_ASSETS } from '../../common/constants/assets';

export class CreateWithdrawalDto {
  @IsString()
  @IsIn(SUPPORTED_ASSETS)
  asset: string;

  @IsString()
  @Matches(/^\d+(\.\d+)?$/)
  amount: string;

  @IsString()
  @MaxLength(128)
  address: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  tag?: string;

  @IsOptional()
  @IsString()
  @MaxLength(12)
  otpCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  clientRequestId?: string;
}
