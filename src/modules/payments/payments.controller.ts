import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @ApiOperation({
    summary: 'Record the result of a simulated payment',
    description:
      'Given an order id and a success/failed result, records a payment row and ' +
      'transitions the order payment status. No real gateway is involved.',
  })
  recordResult(@Body() dto: CreatePaymentDto) {
    return this.paymentsService.recordResult(dto);
  }
}
