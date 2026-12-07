'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useWallet } from '@/components/WalletProvider';
import { TxButton } from '@/components/TxButton';
import { PathBadge } from '@/components/PathBadge';
import { usdc, shortHash } from '@/lib/format';
import type { InvoiceRec } from '@/lib/types';

export default function BuyerInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const { accountId } = useWallet();
  const [invoice, setInvoice] = useState<InvoiceRec | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setErr(null);
      setInvoice(await api.getInvoice(id));
    } catch (e: any) {
      setErr(e.message);
    }
  }, [id]);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 4000);
    return () => clearInterval(t);
  }, [refresh]);

  if (err) return <div className="card text-danger max-w-xl mx-auto">{err}</div>;
  if (!invoice) return <div className="card max-w-xl mx-auto text-slate-500 py-8 text-center text-sm">Loading invoice…</div>;
  const isDebtor = accountId?.toLowerCase() === invoice.debtor?.toLowerCase();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Invoice {invoice.id}</h1>
          <div className="mt-1 flex items-center gap-2">
            <PathBadge type={invoice.acquisitionType} />
            <span className="pill font-mono uppercase text-[10px] tracking-wide">{invoice.status}</span>
          </div>
        </div>
        <Link href="/buyer" className="btn text-xs px-3 py-1.5">
          ← Back to Hub
        </Link>
      </div>

      {/* Invoice Overview Card */}
      <div className="card space-y-3">
        <div className="border-b border-edge/60 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">Commercial Summary</h2>
          <p className="text-[11px] text-slate-500">Verified trade obligation details recorded on X Layer.</p>
        </div>
        <dl className="space-y-2 text-xs">
          <Row k="Supplier" v={shortHash(invoice.supplier)} />
          <Row k="Debtor (Buyer)" v={shortHash(invoice.debtor)} />
          <Row k="Face Value" v={usdc(invoice.faceValue)} isBold />
          <Row k="Payment Tenor" v={`${invoice.durationDays} days from delivery`} />
        </dl>
      </div>

      {/* Buyer Action Panel */}
      {isDebtor ? (
        <div className="card space-y-4 border-slate-300 shadow-md">
          <div className="border-b border-edge/60 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">Debtor Actions</h2>
            <p className="text-[11px] text-slate-500">Confirm commercial delivery or execute repayment.</p>
          </div>

          {invoice.status === 'Submitted' && invoice.acquisitionType === 'direct' && (
            <div className="space-y-2">
              <p className="text-xs text-slate-600">The supplier submitted this direct invoice. Confirm it to allow operator verification.</p>
              <TxButton
                label="Confirm Invoice"
                onPrepare={() => api.prepareConfirmInvoice(id)}
                onSuccess={refresh}
                className="btn-primary text-xs px-5 py-2"
              />
            </div>
          )}

          {invoice.status === 'Accepted' && (
            <div className="space-y-2">
              <p className="text-xs text-slate-600">Supplier has accepted the quote. Acknowledge the notice of assignment to proceed to acquisition.</p>
              <TxButton
                label="Acknowledge Notice of Assignment"
                onPrepare={() => api.prepareAcknowledge(id, accountId ?? undefined)}
                onSuccess={refresh}
                className="btn-primary text-xs px-5 py-2"
              />
            </div>
          )}

          {(invoice.status === 'AcquisitionActive' || invoice.status === 'CollectionPartial') && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                This invoice has been acquired by investors. Settle the obligation with Mock USDC to distribute pro-rata returns.
              </p>
              <TxButton
                label={`Pay ${usdc(invoice.faceValue)}`}
                onPrepare={() => api.preparePayment(id)}
                onSuccess={refresh}
                className="btn-primary text-xs px-5 py-2"
              />
            </div>
          )}

          {invoice.status === 'Settled' && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50/80 p-3.5 border border-emerald-200/70 text-xs font-semibold text-emerald-800">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-600 text-white text-[11px]">✓</span>
              Trade Obligation Fully Settled & Reconciled On-Chain.
            </div>
          )}
        </div>
      ) : (
        <div className="card text-xs text-slate-500 bg-slate-50/60">
          Only the recorded debtor (<span className="mono font-semibold text-slate-700">{invoice.debtor}</span>) can sign confirmation and payment actions.
        </div>
      )}
    </div>
  );
}

function Row({ k, v, isBold }: { k: string; v: string; isBold?: boolean }) {
  return (
    <div className="flex items-center justify-between border-b border-edge/50 py-2 last:border-none">
      <dt className="text-slate-500 font-medium">{k}</dt>
      <dd className={`font-mono text-slate-900 ${isBold ? 'text-sm font-bold' : ''}`}>{v}</dd>
    </div>
  );
}
