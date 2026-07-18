import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository, SelectQueryBuilder } from 'typeorm';
import { AppConfig } from 'src/config/configuration';
import { PaginatedResponse } from 'src/common/dto/paginated-response.dto';
import { Product } from './entities/product.entity';
import { ProductVariant } from './entities/product-variant.entity';
import { ProductQueryDto } from './dto/product-query.dto';
import { AttributeFilterMap } from './decorators/attribute-filters.decorator';
import { toProductDetail, toProductListItem } from './products.presenter';

/**
 * Relations needed to render a full product (detail and list share the same
 * loading graph — a page holds 20 items, so this stays cheap).
 */
const PRODUCT_RELATIONS = {
  category: true,
  media: true,
  variants: {
    attributeValues: { attribute: true },
    media: true,
  },
} as const;

@Injectable()
export class ProductsService {
  private readonly currency: string;

  constructor(
    @InjectRepository(Product)
    private readonly productRepository: Repository<Product>,
    configService: ConfigService,
  ) {
    this.currency = configService.getOrThrow<AppConfig>('app').defaultCurrency;
  }

  async findAll(query: ProductQueryDto, attributeFilters: AttributeFilterMap) {
    // 1) Resolve the page of matching product ids in the requested order.
    //    Filtering happens at the variant level via EXISTS, so each product is
    //    counted once and offset/limit pagination stays correct.
    const baseQuery = this.buildFilteredQuery(query, attributeFilters);
    const total = await baseQuery.clone().getCount();

    const orderedIds = await this.selectOrderedIds(baseQuery, query);
    if (orderedIds.length === 0) {
      return new PaginatedResponse([], total, query.page, query.limit);
    }

    // 2) Hydrate the full graph for just those ids, then restore the DB order.
    const products = await this.productRepository.find({
      where: { id: In(orderedIds) },
      relations: PRODUCT_RELATIONS,
    });
    const byId = new Map(products.map((p) => [p.id, p]));
    const ordered = orderedIds
      .map((id) => byId.get(id))
      .filter((p): p is Product => p !== undefined);

    const items = ordered.map((product) => toProductListItem(product, this.currency));
    return new PaginatedResponse(items, total, query.page, query.limit);
  }

  async findOne(id: number) {
    const product = await this.productRepository.findOne({
      where: { id },
      relations: PRODUCT_RELATIONS,
    });
    if (!product || !product.isActive) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    return toProductDetail(product, this.currency);
  }

  /**
   * Builds the WHERE side of the listing query. Every product returned is
   * active and has at least one active variant that satisfies all variant-level
   * filters (price, stock, dynamic attributes) simultaneously.
   */
  private buildFilteredQuery(
    query: ProductQueryDto,
    attributeFilters: AttributeFilterMap,
  ): SelectQueryBuilder<Product> {
    const qb = this.productRepository
      .createQueryBuilder('product')
      .leftJoin('product.category', 'category')
      .where('product.is_active = true');

    if (query.category) {
      qb.andWhere('category.slug = :categorySlug', { categorySlug: query.category });
    }

    // Correlated EXISTS: a matching, active variant must exist for the product.
    // Parameters are collected and bound on the outer builder explicitly, since
    // a sub-query builder does not share the parent's parameter map.
    const params: Record<string, unknown> = {};

    qb.andWhere((sub) => {
      const variantQuery = sub
        .subQuery()
        .select('1')
        .from(ProductVariant, 'variant')
        .where('variant.product_id = product.id')
        .andWhere('variant.is_active = true');

      if (query.min_price !== undefined) {
        variantQuery.andWhere('variant.price >= :minPrice');
        params.minPrice = query.min_price;
      }
      if (query.max_price !== undefined) {
        variantQuery.andWhere('variant.price <= :maxPrice');
        params.maxPrice = query.max_price;
      }
      if (query.inStockOnly) {
        variantQuery.andWhere('variant.stock > 0');
      }

      Object.entries(attributeFilters).forEach(([code, value], index) => {
        variantQuery.andWhere(
          `EXISTS (
             SELECT 1 FROM variant_attribute_values vav_${index}
             INNER JOIN attribute_values av_${index} ON av_${index}.id = vav_${index}.attribute_value_id
             INNER JOIN attributes attr_${index} ON attr_${index}.id = av_${index}.attribute_id
             WHERE vav_${index}.variant_id = variant.id
               AND attr_${index}.code = :attrCode_${index}
               AND av_${index}.value = :attrValue_${index}
           )`,
        );
        params[`attrCode_${index}`] = code;
        params[`attrValue_${index}`] = value;
      });

      return `EXISTS ${variantQuery.getQuery()}`;
    });

    qb.setParameters(params);
    return qb;
  }

  private async selectOrderedIds(
    baseQuery: SelectQueryBuilder<Product>,
    query: ProductQueryDto,
  ): Promise<number[]> {
    const idQuery = baseQuery.clone().select('product.id', 'id');
    const direction = query.order.toUpperCase() as 'ASC' | 'DESC';

    if (query.sort === 'price') {
      idQuery
        .addSelect(
          (sub) =>
            sub
              .select('MIN(pv.price)')
              .from(ProductVariant, 'pv')
              .where('pv.product_id = product.id')
              .andWhere('pv.is_active = true'),
          'min_price',
        )
        .orderBy('min_price', direction);
    } else {
      idQuery.orderBy('product.created_at', direction);
    }

    const rows = await idQuery
      .addOrderBy('product.id', 'ASC')
      .offset(query.skip)
      .limit(query.limit)
      .getRawMany<{ id: number }>();

    return rows.map((row) => row.id);
  }
}
