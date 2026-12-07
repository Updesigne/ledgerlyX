'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { bps, shortHash, usdc } from '@/lib/format';
import type { CircuitReplayResult, QuoteRec } from '@/lib/types';

export function QuoteCard({ quote, face }: { quote: QuoteRec; face: string }) {
  const [replaying, setReplaying] = useState(false);
  const [replay, setReplay] = useState<CircuitReplayResult | null>(null);
  const [replayError, setReplayError] = useState<string | null>(null);

  const runReplay = async () => {
    setReplaying(true);
    setReplay(null);
    setReplayError(null);
    try {
      setReplay(await api.replayCircuit(quote.invoiceId));
    } catch (err: any) {
      setReplayError(err?.message ?? 'Circuit replay failed');
    } finally {
      setReplaying(false);
    }
  };

  return (
    <div className="card">
      <div className="mb-2 text-sm font-semibold">Pricing breakdown</div>
      <table className="w-full text-sm"><tbody>
        <Row label="Invoice face value" value={usdc(face)} />
        <Row label="Origination fee" value={bps(quote.originationFeeBps)} />
        <Row label={`Time cost (${quote.timeCostBps} bps)`} value={bps(quote.timeCostBps)} />
        <Row label="Risk adjustment" value={(quote.riskAdjBps >= 0 ? '+' : '') + bps(quote.riskAdjBps)} />
        <Row label="Total discount" value={bps(quote.totalDiscountBps)} bold />
        <Row label="Purchase price" value={usdc(quote.purchasePrice)} bold accent />
      </tbody></table>
      <div className="mt-3 mono text-slate-500">quote {shortHash(quote.quoteHash, 12)}</div>

      {quote.tapeOut && (
        <div className="mt-4 rounded-xl border border-edge bg-slate-50/70 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-700">TapeOut circuit provenance</div>
            <button
              type="button"
              className="btn px-2 py-1 text-[11px]"
              disabled={replaying}
              onClick={() => void runReplay()}
            >
              {replaying ? 'Replaying…' : 'Replay eval'}
            </button>
          </div>
          <dl className="space-y-1 text-xs">
            <Meta k="Circuit" v={quote.tapeOut.circuitName ?? `Circuit #${quote.tapeOut.circuitId ?? '—'}`} />
            <Meta k="Processor / chain" v={`${shortHash(quote.tapeOut.processor, 10)} · ${quote.tapeOut.chainId}`} />
            <Meta k="Input bits" v={quote.tapeOut.inputsHex} />
            <Meta k="Output tier" v={quote.tapeOut.tier === undefined ? quote.tapeOut.outputsHex : `${quote.tapeOut.tier} / 7 (${quote.tapeOut.outputsHex})`} />
            <Meta k="Eval result" v={`${bps(quote.tapeOut.advanceRateBps)} advance · ${bps(quote.tapeOut.discountFeeBps)} fee`} />
            <Meta k="Netlist SHA-256" v={shortHash(quote.tapeOut.netlistSha256, 10)} />
          </dl>
          {replay && (
            <div className={`mt-2 text-xs ${replay.match ? 'text-success' : 'text-danger'}`}>
              {replay.match
                ? `Live eval matches: ${replay.outputsHex}${replay.tier === undefined ? '' : ` · tier ${replay.tier}`}`
                : `Mismatch — stored ${quote.tapeOut.outputsHex}, live ${replay.outputsHex}`}
            </div>
          )}
          {replayError && <div className="mt-2 text-xs text-danger">{replayError}</div>}
        </div>
      )}
    </div>
  );
}

function Row({ label, value, bold, accent }: { label: string; value: string; bold?: boolean; accent?: boolean }) {
  return (
    <tr className="border-b border-edge last:border-none">
      <td className="py-1.5 text-slate-600">{label}</td>
      <td className={`py-1.5 text-right font-mono ${accent ? 'text-accent' : ''} ${bold ? 'font-semibold' : ''}`}>{value}</td>
    </tr>
  );
}

function Meta({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-slate-500">{k}</dt>
      <dd className="max-w-[70%] break-all text-right font-mono text-slate-700">{v}</dd>
    </div>
  );
}
