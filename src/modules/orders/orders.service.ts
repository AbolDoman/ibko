import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import Decimal from 'decimal.js';
import { AppConfig } from 'src/config/configuration';
import { multiplyMoney, sumMoney } from 'src/common/utils/money.util';
import { Product } from 'src/modules/products/entities/product.entity';
import { ProductVariant } from 'src/modules/products/entities/product-variant.entity';
import { UsersService } from 'src/modules/users/users.service';
import { Order, OrderStatus, PaymentStatus } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { toOrderDetail } from './orders.presenter';

@Injectable()
export class OrdersService {
  private readonly currency: string;

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly usersService: UsersService,
    configService: ConfigService,
  ) {
    this.currency = configService.getOrThrow<AppConfig>('app').defaultCurrency;
  }

  async create(dto: CreateOrderDto) {
    const user = await this.usersService.getCurrentUser();
    const requestedQuantities = this.aggregateQuantities(dto);

    const order = await this.dataSource.transaction(async (manager) => {
      const items: OrderItem[] = [];

      // Lock variants in ascending id order to avoid deadlocks between
      // concurrent checkouts touching the same items.
      for (const variantId of [...requestedQuantities.keys()].sort((a, b) => a - b)) {
        const quantity = requestedQuantities.get(variantId)!;
        const item = await this.reserveVariant(manager, variantId, quantity);
        items.push(item);
      }

      const totalAmount = sumMoney(items.map((item) => item.lineTotal));

      const newOrder = manager.create(Order, {
        orderNumber: this.generateOrderNumber(),
        userId: user.id,
        status: OrderStatus.PENDING,
        paymentStatus: PaymentStatus.UNPAID,
        totalAmount,
        items,
      });

      return manager.save(newOrder);
    });

    return toOrderDetail(order, this.currency);
  }

  async findOne(id: number) {
    const order = await this.dataSource.getRepository(Order).findOne({
      where: { id },
      relations: { items: true },
    });
    if (!order) {
      throw new NotFoundException(`Order ${id} not found`);
    }
    return toOrderDetail(order, this.currency);
  }

  // Locks the variant, validates it and decrements stock. Transaction-only.
  private async reserveVariant(
    manager: EntityManager,
    variantId: number,
    quantity: number,
  ): Promise<OrderItem> {
    const variant = await manager.findOne(ProductVariant, {
      where: { id: variantId },
      lock: { mode: 'pessimistic_write' },
    });

    if (!variant || !variant.isActive) {
      throw new UnprocessableEntityException(
        `Variant ${variantId} does not exist or is not available for sale`,
      );
    }

    const product = await manager.findOne(Product, { where: { id: variant.productId } });
    if (!product || !product.isActive) {
      throw new UnprocessableEntityException(
        `Product for variant ${variantId} is not available for sale`,
      );
    }

    if (variant.stock < quantity) {
      throw new ConflictException(
        `Insufficient stock for variant ${variantId} (requested ${quantity}, available ${variant.stock})`,
      );
    }

    variant.stock -= quantity;
    await manager.save(variant);

    const unitPrice: Decimal = variant.price;
    return manager.create(OrderItem, {
      variantId: variant.id,
      productName: product.name,
      sku: variant.sku,
      quantity,
      unitPrice,
      lineTotal: multiplyMoney(unitPrice, quantity),
    });
  }

  // Collapse duplicate variant lines into one summed quantity.
  private aggregateQuantities(dto: CreateOrderDto): Map<number, number> {
    const quantities = new Map<number, number>();
    for (const item of dto.items) {
      quantities.set(item.variant_id, (quantities.get(item.variant_id) ?? 0) + item.quantity);
    }
    return quantities;
  }

  private generateOrderNumber(): string {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = Math.floor(Math.random() * 36 ** 4)
      .toString(36)
      .toUpperCase()
      .padStart(4, '0');
    return `ORD-${timestamp}-${random}`;
  }
}
