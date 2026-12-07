import { HttpError } from '../middleware/error.js';

export function computeProRata(
  investors: { investor: string; amount: string }[],
  target: bigint,
): { investor: string; amount: string }[] {
  const totalAvail = investors.reduce((s, i) => s + BigInt(i.amount), 0n);
  if (totalAvail < target) throw new HttpError(400, 'Insufficient eligible capital');
  const out: { investor: string; amount: string }[] = [];
  let remaining = target;
  for (const inv of investors) {
    if (remaining === 0n) break;
    const share = (BigInt(inv.amount) * target) / totalAvail;
    const take = share > remaining ? remaining : share;
    if (take > 0n) {
      out.push({ investor: inv.investor, amount: take.toString() });
      remaining -= take;
    }
  }
  if (remaining > 0n && out.length) {
    out[0].amount = (BigInt(out[0].amount) + remaining).toString();
  }
  return out;
}