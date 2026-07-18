import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

/**
 * Reserved query keys that have dedicated meaning and must NOT be treated as
 * dynamic attribute filters.
 */
const RESERVED_KEYS = new Set([
  'page',
  'limit',
  'category',
  'min_price',
  'max_price',
  'in_stock',
  'sort',
  'order',
]);

export type AttributeFilterMap = Record<string, string>;

/**
 * Extracts dynamic attribute filters from the query string — every key that is
 * not a reserved one is interpreted as `attributeCode=value`, e.g.
 * `?color=green&material=velvet`. This is what lets the catalogue gain new
 * filterable attributes with zero code changes.
 */
export const AttributeFilters = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AttributeFilterMap => {
    const request = ctx.switchToHttp().getRequest<Request>();
    const query = request.query as Record<string, unknown>;
    const filters: AttributeFilterMap = {};

    for (const [key, rawValue] of Object.entries(query)) {
      if (RESERVED_KEYS.has(key)) {
        continue;
      }
      // Take the first value if the param was repeated (?color=a&color=b).
      const value = Array.isArray(rawValue) ? rawValue[0] : rawValue;
      if (typeof value === 'string' && value.trim().length > 0) {
        filters[key] = value.trim();
      }
    }

    return filters;
  },
);
