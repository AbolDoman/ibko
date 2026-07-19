import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

// Keys with a dedicated meaning; everything else is a dynamic attribute filter.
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

// Reads ?color=green&material=velvet into { color: 'green', material: 'velvet' }.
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
