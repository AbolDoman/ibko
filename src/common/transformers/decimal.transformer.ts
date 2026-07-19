import { ValueTransformer } from 'typeorm';
import Decimal from 'decimal.js';

// Maps a numeric column to Decimal so money never goes through a JS number.
export class DecimalTransformer implements ValueTransformer {
  constructor(private readonly scale = 2) {}

  to(value?: Decimal | string | number | null): string | null {
    if (value === null || value === undefined) {
      return null;
    }
    return new Decimal(value).toFixed(this.scale);
  }

  // pg returns numeric as a string to keep precision.
  from(value?: string | null): Decimal | null {
    if (value === null || value === undefined) {
      return null;
    }
    return new Decimal(value);
  }
}
