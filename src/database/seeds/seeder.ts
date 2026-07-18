import { DataSource, EntityManager } from 'typeorm';
import Decimal from 'decimal.js';
import { Logger } from '@nestjs/common';
import { User } from 'src/modules/users/entities/user.entity';
import { Category } from 'src/modules/categories/entities/category.entity';
import { Attribute } from 'src/modules/attributes/entities/attribute.entity';
import { AttributeValue } from 'src/modules/attributes/entities/attribute-value.entity';
import { Product } from 'src/modules/products/entities/product.entity';
import { ProductVariant } from 'src/modules/products/entities/product-variant.entity';
import { ProductMedia } from 'src/modules/products/entities/product-media.entity';
import { MediaSeed, SEED_ATTRIBUTES, SEED_CATEGORIES, SEED_PRODUCTS, SEED_USER } from './seed-data';

/**
 * Loads the sample dataset. The whole thing runs in one transaction and starts
 * by truncating catalogue tables, so running it repeatedly is safe and always
 * yields the same deterministic ids (handy for the README examples and tests).
 */
export class DatabaseSeeder {
  private readonly logger = new Logger(DatabaseSeeder.name);

  constructor(private readonly dataSource: DataSource) {}

  async run(): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      await this.reset(manager);

      await manager.save(User, manager.create(User, SEED_USER));
      const categories = await this.seedCategories(manager);
      const attributeValues = await this.seedAttributes(manager);
      await this.seedProducts(manager, categories, attributeValues);
    });

    this.logger.log(
      `Seed complete: ${SEED_CATEGORIES.length} categories, ${SEED_PRODUCTS.length} products.`,
    );
  }

  /** Wipes catalogue/order data and resets identity sequences. */
  private async reset(manager: EntityManager): Promise<void> {
    await manager.query(`
      TRUNCATE TABLE
        payments, order_items, orders,
        product_media, variant_attribute_values, product_variants, products,
        attribute_values, attributes, categories, users
      RESTART IDENTITY CASCADE
    `);
  }

  private async seedCategories(manager: EntityManager): Promise<Map<string, Category>> {
    const bySlug = new Map<string, Category>();
    for (const seed of SEED_CATEGORIES) {
      const category = await manager.save(Category, manager.create(Category, seed));
      bySlug.set(category.slug, category);
    }
    return bySlug;
  }

  /** Returns a lookup keyed by `${attributeCode}:${value}`. */
  private async seedAttributes(manager: EntityManager): Promise<Map<string, AttributeValue>> {
    const byKey = new Map<string, AttributeValue>();
    for (const seed of SEED_ATTRIBUTES) {
      const attribute = await manager.save(
        Attribute,
        manager.create(Attribute, { code: seed.code, name: seed.name }),
      );
      for (const value of seed.values) {
        const attributeValue = await manager.save(
          AttributeValue,
          manager.create(AttributeValue, { attributeId: attribute.id, value }),
        );
        byKey.set(`${seed.code}:${value}`, attributeValue);
      }
    }
    return byKey;
  }

  private async seedProducts(
    manager: EntityManager,
    categories: Map<string, Category>,
    attributeValues: Map<string, AttributeValue>,
  ): Promise<void> {
    for (const productSeed of SEED_PRODUCTS) {
      const category = categories.get(productSeed.categorySlug);
      if (!category) {
        throw new Error(`Unknown category slug in seed: ${productSeed.categorySlug}`);
      }

      const product = await manager.save(
        Product,
        manager.create(Product, {
          name: productSeed.name,
          slug: productSeed.slug,
          description: productSeed.description,
          categoryId: category.id,
          isActive: productSeed.isActive ?? true,
        }),
      );

      await this.saveMedia(manager, productSeed.media, { productId: product.id });

      for (const variantSeed of productSeed.variants) {
        const variant = manager.create(ProductVariant, {
          productId: product.id,
          sku: variantSeed.sku,
          price: new Decimal(variantSeed.price),
          stock: variantSeed.stock,
          isActive: variantSeed.isActive ?? true,
          attributeValues: variantSeed.attributes.map((attr) => {
            const value = attributeValues.get(`${attr.code}:${attr.value}`);
            if (!value) {
              throw new Error(`Unknown attribute value in seed: ${attr.code}:${attr.value}`);
            }
            return value;
          }),
        });
        const savedVariant = await manager.save(ProductVariant, variant);
        await this.saveMedia(manager, variantSeed.media, { variantId: savedVariant.id });
      }
    }
  }

  private async saveMedia(
    manager: EntityManager,
    mediaSeeds: MediaSeed[] | undefined,
    owner: { productId?: number; variantId?: number },
  ): Promise<void> {
    if (!mediaSeeds?.length) {
      return;
    }
    const rows = mediaSeeds.map((media) =>
      manager.create(ProductMedia, {
        type: media.type,
        url: media.url,
        title: media.title,
        position: media.position,
        productId: owner.productId ?? null,
        variantId: owner.variantId ?? null,
      }),
    );
    await manager.save(ProductMedia, rows);
  }
}
