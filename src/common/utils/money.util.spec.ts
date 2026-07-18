import Decimal from 'decimal.js';
import { formatMoney, multiplyMoney, sumMoney } from './money.util';

describe('money.util', () => {
  it('multiplies a price by a quantity without floating-point drift', () => {
    // 0.1 * 3 would be 0.30000000000000004 with native numbers.
    expect(multiplyMoney('0.10', 3).toString()).toBe('0.3');
    expect(multiplyMoney('18500000.00', 2).toString()).toBe('37000000');
  });

  it('sums a list of money values exactly', () => {
    const total = sumMoney(['17200000.00', '3200000.00', new Decimal('9800000.00')]);
    expect(total.toString()).toBe('30200000');
  });

  it('formats to a fixed 2-decimal string for API responses', () => {
    expect(formatMoney('37000000')).toBe('37000000.00');
    expect(formatMoney(new Decimal('0.3'))).toBe('0.30');
  });
});
