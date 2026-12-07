'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useWallet } from '@/components/WalletProvider';
import { TxButton } from '@/components/TxButton';
import { usdc, shortHash } from '@/lib/format';
import type { PurchaseOrderRec } from '@/lib/types';

export default function BuyerPage() {
  const { accountId, connect } = useWallet();
  const [pos, setPos] = useState<PurchaseOrderRec[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);

  const refresh = useCallback(async () => {
    try {
      const [posList, invsList] = await Promise.all([
        api.listPos().catch(() => []),
        api.listInvoices().catch(() => []),
      ]);
      setPos(posList);
      setInvoices(invsList);
    } catch {}
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  if (!accountId) {
    return (
      <div className="card text-center py-12 max-w-lg mx-auto space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
          </svg>
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Buyer Workspace</h2>
          <p className="mt-1 text-xs text-slate-500">
            Connect your debtor wallet to review purchase orders, acknowledge invoice assignments, and settle trade collections.
          </p>
        </div>
        <button type="button" onClick={connect} className="btn btn-primary px-5 py-2">
          Connect Wallet
        </button>
      </div>
    );
  }

  const lower = accountId.toLowerCase();
  const myPos = pos.filter(p => p.buyer?.toLowerCase() === lower);
  const myInvoices = invoices.filter(i => i.debtor?.toLowerCase() === lower);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Buyer Hub</h1>
        <p className="text-xs text-slate-500 mt-1">
          Confirmed debtor address: <span className="mono font-semibold text-slate-800">{accountId}</span>
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Purchase Orders Awaiting Confirmation */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between border-b border-edge/60 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Purchase Orders</h2>
              <p className="text-[11px] text-slate-500">POs issued to suppliers requiring your confirmation.</p>
            </div>
            <span className="pill text-[11px] font-mono">{myPos.length}</span>
          </div>

          {myPos.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No purchase orders currently assigned to you.
            </div>
          ) : (
            <ul className="divide-y divide-edge/60">
              {myPos.map((p) => (
                <li key={p.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{p.id}</div>
                    <div className="mono text-[11px] text-slate-500 mt-0.5">
                      supplier {shortHash(p.supplier)} · face {usdc(p.faceValue)}
                    </div>
                    <span className="pill mt-1 text-[10px] uppercase font-mono">{p.status}</span>
                  </div>
                  {p.status === 'Created' && (
                    <TxButton
                      label="Confirm PO"
                      onPrepare={() => api.prepareConfirmPo(p.id)}
                      onSuccess={refresh}
                      className="text-xs"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Invoices Assigned to Debtor */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between border-b border-edge/60 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Invoices Assigned to You</h2>
              <p className="text-[11px] text-slate-500">Commercial invoices pending acknowledgment or settlement.</p>
            </div>
            <span className="pill text-[11px] font-mono">{myInvoices.length}</span>
          </div>

          {myInvoices.length > 0 && (
            <ul className="divide-y divide-edge/60 mb-4">
              {myInvoices.map((inv) => (
                <li key={inv.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{inv.id}</div>
                    <div className="mono text-[11px] text-slate-500 mt-0.5">
                      supplier {shortHash(inv.supplier)} · {usdc(inv.faceValue)}
                    </div>
                    <span className="pill mt-1 text-[10px] uppercase font-mono">{inv.status}</span>
                  </div>
                  <Link
                    href={`/buyer/invoices/${inv.id}`}
                    className="btn text-xs font-semibold hover:border-slate-300"
                  >
                    View / Pay →
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="rounded-xl border border-edge/60 bg-slate-50/60 p-3.5">
            <span className="text-xs font-medium text-slate-700">Look up any specific invoice ID:</span>
            <BuyerInvoiceLookup />
          </div>
        </div>
      </div>
    </div>
  );
}

function BuyerInvoiceLookup() {
  const [id, setId] = useState('');
  return (
    <div className="mt-2.5 flex gap-2">
      <input
        className="field flex-1 py-1.5 text-xs font-mono"
        placeholder="e.g. inv_1794469404"
        value={id}
        onChange={(e) => setId(e.target.value)}
      />
      <Link
        href={id.trim() ? `/buyer/invoices/${id.trim()}` : '#'}
        className={`btn btn-primary text-xs px-4 ${!id.trim() ? 'opacity-50 pointer-events-none' : ''}`}
      >
        Open
      </Link>
    </div>
  );
}
