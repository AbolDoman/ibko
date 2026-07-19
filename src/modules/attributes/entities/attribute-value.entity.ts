import { Column, Entity, Index, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Attribute } from './attribute.entity';

@Entity('attribute_values')
@Unique('uq_attribute_value', ['attributeId', 'value'])
export class AttributeValue extends BaseEntity {
  @Column({ name: 'attribute_id' })
  attributeId: number;

  @ManyToOne(() => Attribute, (attribute) => attribute.values, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'attribute_id' })
  attribute: Attribute;

  @Index()
  @Column({ length: 120 })
  value: string;
}
