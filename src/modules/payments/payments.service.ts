import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AppConfig } from 'src/config/configuration';
import { Order, OrderStatus, PaymentStatus } from 'src/modules/orders/entities/order.entity';
import { Payment, PaymentResult } from './entities/payment.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { toPaymentDetail } from './payments.presenter';

@Injectable()
export class PaymentsService {
  private readonly currency: string;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    configService: ConfigService,
  ) {
    this.currency = configService.getOrThrow<AppConfig>('app').defaultCurrency;
  }

  /**
   * Records the result of a simulated payment and advances the order's payment
   * lifecycle. Runs in a transaction with the order row locked so two callers
   * cannot both mark the same order as paid.
   */
  async recordResult(dto: CreatePaymentDto) {
    return this.dataSource.transaction(async (manager) => {
      const order = await manager.findOne(Order, {
        where: { id: dto.order_id },
        lock: { mode: 'pessimistic_write' },
      });

      if (!order) {
        throw new NotFoundException(`Order ${dto.order_id} not found`);
      }
      if (order.paymentStatus === PaymentStatus.PAID) {
        throw new ConflictException(`Order ${order.id} has already been paid`);
      }

      const payment = manager.create(Payment, {
        transactionId: dto.transaction_id ?? this.generateTransactionId(),
        orderId: order.id,
        amount: order.totalAmount,
        status: dto.result,
      });
      await manager.save(payment);

      if (dto.result === PaymentResult.SUCCESS) {
        order.paymentStatus = PaymentStatus.PAID;
        order.status = OrderStatus.PAID;
      } else {
        order.paymentStatus = PaymentStatus.FAILED;
      }
      await manager.save(order);

      return toPaymentDetail(payment, order, this.currency);
    });
  }

  private generateTransactionId(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.floor(Math.random() * 36 ** 6)
      .toString(36)
      .toUpperCase()
      .padStart(6, '0');
    return `TXN-${timestamp}-${random}`;
  }
}
