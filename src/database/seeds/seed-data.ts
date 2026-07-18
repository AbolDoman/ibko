import { MediaType } from 'src/modules/products/entities/product-media.entity';

/**
 * Declarative seed dataset. Kept separate from the seeding logic so the sample
 * catalogue is easy to read and extend without touching persistence code.
 *
 * Attribute values are stored in English lowercase because they double as the
 * machine-readable filter keys used by the products API (e.g. `?color=green`).
 * Attribute display names are in Persian, matching the store's domain.
 */

export interface AttributeSeed {
  code: string;
  name: string;
  values: string[];
}

export interface MediaSeed {
  type: MediaType;
  url: string;
  title: string;
  position: number;
}

export interface VariantSeed {
  sku: string;
  price: string;
  stock: number;
  isActive?: boolean;
  attributes: Array<{ code: string; value: string }>;
  media?: MediaSeed[];
}

export interface ProductSeed {
  name: string;
  slug: string;
  description: string;
  categorySlug: string;
  isActive?: boolean;
  media?: MediaSeed[];
  variants: VariantSeed[];
}

export const SEED_USER = {
  name: 'Store Customer',
  email: 'customer@furniture-store.local',
};

export const SEED_CATEGORIES = [
  { name: 'مبل', slug: 'sofa', description: 'انواع مبلمان راحتی و استیل' },
  { name: 'میز', slug: 'table', description: 'میز نهارخوری، جلومبلی و کنسول' },
  { name: 'صندلی', slug: 'chair', description: 'صندلی ناهارخوری و اکسنت' },
  { name: 'روشنایی', slug: 'lighting', description: 'چراغ ایستاده، رومیزی و آویز' },
];

export const SEED_ATTRIBUTES: AttributeSeed[] = [
  { code: 'color', name: 'رنگ', values: ['green', 'cream', 'gray', 'black', 'walnut'] },
  { code: 'material', name: 'جنس', values: ['velvet', 'linen', 'leather', 'wood', 'metal'] },
  { code: 'size', name: 'اندازه', values: ['two-seat', 'three-seat', 'standard'] },
];

export const SEED_PRODUCTS: ProductSeed[] = [
  {
    name: 'مبل ورونا',
    slug: 'verona-sofa',
    description: 'مبل راحتی ورونا با روکش پارچه‌ای و طراحی مدرن.',
    categorySlug: 'sofa',
    media: [
      {
        type: MediaType.IMAGE,
        url: 'https://cdn.furniture-store.local/products/verona/main.jpg',
        title: 'نمای اصلی مبل ورونا',
        position: 0,
      },
      {
        type: MediaType.VIDEO,
        url: 'https://cdn.furniture-store.local/products/verona/overview.mp4',
        title: 'ویدئوی معرفی مبل ورونا',
        position: 1,
      },
    ],
    variants: [
      {
        sku: 'VER-GRN-VLV-3S',
        price: '18500000.00',
        stock: 8,
        attributes: [
          { code: 'color', value: 'green' },
          { code: 'material', value: 'velvet' },
          { code: 'size', value: 'three-seat' },
        ],
        media: [
          {
            type: MediaType.IMAGE,
            url: 'https://cdn.furniture-store.local/products/verona/green-velvet.jpg',
            title: 'ورونا سبز مخمل',
            position: 0,
          },
        ],
      },
      {
        sku: 'VER-CRM-LIN-3S',
        price: '17200000.00',
        stock: 5,
        attributes: [
          { code: 'color', value: 'cream' },
          { code: 'material', value: 'linen' },
          { code: 'size', value: 'three-seat' },
        ],
      },
      {
        // Deliberately out of stock — required by the spec's sample data.
        sku: 'VER-GRN-VLV-2S',
        price: '14900000.00',
        stock: 0,
        attributes: [
          { code: 'color', value: 'green' },
          { code: 'material', value: 'velvet' },
          { code: 'size', value: 'two-seat' },
        ],
      },
    ],
  },
  {
    name: 'میز نهارخوری میلانو',
    slug: 'milano-dining-table',
    description: 'میز نهارخوری میلانو با پایه‌های محکم و صفحه مقاوم.',
    categorySlug: 'table',
    media: [
      {
        type: MediaType.IMAGE,
        url: 'https://cdn.furniture-store.local/products/milano/main.jpg',
        title: 'میز میلانو',
        position: 0,
      },
    ],
    variants: [
      {
        sku: 'MIL-WAL-WD-STD',
        price: '12000000.00',
        stock: 10,
        attributes: [
          { code: 'color', value: 'walnut' },
          { code: 'material', value: 'wood' },
          { code: 'size', value: 'standard' },
        ],
      },
      {
        sku: 'MIL-BLK-MTL-STD',
        price: '9800000.00',
        stock: 3,
        attributes: [
          { code: 'color', value: 'black' },
          { code: 'material', value: 'metal' },
          { code: 'size', value: 'standard' },
        ],
      },
    ],
  },
  {
    name: 'صندلی اسلو',
    slug: 'oslo-chair',
    description: 'صندلی ناهارخوری اسلو با نشیمن نرم و پایه فلزی.',
    categorySlug: 'chair',
    media: [
      {
        type: MediaType.IMAGE,
        url: 'https://cdn.furniture-store.local/products/oslo/main.jpg',
        title: 'صندلی اسلو',
        position: 0,
      },
    ],
    variants: [
      {
        sku: 'OSL-GRY-VLV',
        price: '3200000.00',
        stock: 25,
        attributes: [
          { code: 'color', value: 'gray' },
          { code: 'material', value: 'velvet' },
        ],
      },
      {
        sku: 'OSL-BLK-LTH',
        price: '3900000.00',
        stock: 12,
        attributes: [
          { code: 'color', value: 'black' },
          { code: 'material', value: 'leather' },
        ],
      },
    ],
  },
  {
    name: 'چراغ ایستاده نوردیک',
    slug: 'nordic-floor-lamp',
    description: 'چراغ ایستاده نوردیک با نور گرم و بدنه فلزی.',
    categorySlug: 'lighting',
    media: [
      {
        type: MediaType.IMAGE,
        url: 'https://cdn.furniture-store.local/products/nordic/main.jpg',
        title: 'چراغ نوردیک',
        position: 0,
      },
    ],
    variants: [
      {
        sku: 'NOR-BLK-MTL',
        price: '2500000.00',
        stock: 15,
        attributes: [
          { code: 'color', value: 'black' },
          { code: 'material', value: 'metal' },
        ],
      },
    ],
  },
  {
    name: 'صندلی اکسنت آریا',
    slug: 'aria-accent-chair',
    description: 'صندلی اکسنت آریا برای گوشه‌ی نشیمن و اتاق مطالعه.',
    categorySlug: 'chair',
    variants: [
      {
        sku: 'ARI-GRN-VLV',
        price: '4500000.00',
        stock: 7,
        attributes: [
          { code: 'color', value: 'green' },
          { code: 'material', value: 'velvet' },
        ],
      },
      {
        // Inactive variant — exercises the "only active variants" listing rule.
        sku: 'ARI-CRM-LIN',
        price: '4100000.00',
        stock: 6,
        isActive: false,
        attributes: [
          { code: 'color', value: 'cream' },
          { code: 'material', value: 'linen' },
        ],
      },
    ],
  },
];
