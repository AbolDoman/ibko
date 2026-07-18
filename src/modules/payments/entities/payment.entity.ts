import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import Decimal from 'decimal.js';
import { BaseEntity } from 'src/common/entities/base.entity';
import { DecimalTransformer } from 'src/common/transformers/decimal.transformer';
import { Order } from 'src/modules/orders/entities/order.entity';

export enum PaymentResult {
  SUCCESS = 'success',
  FAILED = 'failed',
}

/**
 * Record of a (simulated) payment attempt against an order. There is no real
 * gateway per the spec; this table captures the result the client reports back
 * so the order's payment lifecycle is auditable.
 */
@Entity('payments')
export class Payment extends BaseEntity {
  @Index({ unique: true })
  @Column({ name: 'transaction_id', length: 60 })
  transactionId: string;

  @Column({ name: 'order_id' })
  orderId: number;

  @ManyToOne(() => Order, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order: Order;

  @Column({
    type: 'numeric',
    precision: 14,
    scale: 2,
    transformer: new DecimalTransformer(2),
  })
  amount: Decimal;

  @Column({ type: 'enum', enum: PaymentResult, enumName: 'payment_result_enum' })
  status: PaymentResult;
}
