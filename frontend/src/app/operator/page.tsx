'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { usdc, shortHash } from '@/lib/format';
import { useTxTracker } from '@/components/TxTrackerContext';
import type { InvoiceRec, PurchaseOrderRec } from '@/lib/types';

const API = process.env.NEXT_PUBLIC_API_URL!;
const OP_KEY = process.env.NEXT_PUBLIC_OPERATOR_KEY!;

async function operatorCall<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Operator-Key': OP_KEY },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(data?.error ?? `${res.status}`);
  return data as T;
}

export default function OperatorPage() {
  const { addTx } = useTxTracker();
  const [pos, setPos] = useState<PurchaseOrderRec[]>([]);
  const [invoiceIds, setInvoiceIds] = useState<string[]>([]);
  const [invoices, setInvoices] = useState<Record<string, InvoiceRec>>({});
  const [error, setError] = useState<string | null>(null);
  const [lookup, setLookup] = useState('');
  const [busyKeys, setBusyKeys] = useState<Record<string, string>>({});
  const [successKeys, setSuccessKeys] = useState<Record<string, string>>({});

  const refresh = useCallback(async () => {
    try {
      const [posList, invsList] = await Promise.all([
        api.listPos().catch(() => []),
        api.listInvoices().catch(() => []),
      ]);
      setPos(posList);
      if (invsList.length > 0) {
        setInvoices(prev => {
          const next = { ...prev };
          for (const inv of invsList) next[inv.id] = inv;
          return next;
        });
        setInvoiceIds(prev => {
          const set = new Set([...prev, ...invsList.map((i: any) => i.id)]);
          return Array.from(set);
        });
      }
    } catch (e: any) { setError(e.message); }
  }, []);

  useEffect(() => { refresh(); const t = setInterval(refresh, 5000); return () => clearInterval(t); }, [refresh]);

  const addInvoice = async () => {
    if (!lookup.trim()) return;
    try {
      const inv = await api.getInvoice(lookup.trim());
      setInvoiceIds(ids => (ids.includes(inv.id) ? ids : [...ids, inv.id]));
      setInvoices(m => ({ ...m, [inv.id]: inv }));
      setLookup('');
    } catch (e: any) { setError(e.message); }
  };

  const handlePo = async (id: string, action: 'verify' | 'open' | 'fund') => {
    const key = `po-${id}-${action}`;
    try {
      setError(null);
      setBusyKeys(prev => ({ ...prev, [key]: action === 'fund' ? 'Funding (pro-rata)...' : `${action}ing...` }));
      const res = await operatorCall<{ txHash?: string }>(action === 'verify' ? `/api/pos/${id}/verify` : action === 'open' ? `/api/pos/${id}/open-opportunity` : `/api/pos/${id}/fund`);
      if (res?.txHash) {
        addTx({
          txHash: res.txHash,
          description: `PO ${id} ${action}`,
          source: 'operator',
          status: 'confirmed',
        });
      }
      setSuccessKeys(prev => ({ ...prev, [key]: 'Completed ✓' }));
      setTimeout(() => {
        setSuccessKeys(prev => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
      }, 3500);
      await refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyKeys(prev => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleInvoice = async (id: string, action: 'verify' | 'quote' | 'record-assignment' | 'acquire') => {
    const key = `inv-${id}-${action}`;
    try {
      setError(null);
      const loadingLabel = action === 'acquire' ? 'Acquiring on-chain...' : action === 'quote' ? 'Calculating & signing quote...' : action === 'record-assignment' ? 'Recording assignment...' : 'Verifying...';
      setBusyKeys(prev => ({ ...prev, [key]: loadingLabel }));
      
      let res: { txHash?: string; shortfall?: any } | undefined;
      if (action === 'quote') res = await operatorCall<{ txHash?: string }>(`/api/invoices/${id}/quote`);
      else if (action === 'verify') res = await operatorCall<{ txHash?: string }>(`/api/invoices/${id}/verify`);
      else if (action === 'record-assignment') res = await operatorCall<{ txHash?: string }>(`/api/invoices/${id}/record-assignment`);
      else {
        res = await operatorCall<{ txHash?: string; shortfall?: any }>(`/api/invoices/${id}/acquire`);
        if (res.shortfall) setError(`Takeout shortfall of ${usdc(res.shortfall.shortfall)} — supplier must top up.`);
      }

      if (res?.txHash) {
        addTx({
          txHash: res.txHash,
          description: `Invoice ${id} ${action}`,
          source: 'operator',
          status: 'confirmed',
        });
      }
      
      setSuccessKeys(prev => ({ ...prev, [key]: 'Completed ✓' }));
      setTimeout(() => {
        setSuccessKeys(prev => {
          const copy = { ...prev };
          delete copy[key];
          return copy;
        });
      }, 3500);
      
      const inv = await api.getInvoice(id);
      setInvoices(m => ({ ...m, [inv.id]: inv }));
      await refresh();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusyKeys(prev => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const renderActionButton = (
    key: string,
    defaultLabel: string,
    onClick: () => void,
    variant: 'default' | 'primary' = 'default'
  ) => {
    const isBusy = !!busyKeys[key];
    const isSuccess = !!successKeys[key];

    if (isSuccess) {
      return (
        <button
          type="button"
          disabled
          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/80 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800 shadow-2xs cursor-default animate-in fade-in duration-200"
        >
          <svg className="h-3.5 w-3.5 text-emerald-600" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
          </svg>
          {successKeys[key]}
        </button>
      );
    }

    if (isBusy) {
      return (
        <button
          type="button"
          disabled
          className="inline-flex items-center gap-2 rounded-full border border-slate-300/80 bg-slate-100/80 px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-2xs cursor-wait"
        >
          <svg className="animate-spin h-3.5 w-3.5 text-slate-700" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
          </svg>
          {busyKeys[key]}
        </button>
      );
    }

    if (variant === 'primary') {
      return (
        <button
          type="button"
          className="relative inline-flex items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-slate-900 to-slate-950 px-4 py-1.5 text-xs font-semibold text-white shadow-md shadow-slate-900/20 border border-slate-800 hover:from-slate-800 hover:to-slate-900 hover:shadow-lg hover:shadow-slate-900/25 active:scale-[0.98] transition-all duration-150 group"
          onClick={onClick}
        >
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 group-hover:scale-125 transition-transform mr-0.5"></span>
          {defaultLabel}
        </button>
      );
    }

    return (
      <button
        type="button"
        className="inline-flex items-center justify-center gap-1.5 rounded-full border border-slate-200/90 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 hover:shadow-xs active:scale-[0.98]"
        onClick={onClick}
      >
        {defaultLabel}
      </button>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Operator console</h1>
        <button
          type="button"
          onClick={() => refresh()}
          className="btn text-xs text-slate-600 hover:text-slate-900"
        >
          ↻ Refresh Data
        </button>
      </div>

      {error && (
        <div className="card border-danger/40 bg-red-50 text-sm text-danger flex items-center justify-between">
          <span>{error}</span>
          <button className="ml-3 underline font-medium text-danger hover:text-red-800" onClick={() => setError(null)}>dismiss</button>
        </div>
      )}

      <div className="card">
        <div className="mb-3 text-sm font-semibold">Purchase orders</div>
        <ul className="divide-y divide-edge">
          {pos.map(p => (
            <li key={p.id} className="flex items-center justify-between py-3">
              <div>
                <div className="font-medium">{p.id}</div>
                <div className="mono text-xs text-slate-500">{shortHash(p.supplier)} → {shortHash(p.buyer)} · {usdc(p.financingRequested)}</div>
                <div className="text-xs text-slate-500">status: <span className="font-medium text-slate-700">{p.status}</span></div>
              </div>
              <div className="flex gap-2">
                {p.status === 'BuyerConfirmed' && renderActionButton(`po-${p.id}-verify`, 'Verify PO', () => handlePo(p.id, 'verify'))}
                {p.status === 'Verified' && renderActionButton(`po-${p.id}-open`, 'Open opportunity', () => handlePo(p.id, 'open'))}
                {p.status === 'OpportunityOpen' && renderActionButton(`po-${p.id}-fund`, 'Fund (pro-rata)', () => handlePo(p.id, 'fund'), 'primary')}
              </div>
            </li>
          ))}
          {pos.length === 0 && <li className="text-sm text-slate-500 py-2">No POs recorded.</li>}
        </ul>
      </div>

      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-semibold">Invoices</div>
          <div className="flex gap-2">
            <input className="field text-sm py-1.5" value={lookup} onChange={e => setLookup(e.target.value)} placeholder="invoice id (e.g. inv_...)" />
            <button className="btn" onClick={addInvoice}>Add</button>
          </div>
        </div>
        <ul className="divide-y divide-edge">
          {invoiceIds.map(id => {
            const inv = invoices[id];
            if (!inv) return null;
            return (
              <li key={id} className="flex items-center justify-between py-3">
                <div>
                  <div className="font-medium">{inv.id}</div>
                  <div className="mono text-xs text-slate-500">{inv.acquisitionType} · {usdc(inv.faceValue)} · {shortHash(inv.debtor)}</div>
                  <div className="text-xs text-slate-500">status: <span className="font-medium text-slate-700">{inv.status}</span></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(inv.status === 'Submitted' || inv.status === 'Confirmed') && (
                    renderActionButton(`inv-${inv.id}-verify`, 'Verify', () => handleInvoice(inv.id, 'verify'))
                  )}
                  {inv.status === 'Verified' && (
                    renderActionButton(`inv-${inv.id}-quote`, 'Quote', () => handleInvoice(inv.id, 'quote'))
                  )}
                  {inv.status === 'Accepted' && (
                    renderActionButton(`inv-${inv.id}-record-assignment`, 'Record assignment', () => handleInvoice(inv.id, 'record-assignment'))
                  )}
                  {(inv.status === 'AssignmentRecorded' || inv.status === 'AwaitingTopUp') && (
                    renderActionButton(`inv-${inv.id}-acquire`, 'Execute acquisition', () => handleInvoice(inv.id, 'acquire'), 'primary')
                  )}
                </div>
              </li>
            );
          })}
          {invoiceIds.length === 0 && <li className="text-sm text-slate-500 py-2">Add an invoice ID above or create an invoice to act on it.</li>}
        </ul>
      </div>

      <div className="card text-xs text-slate-500">
        Operator endpoints use <code>X-Operator-Key</code>. The backend signs with the operator key and the pricing oracle key configured in its <code>.env</code>.
      </div>
    </div>
  );
}
