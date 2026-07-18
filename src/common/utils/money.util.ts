import Decimal from 'decimal.js';

/**
 * Thin, intention-revealing helpers around `decimal.js` for money math.
 * Centralising these keeps rounding and scale consistent across the app.
 */
export const MONEY_SCALE = 2;

export function toMoney(value: Decimal | string | number): Decimal {
  return new Decimal(value);
}

export function multiplyMoney(price: Decimal | string, quantity: number): Decimal {
  return new Decimal(price).mul(quantity);
}

export function sumMoney(values: Array<Decimal | string>): Decimal {
  return values.reduce<Decimal>((acc, value) => acc.plus(value), new Decimal(0));
}

/** Canonical string form used in API responses, e.g. "1500000.00". */
export function formatMoney(value: Decimal | string | number): string {
  return new Decimal(value).toFixed(MONEY_SCALE);
}
