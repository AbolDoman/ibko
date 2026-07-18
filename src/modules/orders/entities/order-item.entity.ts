import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import Decimal from 'decimal.js';
import { BaseEntity } from 'src/common/entities/base.entity';
import { DecimalTransformer } from 'src/common/transformers/decimal.transformer';
import { ProductVariant } from 'src/modules/products/entities/product-variant.entity';
import { Order } from './order.entity';

/**
 * A single line in an order. `unitPrice` captures the variant price at the
 * moment of purchase (spec: "price of each item at purchase time"), decoupling
 * the order from later catalogue price changes. `lineTotal` = unitPrice * qty is
 * stored to keep the order self-describing.
 */
@Entity('order_items')
export class OrderItem extends BaseEntity {
  @Column({ name: 'order_id' })
  orderId: number;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({ name: 'variant_id' })
  variantId: number;

  @ManyToOne(() => ProductVariant, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant;

  /** Denormalised snapshots so an item reads correctly without extra joins. */
  @Column({ name: 'product_name', length: 200 })
  productName: string;

  @Column({ length: 80 })
  sku: string;

  @Column({ type: 'int' })
  quantity: number;

  @Column({
    name: 'unit_price',
    type: 'numeric',
    precision: 14,
    scale: 2,
    transformer: new DecimalTransformer(2),
  })
  unitPrice: Decimal;

  @Column({
    name: 'line_total',
    type: 'numeric',
    precision: 14,
    scale: 2,
    transformer: new DecimalTransformer(2),
  })
  lineTotal: Decimal;
}
