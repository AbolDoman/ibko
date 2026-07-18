import { ValueTransformer } from 'typeorm';
import Decimal from 'decimal.js';

/**
 * Maps a PostgreSQL `numeric` column to a `decimal.js` value in the domain and
 * back to a fixed-scale string on the way out.
 *
 * Money must never touch a JS `number`: `0.1 + 0.2 !== 0.3` is not acceptable
 * for prices and order totals. Keeping the value as `Decimal` in the entity and
 * serialising it explicitly (see `Money`) removes that whole class of bugs.
 */
export class DecimalTransformer implements ValueTransformer {
  constructor(private readonly scale = 2) {}

  /** Domain -> DB */
  to(value?: Decimal | string | number | null): string | null {
    if (value === null || value === undefined) {
      return null;
    }
    return new Decimal(value).toFixed(this.scale);
  }

  /** DB -> domain. `pg` returns `numeric` as a string to preserve precision. */
  from(value?: string | null): Decimal | null {
    if (value === null || value === undefined) {
      return null;
    }
    return new Decimal(value);
  }
}
