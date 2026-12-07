'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useWallet } from '@/components/WalletProvider';
import type { PurchaseOrderRec } from '@/lib/types';
import { shortHash, usdc } from '@/lib/format';

export default function SupplierHomePage() {
  const { accountId, connect } = useWallet();
  const [pos, setPos] = useState<PurchaseOrderRec[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);

  useEffect(() => {
    api.listPos().then(setPos).catch(() => {});
    api.listInvoices().then(setInvoices).catch(() => {});
  }, []);

  if (!accountId) {
    return (
      <div className="card text-center py-12 max-w-lg mx-auto space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
          </svg>
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Supplier Workspace</h2>
          <p className="mt-1 text-xs text-slate-500">
            Connect your supplier wallet to originate purchase orders, request financing, and discount invoices.
          </p>
        </div>
        <button type="button" onClick={connect} className="btn btn-primary px-5 py-2">
          Connect Wallet
        </button>
      </div>
    );
  }

  const lower = accountId.toLowerCase();
  const mine = pos.filter((p) => p.supplier?.toLowerCase() === lower);
  const myInvoices = invoices.filter((i) => i.supplier?.toLowerCase() === lower);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Supplier Hub</h1>
          <p className="text-xs text-slate-500 mt-1">
            Supplier address: <span className="mono font-semibold text-slate-800">{accountId}</span>
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/supplier/pos/new" className="btn text-xs px-3.5 py-2">
            + New Purchase Order
          </Link>
          <Link href="/supplier/invoices/new" className="btn btn-primary text-xs px-4 py-2">
            + New Invoice
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {/* My Purchase Orders */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between border-b border-edge/60 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Purchase Orders</h2>
              <p className="text-[11px] text-slate-500">Packing facilities originated for trade buyers.</p>
            </div>
            <span className="pill text-[11px] font-mono">{mine.length}</span>
          </div>

          {mine.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No purchase orders created yet.
            </div>
          ) : (
            <ul className="divide-y divide-edge/60">
              {mine.map((p) => (
                <li key={p.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{p.id}</div>
                    <div className="mono text-[11px] text-slate-500 mt-0.5">
                      buyer {shortHash(p.buyer)} · face {usdc(p.faceValue)}
                    </div>
                    <div className="mono text-[11px] text-slate-500">
                      requesting {usdc(p.financingRequested)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="pill text-[10px] uppercase font-mono">{p.status}</span>
                    <div className="mt-1.5">
                      <Link
                        href={`/supplier/invoices/new?poId=${p.id}`}
                        className="btn text-[11px] py-1 px-2.5 font-medium hover:border-slate-300"
                      >
                        Submit Invoice →
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* My Commercial Invoices */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between border-b border-edge/60 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Invoices & Receivables</h2>
              <p className="text-[11px] text-slate-500">Direct and PO-backed commercial receivables.</p>
            </div>
            <span className="pill text-[11px] font-mono">{myInvoices.length}</span>
          </div>

          {myInvoices.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">
              No invoices created yet.
            </div>
          ) : (
            <ul className="divide-y divide-edge/60">
              {myInvoices.map((inv) => (
                <li key={inv.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{inv.id}</div>
                    <div className="mono text-[11px] text-slate-500 mt-0.5">
                      debtor {shortHash(inv.debtor)} · {inv.acquisitionType}
                    </div>
                    <div className="mono text-[11px] font-medium text-slate-700">
                      face {usdc(inv.faceValue)}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="pill text-[10px] uppercase font-mono">{inv.status}</span>
                    <div className="mt-1.5">
                      <Link
                        href={`/supplier/invoices/${inv.id}`}
                        className="btn text-[11px] py-1 px-2.5 font-medium hover:border-slate-300"
                      >
                        View Details →
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
