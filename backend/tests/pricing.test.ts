import { describe, it, expect } from 'vitest';
import { computeQuote } from '../src/services/pricing.js';

describe('pricing', () => {
  const FACE = 10_000n * 10n ** 24n;

  it('Tier 1 at 60 days: 4% fee + 6%-1% pro-rata', () => {
    const r = computeQuote(FACE, 60, 0);
    expect(r.originationFeeBps).toBe(400);
    expect(r.annualRateBps).toBe(500);
    const expectedTime = Math.floor((500 * 60) / 365); // 82 bps
    expect(r.timeCostBps).toBe(expectedTime);
    expect(r.totalDiscountBps).toBe(400 + expectedTime);
  });

  it('Tier 2 at 90 days: 4% + 7% pro-rata', () => {
    const r = computeQuote(FACE, 90, 1);
    expect(r.originationFeeBps).toBe(400);
    expect(r.annualRateBps).toBe(700);
    const expectedTime = Math.floor((700 * 90) / 365); // 172 bps
    expect(r.timeCostBps).toBe(expectedTime);
    expect(r.totalDiscountBps).toBe(400 + expectedTime);
  });

  it('Tier 3 at 365 days: 4% + 9%', () => {
    const r = computeQuote(FACE, 365, 2);
    expect(r.originationFeeBps).toBe(400);
    expect(r.annualRateBps).toBe(900);
    expect(r.timeCostBps).toBe(900);
    expect(r.totalDiscountBps).toBe(1300);
  });

  it('rejects duration outside 1..365', () => {
    expect(() => computeQuote(FACE, 0, 1)).toThrow();
    expect(() => computeQuote(FACE, 366, 1)).toThrow();
  });

  it('purchase price is always < face value', () => {
    for (const t of [0, 1, 2] as const) {
      for (const d of [30, 90, 180, 365]) {
        const r = computeQuote(FACE, d, t);
        expect(BigInt(r.purchasePrice)).toBeLessThan(FACE);
      }
    }
  });
});
