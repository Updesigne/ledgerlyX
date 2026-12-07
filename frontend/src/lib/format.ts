export const DECIMALS = 6;
const FACTOR = 10n ** BigInt(DECIMALS);

export function toRaw(display: string | number): string {
  const s = String(display).trim();
  if (!s) return '0';
  const [whole, frac = ''] = s.split('.');
  const wholePart = (whole || '0').replace(/[^0-9]/g, '') || '0';
  const fracPadded = (frac + '0'.repeat(DECIMALS)).slice(0, DECIMALS);
  return (BigInt(wholePart) * FACTOR + BigInt(fracPadded || '0')).toString();
}

export function fromRaw(raw: string | bigint, dp = 2): string {
  const n = BigInt(raw.toString());
  const whole = n / FACTOR;
  const frac = n % FACTOR;
  if (dp === 0) return whole.toString();
  const fracPadded = frac.toString().padStart(DECIMALS, '0').slice(0, dp);
  return `${whole.toString()}.${fracPadded}`;
}

export const usdc = (raw: string | bigint) => `${fromRaw(raw, 2)} USDC`;
export const bps = (n: number) => `${(n / 100).toFixed(2)}%`;
export const shortHash = (h: string | undefined | null, n = 8) =>
  !h ? '—' : h.length > n * 2 ? `${h.slice(0, n)}…${h.slice(-n)}` : h;
export const shortAccount = (a: string | undefined | null) =>
  !a ? '—' : a.length > 20 ? `${a.slice(0, 10)}…${a.slice(-6)}` : a;

type CapitalAccountLike = {
  available?: string | bigint;
  reserved?: string | bigint;
  deployed?: string | bigint;
  policy?: {
    maxPoSize?: string;
    maxInvoiceSize?: string;
    maxTenorDays?: number;
    maxPerOpportunityBps?: number;
  };
};

/** The contract returns a zeroed struct for unknown addresses, so a capital
 * account only exists if it has capital or a non-zero policy. */
export function hasCapitalAccount(acct?: CapitalAccountLike | null): boolean {
  if (!acct) return false;
  const capital =
    BigInt(acct.available ?? '0') +
    BigInt(acct.reserved ?? '0') +
    BigInt(acct.deployed ?? '0');
  if (capital > 0n) return true;
  const policy = acct.policy ?? {};
  return (
    BigInt(policy.maxPoSize ?? '0') > 0n ||
    BigInt(policy.maxInvoiceSize ?? '0') > 0n ||
    Number(policy.maxTenorDays ?? 0) > 0 ||
    Number(policy.maxPerOpportunityBps ?? 0) > 0
  );
}

export const dateToTs = (d: string) => Math.floor(new Date(d).getTime() / 1000);
export const nowTs = () => Math.floor(Date.now() / 1000);
export const daysFromNow = (days: number) => nowTs() + days * 86400;
