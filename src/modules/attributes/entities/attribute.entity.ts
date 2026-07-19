import { Column, Entity, Index, OneToMany } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { AttributeValue } from './attribute-value.entity';

// Dynamic characteristic (color, material, size, brand, ...). Added as rows,
// not columns. `code` is the key the product filter uses, e.g. ?color=green.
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
