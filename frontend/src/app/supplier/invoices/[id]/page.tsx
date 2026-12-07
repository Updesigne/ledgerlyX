'use client';
import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useWallet } from '@/components/WalletProvider';
import { PathBadge } from '@/components/PathBadge';
import { QuoteCard } from '@/components/QuoteCard';
import { TxButton } from '@/components/TxButton';
import { shortHash, usdc } from '@/lib/format';
import type { InvoiceRec, Position, QuoteRec } from '@/lib/types';

export default function SupplierInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const { accountId } = useWallet();
  const [invoice, setInvoice] = useState<InvoiceRec | null>(null);
  const [quote, setQuote] = useState<QuoteRec | null>(null);
  const [position, setPosition] = useState<Position | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setErr(null);
      const inv = await api.getInvoice(id);
      setInvoice(inv);
      try { setQuote(await api.getQuote(id)); } catch { setQuote(null); }
      try { setPosition(await api.getPosition(id)); } catch { setPosition(null); }
    } catch (e: any) { setErr(e.message); }
  }, [id]);

  useEffect(() => { refresh(); const t = setInterval(refresh, 4000); return () => clearInterval(t); }, [refresh]);

  if (err) return <div className="card text-danger">{err}</div>;
  if (!invoice) return <div className="card">Loading…</div>;
  const isSupplier = accountId?.toLowerCase() === invoice.supplier?.toLowerCase();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Invoice {invoice.id}</h1>
          <div className="mt-1 flex items-center gap-2">
            <PathBadge type={invoice.acquisitionType} />
            <span className="pill border-edge bg-slate-50 text-slate-700">{invoice.status}</span>
          </div>
        </div>
        <Link href="/supplier" className="btn text-xs">Back</Link>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="card">
          <div className="mb-3 text-sm font-semibold">Details</div>
          <dl className="space-y-1.5 text-sm">
            <Row k="Supplier" v={shortHash(invoice.supplier)} />
            <Row k="Debtor" v={shortHash(invoice.debtor)} />
            <Row k="PO" v={invoice.poId ?? '—'} />
            <Row k="Face value" v={usdc(invoice.faceValue)} />
            <Row k="Tenor" v={`${invoice.durationDays} days`} />
          </dl>
        </div>
        {quote ? <QuoteCard quote={quote} face={invoice.faceValue} /> : (
          <div className="card text-sm text-slate-500">Quote pending — operator prices this after verification.</div>
        )}
      </div>

      {!isSupplier && (
        <div className="card text-sm text-warn">
          Connected wallet {accountId ? shortHash(accountId) : 'none'} is not the invoice supplier {shortHash(invoice.supplier)}.
          Select the supplier address in your wallet extension to accept this quote.
        </div>
      )}

      {isSupplier && (
        <div className="card space-y-3">
          <div className="text-sm font-semibold">Supplier actions</div>
          {invoice.status === 'Quoted' && <TxButton label="Accept quote & sign assignment" onPrepare={() => api.prepareAccept(id, accountId ?? undefined)} onSuccess={refresh} />}
          {invoice.status === 'Accepted' && <div className="text-sm text-slate-600">Waiting for buyer to acknowledge the notice of assignment.</div>}
          {invoice.status === 'AwaitingTopUp' && (
            <div className="space-y-2">
              <div className="text-sm text-warn">Takeout shortfall — top up to proceed.</div>
              <TxButton label="Top up shortfall" variant="default" onPrepare={() => api.prepareTopup(id)} onSuccess={refresh} />
            </div>
          )}
          {invoice.status === 'AcquisitionActive' && <div className="text-sm text-success">Funded — awaiting debtor payment.</div>}
          {invoice.status === 'Settled' && <div className="text-sm text-success font-medium">Settled.</div>}
        </div>
      )}

      {position && (
        <div className="card">
          <div className="mb-3 text-sm font-semibold">Position</div>
          <dl className="space-y-1.5 text-sm">
            <Row k="Funding type" v={position.fundingType ?? '—'} />
            <Row k="Purchase price" v={position.purchasePrice ? usdc(position.purchasePrice) : '—'} />
            <Row k="PO principal retired" v={position.poPrincipalRetired ? usdc(position.poPrincipalRetired) : '—'} />
            <Row k="PO fee paid" v={position.poFeePaid ? usdc(position.poFeePaid) : '—'} />
            <Row k="Supplier residual" v={position.supplierResidual ? usdc(position.supplierResidual) : '—'} />
            <Row k="Collected" v={position.partialCollected ? usdc(position.partialCollected) : '—'} />
          </dl>
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-edge py-1.5 last:border-none">
      <dt className="text-slate-600">{k}</dt>
      <dd className="font-mono">{v}</dd>
    </div>
  );
}
