import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import Decimal from 'decimal.js';
import { BaseEntity } from 'src/common/entities/base.entity';
import { DecimalTransformer } from 'src/common/transformers/decimal.transformer';
import { User } from 'src/modules/users/entities/user.entity';
import { OrderItem } from './order-item.entity';

export enum OrderStatus {
  PENDING = 'pending',
  PAID = 'paid',
  CANCELLED = 'cancelled',
}

export enum PaymentStatus {
  UNPAID = 'unpaid',
  PAID = 'paid',
  FAILED = 'failed',
}

/**
 * A customer order. `totalAmount` is a snapshot computed at checkout from the
 * item line totals; it is intentionally not recomputed on read so historical
 * orders stay accurate even if variant prices later change.
 */
@Entity('orders')
export class Order extends BaseEntity {
  @Index({ unique: true })
  @Column({ name: 'order_number', length: 40 })
  orderNumber: string;

  @Column({ name: 'user_id' })
  userId: number;

  @ManyToOne(() => User, (user) => user.orders, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    enumName: 'order_status_enum',
    default: OrderStatus.PENDING,
  })
  status: OrderStatus;

  @Column({
    name: 'payment_status',
    type: 'enum',
    enum: PaymentStatus,
    enumName: 'order_payment_status_enum',
    default: PaymentStatus.UNPAID,
  })
  paymentStatus: PaymentStatus;

  @Column({
    name: 'total_amount',
    type: 'numeric',
    precision: 14,
    scale: 2,
    transformer: new DecimalTransformer(2),
  })
  totalAmount: Decimal;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: true })
  items: OrderItem[];
}
