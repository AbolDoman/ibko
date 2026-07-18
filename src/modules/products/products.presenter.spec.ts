import Decimal from 'decimal.js';
import { Product } from './entities/product.entity';
import { MediaType } from './entities/product-media.entity';
import { toProductDetail, toProductListItem } from './products.presenter';

/**
 * The presenter owns money serialisation and the "active variants only" rules
 * that shape every product response, so it is worth testing in isolation.
 */
function buildProduct(): Product {
  return {
    id: 1,
    name: 'مبل ورونا',
    slug: 'verona-sofa',
    description: 'test',
    isActive: true,
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
    category: { id: 1, name: 'مبل', slug: 'sofa' },
    media: [
      {
        id: 1,
        type: MediaType.IMAGE,
        url: 'https://cdn.local/main.jpg',
        title: 'main',
        position: 0,
        isActive: true,
        variantId: null,
      },
      // Variant-scoped media must not leak into the product-level media list.
      {
        id: 2,
        type: MediaType.IMAGE,
        url: 'https://cdn.local/variant.jpg',
        title: 'variant',
        position: 0,
        isActive: true,
        variantId: 100,
      },
    ],
    variants: [
      {
        id: 100,
        sku: 'VER-GRN-VLV-3S',
        price: new Decimal('18500000.00'),
        stock: 8,
        isActive: true,
        attributeValues: [
          { value: 'green', attribute: { code: 'color', name: 'رنگ' } },
          { value: 'velvet', attribute: { code: 'material', name: 'جنس' } },
        ],
        media: [],
      },
      {
        id: 101,
        sku: 'VER-GRN-VLV-2S',
        price: new Decimal('14900000.00'),
        stock: 0,
        isActive: true,
        attributeValues: [],
        media: [],
      },
      // Inactive variant is excluded from price range / counts.
      {
        id: 102,
        sku: 'VER-INACTIVE',
        price: new Decimal('999.00'),
        stock: 50,
        isActive: false,
        attributeValues: [],
        media: [],
      },
    ],
  } as unknown as Product;
}

describe('products.presenter', () => {
  it('builds a list item with price range, stock flag and thumbnail', () => {
    const item = toProductListItem(buildProduct(), 'IRT');

    expect(item.priceRange).toEqual({
      min: '14900000.00',
      max: '18500000.00',
      currency: 'IRT',
    });
    expect(item.inStock).toBe(true);
    expect(item.variantCount).toBe(2); // active variants only
    expect(item.thumbnail).toBe('https://cdn.local/main.jpg');
  });

  it('builds full detail with variant attributes and product-level media only', () => {
    const detail = toProductDetail(buildProduct(), 'IRT');

    expect(detail.variants).toHaveLength(3);
    expect(detail.media).toHaveLength(1);
    expect(detail.media[0].url).toBe('https://cdn.local/main.jpg');

    const mainVariant = detail.variants[0];
    expect(mainVariant.price).toBe('18500000.00');
    expect(mainVariant.inStock).toBe(true);
    expect(mainVariant.attributes).toEqual([
      { code: 'color', name: 'رنگ', value: 'green' },
      { code: 'material', name: 'جنس', value: 'velvet' },
    ]);

    const outOfStock = detail.variants[1];
    expect(outOfStock.inStock).toBe(false);
  });
});
