'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api';
import { bps, shortHash, usdc } from '@/lib/format';
import type { CircuitPreview, TapeOutCircuitInfo } from '@/lib/types';

const TAPE_OUT_TX =
  '0xed5524d860b20b11fef7f3721bb45abb0f19fb85de031bb70edaad04707f8389';
const TAPE_OUT_TX_URL = `https://web3.okx.com/explorer/xlayer/tx/${TAPE_OUT_TX}`;
const KNOWN_PROCESSOR = '0x12FA3aF78B22E9AC3f0afc5D2bf907601a1cA725';

/**
 * Read-only proof panel for the live TapeOut pricing circuit.
 *
 * The circuit metadata is fetched from the processor itself, and the preview
 * re-runs eval() on X Layer mainnet with the draft invoice's buckets. Nothing
 * here signs or submits a transaction; the real quote is still derived by the
 * backend and enforced on-chain by LedgerlyCore's oracle signature.
 */
export function CircuitProofCard({
  faceValue,
  durationDays,
  buyerTier = 0,
}: {
  /** Raw 6-decimal face value from the invoice form. */
  faceValue: string;
  durationDays: number;
  buyerTier?: number;
}) {
  const [info, setInfo] = useState<TapeOutCircuitInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [preview, setPreview] = useState<CircuitPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getCircuitInfo()
      .then((next) => {
        if (cancelled) return;
        setInfo(next);
        setInfoError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setInfoError(err?.message ?? 'Circuit lookup failed');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const previewable = useMemo(() => {
    if (!/^\d+$/.test(faceValue)) return false;
    try {
      return BigInt(faceValue) > 0n;
    } catch {
      return false;
    }
  }, [faceValue]);

  useEffect(() => {
    if (!previewable || durationDays < 1 || durationDays > 365) {
      setPreview(null);
      setPreviewing(false);
      return;
    }

    let cancelled = false;
    setPreviewing(true);
    const timer = setTimeout(() => {
      api
        .previewCircuit({ faceValue, durationDays, buyerTier })
        .then((next) => {
          if (cancelled) return;
          setPreview(next);
          setPreviewError(null);
        })
        .catch((err) => {
          if (cancelled) return;
          setPreview(null);
          setPreviewError(err?.message ?? 'Circuit preview failed');
        })
        .finally(() => {
          if (!cancelled) setPreviewing(false);
        });
    }, 450);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [faceValue, durationDays, buyerTier, previewable]);

  const verification = !info
    ? { label: 'Reading on-chain', className: 'border-edge bg-white text-slate-500' }
    : info.netlistVerified
      ? { label: 'Netlist verified', className: 'border-success-border bg-success-subtle text-emerald-700' }
      : { label: 'Hash mismatch', className: 'border-danger-border bg-danger-subtle text-red-600' };

  return (
    <aside className="card space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-600">
              Live on X Layer mainnet
            </span>
          </div>
          <h2 className="mt-1.5 text-sm font-semibold text-slate-900">
            {info?.circuitName ?? 'Ledgerly TierLogic v1'}
          </h2>
          <div className="mt-0.5 text-xs text-slate-500">
            Circuit #{info?.circuitId ?? 2} · chain {info?.chainId ?? 196}
          </div>
        </div>
        <span className={`pill shrink-0 text-[10px] ${verification.className}`}>
          {verification.label}
        </span>
      </div>

      <div className="grid grid-cols-4 gap-2 text-center">
        <ShapeStat label="Inputs" value={info?.nIn ?? 6} />
        <ShapeStat label="Outputs" value={info?.nOut ?? 3} />
        <ShapeStat label="State" value={info?.nState ?? 0} />
        <ShapeStat label="NAND" value={info?.gateCount ?? 30} />
      </div>

      <div className="rounded-xl border border-edge bg-slate-50/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Live invoice preview
          </div>
          {previewing && <span className="mono text-[10px] text-slate-400">evaluating…</span>}
        </div>

        {previewError ? (
          <div className="mt-2 text-xs text-danger">{previewError}</div>
        ) : preview ? (
          <>
            <div className="mt-2 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">Face value / tenor</span>
              <span className="mono text-slate-700">
                {usdc(preview.faceValue)} · {preview.durationDays}d
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">eval() input → output</span>
              <span className="mono text-slate-700">
                {preview.inputsHex} → {preview.outputsHex}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">Circuit tier</span>
              <span className="pill border-indigo-200 bg-indigo-50 text-indigo-700">
                {preview.tier} / 7
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <PreviewStat label="Advance" value={bps(preview.advanceRateBps)} />
              <PreviewStat label="Fee" value={bps(preview.discountFeeBps)} />
              <PreviewStat label="Purchase" value={usdc(preview.purchasePrice)} />
            </div>

            <div className="mono mt-3 rounded-lg border border-edge bg-white px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
              tier = min(7, {preview.amountBucket} + {preview.daysBucket} + {preview.buyerTier}) ={' '}
              {preview.tier}
            </div>
            {preview.buyerTierSource === 'default' && (
              <div className="mt-1.5 text-[10px] text-slate-400">
                Buyer status defaults to 0 here; the operator quote reads the debtor&apos;s on-chain tier.
              </div>
            )}
          </>
        ) : (
          <div className="mt-2 text-xs text-slate-500">
            {previewable
              ? 'Waiting for the circuit evaluation…'
              : 'Enter a face value to preview pricing.'}
          </div>
        )}
      </div>

      <div>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-2 text-left"
          onClick={() => setShowDetails((value) => !value)}
        >
          <span className="text-xs font-semibold text-slate-700">
            How this circuit prices the invoice
          </span>
          <span className="text-[10px] font-medium text-slate-400">
            {showDetails ? 'Hide' : 'Explain'}
          </span>
        </button>

        {showDetails && (
          <div className="mt-2 space-y-2 text-xs leading-relaxed text-slate-600">
            <p>
              Six input bits encode the invoice:{' '}
              <span className="mono text-slate-700">amount bucket [1:0]</span>,{' '}
              <span className="mono text-slate-700">tenor bucket [3:2]</span> and{' '}
              <span className="mono text-slate-700">buyer status [5:4]</span>. Three output bits
              return a tier from 0 to 7.
            </p>
            <p>
              The circuit is a real 30-NAND implementation of{' '}
              <span className="mono text-slate-700">
                tier = min(7, amountBucket + daysBucket + buyerStatus)
              </span>
              . Two 9-NAND full adders sum the buckets, a 5-NAND half adder folds the carry, and
              the final carry saturates totals above 7.
            </p>
            <p>
              Higher tiers advance more of the face value and charge a smaller discount fee. The
              backend maps the returned tier to both numbers, the oracle signs those quote fields,
              and <span className="mono text-slate-700">LedgerlyCore</span> enforces the oracle
              signature. The circuit call is read-only; execution and quote derivation happen in
              the backend, not in the Solidity contract.
            </p>
          </div>
        )}
      </div>

      <div className="space-y-1.5 border-t border-edge pt-3">
        <ProofRow
          label="Processor"
          value={shortHash(info?.processor ?? KNOWN_PROCESSOR, 10)}
        />
        <ProofRow label="Netlist SHA-256" value={shortHash(info?.netlistSha256, 10)} />
        <a
          href={TAPE_OUT_TX_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-medium text-accent transition-colors hover:text-accent-hover"
        >
          Tape-out tx {shortHash(TAPE_OUT_TX, 8)}
          <span aria-hidden="true">↗</span>
        </a>
        {infoError && <div className="text-[11px] text-danger">{infoError}</div>}
      </div>
    </aside>
  );
}

function ShapeStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-edge bg-white/80 px-2 py-2">
      <div className="font-mono text-sm font-semibold text-slate-900">{value}</div>
      <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </div>
    </div>
  );
}

function PreviewStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-edge bg-white px-2 py-1.5">
      <div className="font-mono text-[11px] font-semibold text-slate-800">{value}</div>
      <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </div>
    </div>
  );
}

function ProofRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 text-[11px]">
      <span className="text-slate-500">{label}</span>
      <span className="mono text-slate-600">{value}</span>
    </div>
  );
}
