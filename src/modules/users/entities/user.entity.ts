import { Column, Entity, OneToMany } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Order } from 'src/modules/orders/entities/order.entity';

@Entity('users')
export class User extends BaseEntity {
  @Column({ length: 120 })
  name: string;

  @Column({ unique: true, length: 180 })
  email: string;

  @OneToMany(() => Order, (order) => order.user)
  orders: Order[];
}
