import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { PaymentResult } from '../entities/payment.entity';

/**
 * Reports the outcome of a simulated payment. There is no real gateway; the
 * client (or a test) tells us whether the "payment" succeeded or failed and we
 * transition the order accordingly.
 */
export class CreatePaymentDto {
  @ApiProperty({ example: 1, description: 'Id of the order being paid' })
  @IsInt()
  @Min(1)
  order_id: number;

  @ApiProperty({ enum: PaymentResult, example: PaymentResult.SUCCESS })
  @IsEnum(PaymentResult)
  result: PaymentResult;

  @ApiPropertyOptional({
    description: 'Optional gateway transaction reference. Generated if omitted.',
  })
  @IsString()
  @IsOptional()
  transaction_id?: string;
}
