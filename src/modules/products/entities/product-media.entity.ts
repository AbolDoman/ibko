import { Check, Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Product } from './product.entity';
import { ProductVariant } from './product-variant.entity';

export enum MediaType {
  IMAGE = 'image',
  VIDEO = 'video',
}

// Image/video for a product or a single variant. Exactly one owner is set
// (see the check constraint). URL only, no real upload.
@Entity('product_media')
@Check(
  'chk_media_single_owner',
  '("product_id" IS NOT NULL AND "variant_id" IS NULL) OR ("product_id" IS NULL AND "variant_id" IS NOT NULL)',
)
export class ProductMedia extends BaseEntity {
  @Column({ type: 'enum', enum: MediaType, enumName: 'media_type_enum' })
  type: MediaType;

  @Column({ length: 1000 })
  url: string;

  @Column({ type: 'varchar', length: 200, nullable: true })
  title: string | null;

  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @Column({ name: 'position', type: 'int', default: 0 })
  position: number;

  @Column({ name: 'product_id', type: 'int', nullable: true })
  productId: number | null;

  @ManyToOne(() => Product, (product) => product.media, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'product_id' })
  product: Product | null;

  @Column({ name: 'variant_id', type: 'int', nullable: true })
  variantId: number | null;

  @ManyToOne(() => ProductVariant, (variant) => variant.media, {
    nullable: true,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'variant_id' })
  variant: ProductVariant | null;
}
