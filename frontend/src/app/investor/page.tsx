'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useWallet } from '@/components/WalletProvider';
import { CapitalAccountCard } from '@/components/CapitalAccountCard';
import type { CapitalAccount, PurchaseOrderRec } from '@/lib/types';
import { usdc, shortHash, hasCapitalAccount } from '@/lib/format';

export default function InvestorPage() {
  const { accountId, connect } = useWallet();
  const [acct, setAcct] = useState<CapitalAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pos, setPos] = useState<PurchaseOrderRec[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);

  const refresh = useCallback(async (investor: string) => {
    let currentAccount: CapitalAccount | null = null;
    let currentError: string | null = null;
    try {
      const current = await api.getCapital(investor);
      if (current.investor !== investor) {
        throw new Error(`Capital endpoint returned ${current.investor} instead of ${investor}`);
      }
      // The chain returns a zeroed struct for wallets that never created an
      // account, so only treat it as existing when it is actually initialized.
      currentAccount = hasCapitalAccount(current) ? current : null;
    } catch (e: any) {
      currentError = e.message;
    }
    let opportunities: PurchaseOrderRec[] = [];
    try { opportunities = await api.listPos(); } catch {}
    let allInvoices: any[] = [];
    try { allInvoices = await api.listInvoices(); } catch {}
    return { account: currentAccount, error: currentError, opportunities, invoices: allInvoices };
  }, []);

  useEffect(() => {
    setAcct(null);
    setError(null);
    setPos([]);
    setInvoices([]);
    if (!accountId) return;
    let c = false;
    const load = async () => {
      if (c) return;
      const result = await refresh(accountId);
      if (c) return;
      setAcct(result.account);
      setError(result.error);
      setPos(result.opportunities);
      setInvoices(result.invoices);
    };
    void load();
    const timer = setInterval(load, 4000);
    window.addEventListener('focus', load);
    return () => {
      c = true;
      clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [accountId, refresh]);

  if (!accountId) {
    return (
      <div className="card text-center py-12 max-w-lg mx-auto space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">Connect Investor Wallet</h2>
          <p className="mt-1 text-xs text-slate-500">
            Connect your EVM wallet to view your capital account, policy settings, and allocations.
          </p>
        </div>
        <button type="button" onClick={connect} className="btn btn-primary px-5 py-2">
          Connect Wallet
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Investor Portfolio</h1>
          <div className="mt-1 flex items-center gap-2">
            <span className="mono text-xs text-slate-500 font-medium">{accountId}</span>
            <span className="h-1 w-1 rounded-full bg-slate-300"></span>
            <span className={`text-xs font-medium ${acct ? 'text-emerald-600' : 'text-slate-400'}`}>
              {acct ? 'On-chain Active' : 'No capital account'}
            </span>
          </div>
        </div>
        <Link
          href="/investor/onboard"
          className="btn btn-primary text-xs px-4 py-2"
        >
          {acct ? 'Configure Policy & Capital' : 'Create Capital Account'}
        </Link>
      </div>

      {error && !acct && (
        <div className="card border-warn/40 bg-amber-50/70 text-sm text-warn flex items-center justify-between">
          <span>{error}</span>
          <Link href="/investor/onboard" className="btn btn-primary text-xs">
            Create capital account →
          </Link>
        </div>
      )}

      {/* Capital Overview Card */}
      {acct && <CapitalAccountCard acct={acct} />}

      {/* Opportunities & Invoices in Modern Tabs / Split Layout */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* PO Opportunities */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between border-b border-edge/60 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Purchase Order Opportunities</h2>
              <p className="text-[11px] text-slate-500">Pending and active pre-shipment packing facilities.</p>
            </div>
            <span className="pill text-[11px] font-mono">{pos.length}</span>
          </div>

          {pos.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No PO opportunities available yet.</div>
          ) : (
            <ul className="divide-y divide-edge/60">
              {pos.map((p) => (
                <li key={p.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{p.id}</div>
                    <div className="mono text-[11px] text-slate-500 mt-0.5">
                      {shortHash(p.supplier)} → {shortHash(p.buyer)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-semibold text-slate-900">{usdc(p.financingRequested)}</div>
                    <span className="pill mt-1 text-[10px] uppercase font-mono">{p.status}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Commercial Invoices */}
        <div className="card">
          <div className="mb-4 flex items-center justify-between border-b border-edge/60 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Commercial Invoices</h2>
              <p className="text-[11px] text-slate-500">Discounted invoices awaiting or undergoing acquisition.</p>
            </div>
            <span className="pill text-[11px] font-mono">{invoices.length}</span>
          </div>

          {invoices.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400">No invoices submitted yet.</div>
          ) : (
            <ul className="divide-y divide-edge/60">
              {invoices.map((inv) => (
                <li key={inv.id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{inv.id}</div>
                    <div className="mono text-[11px] text-slate-500 mt-0.5">
                      debtor {shortHash(inv.debtor)} · {inv.acquisitionType}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-semibold text-slate-900">{usdc(inv.faceValue)}</div>
                    <span className="pill mt-1 text-[10px] uppercase font-mono">{inv.status}</span>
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
