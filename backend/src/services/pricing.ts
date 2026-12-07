export type DebtorTier = 0 | 1 | 2;

const BASE_ANNUAL_RATE_BPS = 600;
const ORIGINATION_FEE_BPS = 400;
const TIER_ADJUSTMENT_BPS: Record<DebtorTier, number> = { 0: -100, 1: 100, 2: 300 };

export interface PricingResult {
  durationDays: number;
  originationFeeBps: number;
  annualRateBps: number;
  riskAdjBps: number;
  timeCostBps: number;
  totalDiscountBps: number;
  purchasePrice: string;
  discountAmount: string;
}

/** Values produced by the TapeOut circuit before they are shaped into a quote. */
export interface CircuitPricing {
  advanceRateBps: number;
  discountFeeBps: number;
  riskAdjBps: number;
  purchasePrice: string;
}

export const CIRCUIT_BASE_ANNUAL_RATE_BPS = 600;
export const CIRCUIT_BASE_ADVANCE_BPS = 8_500;

export function computeQuote(
  faceValue: bigint,
  durationDays: number,
  tier: DebtorTier,
): PricingResult {
  if (durationDays < 1 || durationDays > 365) {
    throw new Error('durationDays must be 1..365');
  }
  if (faceValue <= 0n) throw new Error('faceValue must be > 0');

  const riskAdj = TIER_ADJUSTMENT_BPS[tier];
  const annualRate = BASE_ANNUAL_RATE_BPS + riskAdj;
  const timeCostBps = Math.floor((annualRate * durationDays) / 365);
  const totalDiscountBps = ORIGINATION_FEE_BPS + timeCostBps;
  if (totalDiscountBps >= 10_000) throw new Error('Discount would exceed face value');

  const discountAmount = (faceValue * BigInt(totalDiscountBps)) / 10_000n;
  const purchasePrice = faceValue - discountAmount;

  return {
    durationDays,
    originationFeeBps: ORIGINATION_FEE_BPS,
    annualRateBps: annualRate,
    riskAdjBps: riskAdj,
    timeCostBps,
    totalDiscountBps,
    purchasePrice: purchasePrice.toString(),
    discountAmount: discountAmount.toString(),
  };
}

/**
 * Turn circuit-derived underwriting values into the quote fields that are
 * signed by the oracle and recorded on LedgerlyCore.
 */
export function computeQuoteFromCircuit(
  faceValue: bigint,
  durationDays: number,
  circuit: CircuitPricing,
): PricingResult {
  if (durationDays < 1 || durationDays > 365) {
    throw new Error('durationDays must be 1..365');
  }
  if (faceValue <= 0n) throw new Error('faceValue must be > 0');

  const price = BigInt(circuit.purchasePrice);
  if (price <= 0n || price >= faceValue) {
    throw new Error('Circuit purchase price must be between 0 and face value');
  }

  const discountAmount = faceValue - price;
  const totalDiscountBps = Number((discountAmount * 10_000n) / faceValue);

  return {
    durationDays,
    originationFeeBps: circuit.discountFeeBps,
    annualRateBps: CIRCUIT_BASE_ANNUAL_RATE_BPS,
    riskAdjBps: circuit.riskAdjBps,
    timeCostBps: 0,
    totalDiscountBps,
    purchasePrice: price.toString(),
    discountAmount: discountAmount.toString(),
  };
}
