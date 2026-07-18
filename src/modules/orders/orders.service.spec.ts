import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import Decimal from 'decimal.js';
import { ProductVariant } from 'src/modules/products/entities/product-variant.entity';
import { Product } from 'src/modules/products/entities/product.entity';
import { UsersService } from 'src/modules/users/users.service';
import { OrdersService } from './orders.service';
import { OrderStatus, PaymentStatus } from './entities/order.entity';

/**
 * These tests exercise the checkout orchestration directly by driving the
 * service against a fake EntityManager. This isolates the business rules
 * (validation, stock control, total calculation) from Postgres while still
 * covering the exact code path used in production.
 */

interface FakeVariant {
  id: number;
  productId: number;
  sku: string;
  price: Decimal;
  stock: number;
  isActive: boolean;
}

function buildManager(variants: FakeVariant[], products: Partial<Product>[]): EntityManager {
  const variantById = new Map(variants.map((v) => [v.id, v]));
  const productById = new Map(products.map((p) => [p.id!, p]));

  return {
    findOne: jest.fn(async (entity: unknown, options: { where: { id: number } }) => {
      if (entity === ProductVariant) {
        return variantById.get(options.where.id) ?? null;
      }
      if (entity === Product) {
        return productById.get(options.where.id) ?? null;
      }
      return null;
    }),
    create: jest.fn((_entity: unknown, data: unknown) => data),
    save: jest.fn(async (_entity: unknown, data: unknown) => data ?? _entity),
  } as unknown as EntityManager;
}

function buildService(manager: EntityManager): OrdersService {
  const dataSource = {
    transaction: jest.fn(async (cb: (m: EntityManager) => Promise<unknown>) => cb(manager)),
  } as unknown as DataSource;

  const usersService = {
    getCurrentUser: jest.fn(async () => ({ id: 1, name: 'Test', email: 't@test.local' })),
  } as unknown as UsersService;

  const configService = {
    getOrThrow: jest.fn(() => ({ defaultCurrency: 'IRT' })),
  } as unknown as ConfigService;

  return new OrdersService(dataSource, usersService, configService);
}

describe('OrdersService', () => {
  const activeProduct: Partial<Product> = { id: 1, name: 'مبل ورونا', isActive: true };

  it('creates an order, computes the total and decrements stock', async () => {
    const variant: FakeVariant = {
      id: 10,
      productId: 1,
      sku: 'VER-GRN-VLV-3S',
      price: new Decimal('18500000.00'),
      stock: 8,
      isActive: true,
    };
    const manager = buildManager([variant], [activeProduct]);
    const service = buildService(manager);

    const result = await service.create({ items: [{ variant_id: 10, quantity: 2 }] });

    expect(result.totalAmount).toBe('37000000.00');
    expect(result.status).toBe(OrderStatus.PENDING);
    expect(result.paymentStatus).toBe(PaymentStatus.UNPAID);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      variantId: 10,
      sku: 'VER-GRN-VLV-3S',
      quantity: 2,
      unitPrice: '18500000.00',
      lineTotal: '37000000.00',
    });
    // Reservation model: stock is reduced at order placement.
    expect(variant.stock).toBe(6);
  });

  it('sums multiple lines across different variants', async () => {
    const variants: FakeVariant[] = [
      {
        id: 10,
        productId: 1,
        sku: 'A',
        price: new Decimal('100.00'),
        stock: 5,
        isActive: true,
      },
      {
        id: 20,
        productId: 1,
        sku: 'B',
        price: new Decimal('250.50'),
        stock: 5,
        isActive: true,
      },
    ];
    const service = buildService(buildManager(variants, [activeProduct]));

    const result = await service.create({
      items: [
        { variant_id: 10, quantity: 2 },
        { variant_id: 20, quantity: 1 },
      ],
    });

    expect(result.totalAmount).toBe('450.50');
    expect(result.items).toHaveLength(2);
  });

  it('collapses duplicate lines for the same variant into one', async () => {
    const variant: FakeVariant = {
      id: 10,
      productId: 1,
      sku: 'A',
      price: new Decimal('100.00'),
      stock: 10,
      isActive: true,
    };
    const service = buildService(buildManager([variant], [activeProduct]));

    const result = await service.create({
      items: [
        { variant_id: 10, quantity: 2 },
        { variant_id: 10, quantity: 3 },
      ],
    });

    expect(result.items).toHaveLength(1);
    expect(result.items[0].quantity).toBe(5);
    expect(result.totalAmount).toBe('500.00');
    expect(variant.stock).toBe(5);
  });

  it('rejects an order when stock is insufficient', async () => {
    const variant: FakeVariant = {
      id: 10,
      productId: 1,
      sku: 'A',
      price: new Decimal('100.00'),
      stock: 1,
      isActive: true,
    };
    const service = buildService(buildManager([variant], [activeProduct]));

    await expect(
      service.create({ items: [{ variant_id: 10, quantity: 2 }] }),
    ).rejects.toBeInstanceOf(ConflictException);
    // Stock must not change on a rejected order.
    expect(variant.stock).toBe(1);
  });

  it('rejects an order that references a non-existent variant', async () => {
    const service = buildService(buildManager([], [activeProduct]));

    await expect(
      service.create({ items: [{ variant_id: 999, quantity: 1 }] }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });

  it('rejects an order for an inactive variant', async () => {
    const variant: FakeVariant = {
      id: 10,
      productId: 1,
      sku: 'A',
      price: new Decimal('100.00'),
      stock: 5,
      isActive: false,
    };
    const service = buildService(buildManager([variant], [activeProduct]));

    await expect(
      service.create({ items: [{ variant_id: 10, quantity: 1 }] }),
    ).rejects.toBeInstanceOf(UnprocessableEntityException);
  });
});
