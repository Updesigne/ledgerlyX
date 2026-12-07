'use client';
import { useState } from 'react';
import { signTypedData, submitPrepared } from '@/lib/evm';
import { api } from '@/lib/api';
import { useWallet } from './WalletProvider';
import { useTxTracker } from './TxTrackerContext';
import type { PreparedAccept, PreparedBatch, PreparedCall } from '@/lib/types';

interface Props {
  label: string;
  onPrepare: () => Promise<PreparedBatch | PreparedCall | PreparedAccept>;
  onSuccess?: (txHash: string) => void | Promise<void>;
  variant?: 'primary' | 'danger' | 'default';
  className?: string;
  disabled?: boolean;
  title?: string;
}

export function TxButton({ label, onPrepare, onSuccess, variant = 'primary', className = '', disabled, title }: Props) {
  const { wallet, accountId } = useWallet();
  const { addTx } = useTxTracker();
  const [busy, setBusy] = useState(false);
  const [busyText, setBusyText] = useState('Signing…');
  const [successText, setSuccessText] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const handle = async () => {
    if (!wallet || !accountId) { setErr('Connect a wallet first'); return; }
    try {
      setBusy(true); setErr(null); setSuccessText(null);
      setBusyText('Preparing…');
      let prepared = await onPrepare();

      if ('typedData' in prepared && prepared.typedData) {
        setBusyText('Sign acceptance in wallet…');
        const signature = await signTypedData(prepared.typedData as any, accountId);
        const invoiceId = String((prepared.typedData as any).message.invoiceId);
        setBusyText('Preparing acceptance tx…');
        prepared = await api.prepareAcceptTx(invoiceId, signature);
      }

      setBusyText('Confirm in wallet…');
      const txHash = await submitPrepared(prepared as PreparedBatch | PreparedCall, accountId);
      setBusyText('Ingesting on-chain…');
      await api.ingest(txHash, accountId);
      addTx({
        txHash,
        description: label,
        source: 'wallet',
        status: 'confirmed',
      });
      setSuccessText('Completed ✓');
      setTimeout(() => setSuccessText(null), 3500);
      if (onSuccess) await onSuccess(txHash);
    } catch (e: any) {
      console.error(e);
      setErr(e?.code === 4001 ? 'Request rejected in wallet' : (e?.message ?? String(e)));
    } finally {
      setBusy(false);
    }
  };

  const isComplete = Boolean(successText);
  const cls = isComplete
    ? 'btn border-emerald-300 bg-emerald-50 text-emerald-700 opacity-90 cursor-not-allowed font-semibold'
    : busy
    ? 'btn border-slate-300 bg-slate-100 text-slate-500 opacity-80 cursor-wait'
    : variant === 'danger'
    ? 'btn btn-danger'
    : variant === 'primary'
    ? 'btn btn-primary'
    : 'btn';

  return (
    <div>
      <button
        className={`${cls} ${className}`}
        onClick={handle}
        disabled={busy || disabled || isComplete}
        title={title}
      >
        {busy ? (
          <span className="inline-flex items-center gap-1.5">
            <svg className="animate-spin h-3.5 w-3.5 text-current" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
            </svg>
            {busyText}
          </span>
        ) : isComplete ? (
          successText
        ) : (
          label
        )}
      </button>
      {err && <div className="mt-1 text-xs text-danger">{err}</div>}
    </div>
  );
}
