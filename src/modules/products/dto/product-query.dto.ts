import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBooleanString, IsIn, IsOptional, IsString, Min } from 'class-validator';
import { PaginationQueryDto } from 'src/common/dto/pagination-query.dto';

export const PRODUCT_SORT_FIELDS = ['price', 'created_at'] as const;
export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number];

export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];

// snake_case names to match the spec's query contract. Dynamic attribute
// filters (?color=green) are handled by the AttributeFilters decorator, not here.
export class ProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Category slug, e.g. "sofa"' })
  @IsString()
  @IsOptional()
  category?: string;

  @ApiPropertyOptional({ description: 'Minimum variant price (inclusive)' })
  @Type(() => Number)
  @Min(0)
  @IsOptional()
  min_price?: number;

  @ApiPropertyOptional({ description: 'Maximum variant price (inclusive)' })
  @Type(() => Number)
  @Min(0)
  @IsOptional()
  max_price?: number;

  @ApiPropertyOptional({
    description: 'When "true", only products with at least one in-stock variant',
  })
  @IsBooleanString()
  @IsOptional()
  in_stock?: string;

  @ApiPropertyOptional({ enum: PRODUCT_SORT_FIELDS, default: 'created_at' })
  @IsIn(PRODUCT_SORT_FIELDS)
  @IsOptional()
  sort: ProductSortField = 'created_at';

  @ApiPropertyOptional({ enum: SORT_ORDERS, default: 'desc' })
  @Transform(({ value }) => (typeof value === 'string' ? value.toLowerCase() : value))
  @IsIn(SORT_ORDERS)
  @IsOptional()
  order: SortOrder = 'desc';

  get inStockOnly(): boolean {
    return this.in_stock === 'true';
  }
}
