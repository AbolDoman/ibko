import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import Decimal from 'decimal.js';
import { Order, OrderStatus, PaymentStatus } from 'src/modules/orders/entities/order.entity';
import { PaymentsService } from './payments.service';
import { PaymentResult } from './entities/payment.entity';

function buildService(order: Partial<Order> | null): {
  service: PaymentsService;
  order: Partial<Order> | null;
} {
  const manager = {
    findOne: jest.fn(async () => order),
    create: jest.fn((_entity: unknown, data: unknown) => data),
    save: jest.fn(async (_entity: unknown, data: unknown) => data ?? _entity),
  } as unknown as EntityManager;

  const dataSource = {
    transaction: jest.fn(async (cb: (m: EntityManager) => Promise<unknown>) => cb(manager)),
  } as unknown as DataSource;

  const configService = {
    getOrThrow: jest.fn(() => ({ defaultCurrency: 'IRT' })),
  } as unknown as ConfigService;

  return { service: new PaymentsService(dataSource, configService), order };
}

describe('PaymentsService', () => {
  it('marks the order paid on a successful payment', async () => {
    const order: Partial<Order> = {
      id: 1,
      orderNumber: 'ORD-1',
      totalAmount: new Decimal('37000000.00'),
      status: OrderStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
    };
    const { service } = buildService(order);

    const result = await service.recordResult({
      order_id: 1,
      result: PaymentResult.SUCCESS,
    });

    expect(result.status).toBe(PaymentResult.SUCCESS);
    expect(result.amount).toBe('37000000.00');
    expect(order.status).toBe(OrderStatus.PAID);
    expect(order.paymentStatus).toBe(PaymentStatus.PAID);
  });

  it('marks payment failed without paying the order', async () => {
    const order: Partial<Order> = {
      id: 1,
      orderNumber: 'ORD-1',
      totalAmount: new Decimal('100.00'),
      status: OrderStatus.PENDING,
      paymentStatus: PaymentStatus.UNPAID,
    };
    const { service } = buildService(order);

    const result = await service.recordResult({ order_id: 1, result: PaymentResult.FAILED });

    expect(result.status).toBe(PaymentResult.FAILED);
    expect(order.status).toBe(OrderStatus.PENDING);
    expect(order.paymentStatus).toBe(PaymentStatus.FAILED);
  });

  it('rejects paying an order that is already paid', async () => {
    const order: Partial<Order> = {
      id: 1,
      orderNumber: 'ORD-1',
      totalAmount: new Decimal('100.00'),
      status: OrderStatus.PAID,
      paymentStatus: PaymentStatus.PAID,
    };
    const { service } = buildService(order);

    await expect(
      service.recordResult({ order_id: 1, result: PaymentResult.SUCCESS }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects a payment for a missing order', async () => {
    const { service } = buildService(null);

    await expect(
      service.recordResult({ order_id: 999, result: PaymentResult.SUCCESS }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
