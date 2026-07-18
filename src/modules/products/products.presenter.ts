import { formatMoney } from 'src/common/utils/money.util';
import { Product } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { ProductMedia } from './entities/product-media.entity';

/**
 * Pure mapping functions from entities to API response shapes. Keeping this out
 * of the service keeps the service focused on data access and business rules,
 * and keeps money serialisation (Decimal -> fixed string) in exactly one place.
 */

function mapMedia(media: ProductMedia[]) {
  return [...media]
    .filter((m) => m.isActive)
    .sort((a, b) => a.position - b.position)
    .map((m) => ({
      id: m.id,
      type: m.type,
      url: m.url,
      title: m.title,
      position: m.position,
    }));
}

function mapVariantAttributes(variant: ProductVariant) {
  return (variant.attributeValues ?? []).map((value) => ({
    code: value.attribute?.code,
    name: value.attribute?.name,
    value: value.value,
  }));
}

export function toVariantDetail(variant: ProductVariant, currency: string) {
  return {
    id: variant.id,
    sku: variant.sku,
    price: formatMoney(variant.price),
    currency,
    stock: variant.stock,
    isActive: variant.isActive,
    inStock: variant.isActive && variant.stock > 0,
    attributes: mapVariantAttributes(variant),
    media: mapMedia(variant.media ?? []),
  };
}

export function toProductDetail(product: Product, currency: string) {
  const activeVariants = (product.variants ?? []).filter((v) => v.isActive);
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    isActive: product.isActive,
    category: product.category
      ? { id: product.category.id, name: product.category.name, slug: product.category.slug }
      : null,
    priceRange: buildPriceRange(activeVariants, currency),
    inStock: activeVariants.some((v) => v.stock > 0),
    media: mapMedia((product.media ?? []).filter((m) => m.variantId === null)),
    variants: (product.variants ?? []).map((v) => toVariantDetail(v, currency)),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export function toProductListItem(product: Product, currency: string) {
  const activeVariants = (product.variants ?? []).filter((v) => v.isActive);
  const productMedia = (product.media ?? []).filter((m) => m.variantId === null);
  const thumbnail = mapMedia(productMedia)[0]?.url ?? null;

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    category: product.category
      ? { id: product.category.id, name: product.category.name, slug: product.category.slug }
      : null,
    priceRange: buildPriceRange(activeVariants, currency),
    inStock: activeVariants.some((v) => v.stock > 0),
    variantCount: activeVariants.length,
    thumbnail,
  };
}

function buildPriceRange(variants: ProductVariant[], currency: string) {
  if (variants.length === 0) {
    return null;
  }
  const prices = variants.map((v) => v.price);
  const min = prices.reduce((acc, p) => (p.lessThan(acc) ? p : acc), prices[0]);
  const max = prices.reduce((acc, p) => (p.greaterThan(acc) ? p : acc), prices[0]);
  return { min: formatMoney(min), max: formatMoney(max), currency };
}
