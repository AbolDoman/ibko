import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
} from 'typeorm';
import Decimal from 'decimal.js';
import { BaseEntity } from 'src/common/entities/base.entity';
import { DecimalTransformer } from 'src/common/transformers/decimal.transformer';
import { AttributeValue } from 'src/modules/attributes/entities/attribute-value.entity';
import { Product } from './product.entity';
import { ProductMedia } from './product-media.entity';

/**
 * A single sellable unit of a product — a specific combination of attribute
 * values (e.g. Verona / green / velvet / 3-seat) with its own SKU, price and
 * stock. Orders always reference a variant, never a bare product.
 */
@Entity('product_variants')
@Check('chk_variant_price_non_negative', '"price" >= 0')
@Check('chk_variant_stock_non_negative', '"stock" >= 0')
export class ProductVariant extends BaseEntity {
  @Column({ name: 'product_id' })
  productId: number;

  @ManyToOne(() => Product, (product) => product.variants, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product;

  @Index({ unique: true })
  @Column({ length: 80 })
  sku: string;

  @Column({
    type: 'numeric',
    precision: 14,
    scale: 2,
    transformer: new DecimalTransformer(2),
  })
  price: Decimal;

  @Column({ type: 'int', default: 0 })
  stock: number;

  @Index()
  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @ManyToMany(() => AttributeValue, { cascade: false })
  @JoinTable({
    name: 'variant_attribute_values',
    joinColumn: { name: 'variant_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'attribute_value_id', referencedColumnName: 'id' },
  })
  attributeValues: AttributeValue[];

  @OneToMany(() => ProductMedia, (media) => media.variant)
  media: ProductMedia[];
}
