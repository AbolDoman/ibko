import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { AttributeValue } from './attribute-value.entity';

/**
 * A dynamic product characteristic such as colour, material or size.
 *
 * The whole point of the Attribute / AttributeValue pair is that new
 * characteristics (brand, style, country of origin, width, height, ...) can be
 * introduced as data rows — never as new columns on `products`. `code` is the
 * stable machine key used by the product filter API (e.g. `?color=green`).
 */
@Entity('attributes')
export class Attribute extends BaseEntity {
  @Column({ length: 100 })
  name: string;

  @Index({ unique: true })
  @Column({ length: 60 })
  code: string;

  @OneToMany(() => AttributeValue, (value) => value.attribute)
  values: AttributeValue[];
}
