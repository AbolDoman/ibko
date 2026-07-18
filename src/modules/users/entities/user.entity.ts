import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Order } from 'src/modules/orders/entities/order.entity';

/**
 * Minimal customer record. Full authentication is explicitly out of scope for
 * this assessment, so orders are attached to a seeded fixed user. The entity
 * still exists as a first-class table so wiring real auth later is additive,
 * not a schema rewrite.
 */
@Entity('users')
export class User extends BaseEntity {
  @Column({ length: 120 })
  name: string;

  @Column({ unique: true, length: 180 })
  email: string;

  @OneToMany(() => Order, (order) => order.user)
  orders: Order[];
}
