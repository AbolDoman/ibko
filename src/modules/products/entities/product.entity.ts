import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany } from 'typeorm';
import { BaseEntity } from 'src/common/entities/base.entity';
import { Category } from 'src/modules/categories/entities/category.entity';
import { ProductVariant } from './product-variant.entity';
import { ProductMedia } from './product-media.entity';

/**
 * A catalogue product (e.g. the "Verona" sofa). A product is the marketing-level
 * item; the actual sellable units with SKU/price/stock are its
 * {@link ProductVariant}s.
 */
@Entity('products')
export class Product extends BaseEntity {
  @Column({ length: 200 })
  name: string;

  @Index({ unique: true })
  @Column({ length: 220 })
  slug: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'category_id' })
  categoryId: number;

  @ManyToOne(() => Category, (category) => category.products, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  @Index()
  @Column({ name: 'is_active', default: true })
  isActive: boolean;

  @OneToMany(() => ProductVariant, (variant) => variant.product, {
    cascade: true,
  })
  variants: ProductVariant[];

  @OneToMany(() => ProductMedia, (media) => media.product, {
    cascade: true,
  })
  media: ProductMedia[];
}
