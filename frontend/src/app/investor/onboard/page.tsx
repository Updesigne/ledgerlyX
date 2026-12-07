'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TxButton } from '@/components/TxButton';
import { api } from '@/lib/api';
import { toRaw, fromRaw, hasCapitalAccount } from '@/lib/format';
import { useWallet } from '@/components/WalletProvider';
import type { CapitalAccount } from '@/lib/types';

export default function InvestorOnboardPage() {
  const router = useRouter();
  const { accountId } = useWallet();
  const [existingAcct, setExistingAcct] = useState<CapitalAccount | null>(null);
  const [loading, setLoading] = useState(true);

  // Policy fields
  const [maxPo, setMaxPo] = useState('500');
  const [maxInvoice, setMaxInvoice] = useState('500');
  const [maxTenor, setMaxTenor] = useState(365);
  const [minTier, setMinTier] = useState(0);
  const [maxPerOppBps, setMaxPerOppBps] = useState(2500);

  // Initial creation fields
  const [amount, setAmount] = useState('1000');
  const [displayName, setDisplayName] = useState('');

  // Top-up deposit / mint fields for existing accounts
  const [depositAmount, setDepositAmount] = useState('1000');

  useEffect(() => {
    if (!accountId) {
      setLoading(false);
      return;
    }
    api.getCapital(accountId)
      .then((acct) => {
        if (acct && acct.investor === accountId && hasCapitalAccount(acct)) {
          setExistingAcct(acct);
          if (acct.policy) {
            if (acct.policy.maxPoSize) setMaxPo(fromRaw(acct.policy.maxPoSize, 2));
            if (acct.policy.maxInvoiceSize) setMaxInvoice(fromRaw(acct.policy.maxInvoiceSize, 2));
            if (acct.policy.maxTenorDays != null) setMaxTenor(acct.policy.maxTenorDays);
            if (acct.policy.minRiskTier != null) setMinTier(acct.policy.minRiskTier);
            if (acct.policy.maxPerOpportunityBps != null) setMaxPerOppBps(acct.policy.maxPerOpportunityBps);
          }
        } else {
          setExistingAcct(null);
        }
      })
      .catch(() => {
        // Account does not exist yet
        setExistingAcct(null);
      })
      .finally(() => setLoading(false));
  }, [accountId]);

  if (!accountId) {
    return (
      <div className="card text-center py-12 max-w-lg mx-auto space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Connect Investor Wallet</h2>
        <p className="text-xs text-slate-500">Connect your EVM wallet to manage your capital account policy.</p>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="card text-center py-10 max-w-lg mx-auto text-xs text-slate-500">
        Loading capital account details…
      </div>
    );
  }

  const isExisting = Boolean(existingAcct);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {isExisting ? 'Manage Capital & Risk Policy' : 'Create Capital Account'}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {isExisting
              ? 'Tune your risk policy limits or deposit additional mock-USDC into your capital pool.'
              : 'Define initial capital to mint and specify your underwriting parameters.'}
          </p>
        </div>
        <span className="pill font-mono text-[10px] uppercase">
          {isExisting ? 'Active Account' : 'New Setup'}
        </span>
      </div>

      {!isExisting && (
        <div className="card space-y-4">
          <div className="border-b border-edge/60 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">Account Setup</h2>
            <p className="text-[11px] text-slate-500">Initial mock USDC and identity.</p>
          </div>
          <div>
            <label className="label">Initial amount (USDC)</label>
            <input className="field font-mono" value={amount} onChange={e => setAmount(e.target.value)} />
            <div className="mt-1 mono text-[11px] text-slate-500">raw: {toRaw(amount || '0')}</div>
          </div>
          <div>
            <label className="label">Display name (optional)</label>
            <input className="field" value={displayName} onChange={e => setDisplayName(e.target.value)} placeholder="Apex Credit Fund" />
          </div>
        </div>
      )}

      <div className="card space-y-4">
        <div className="border-b border-edge/60 pb-2">
          <h2 className="text-sm font-semibold text-slate-900">Underwriting Risk Policy</h2>
          <p className="text-[11px] text-slate-500">Rules enforced by the smart contract for trade allocations.</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Max PO size (USDC)</label>
            <input className="field font-mono" value={maxPo} onChange={e => setMaxPo(e.target.value)} />
          </div>
          <div>
            <label className="label">Max invoice size (USDC)</label>
            <input className="field font-mono" value={maxInvoice} onChange={e => setMaxInvoice(e.target.value)} />
          </div>
          <div>
            <label className="label">Max tenor (days)</label>
            <input
              type="number"
              className="field font-mono"
              value={maxTenor}
              onChange={e => setMaxTenor(parseInt(e.target.value || '0', 10))}
            />
          </div>
          <div>
            <label className="label">Min risk tier</label>
            <select
              className="field"
              value={minTier}
              onChange={e => setMinTier(parseInt(e.target.value, 10))}
            >
              <option value={0}>0 — Tier 1 (Lowest risk)</option>
              <option value={1}>1 — Tier 2 (Standard)</option>
              <option value={2}>2 — Tier 3 (High yield)</option>
            </select>
          </div>
          <div className="col-span-2">
            <label className="label">Max per-opportunity (bps)</label>
            <input
              type="number"
              className="field font-mono"
              value={maxPerOppBps}
              onChange={e => setMaxPerOppBps(parseInt(e.target.value || '0', 10))}
            />
            <div className="mt-1 text-[11px] text-slate-500 font-mono">{(maxPerOppBps / 100).toFixed(1)}% maximum portfolio concentration per deal</div>
          </div>
        </div>

        <div className="pt-2">
          {isExisting ? (
            <TxButton
              label="Save Updated Policy"
              className="btn-primary w-full py-2.5 text-xs font-semibold"
              onPrepare={async () =>
                api.prepareUpdatePolicy({
                  policy: {
                    maxPoSize: toRaw(maxPo),
                    maxInvoiceSize: toRaw(maxInvoice),
                    maxTenorDays: maxTenor,
                    minRiskTier: minTier,
                    maxPerOpportunityBps: maxPerOppBps,
                  },
                })
              }
              onSuccess={async () => {
                try {
                  await api.syncPolicy(accountId);
                  await api.getCapital(accountId);
                } catch {}
                router.push('/investor');
                router.refresh();
              }}
            />
          ) : (
            <TxButton
              label={`Mint ${amount} USDC and Create Account`}
              className="btn-primary w-full py-2.5 text-xs font-semibold"
              onPrepare={async () =>
                api.prepareCapitalAccount({
                  investor: accountId,
                  amount: toRaw(amount),
                  displayName: displayName || undefined,
                  policy: {
                    maxPoSize: toRaw(maxPo),
                    maxInvoiceSize: toRaw(maxInvoice),
                    maxTenorDays: maxTenor,
                    minRiskTier: minTier,
                    maxPerOpportunityBps: maxPerOppBps,
                  },
                })
              }
              onSuccess={async () => {
                try {
                  await api.syncPolicy(accountId);
                  await api.getCapital(accountId);
                } catch {}
                router.push('/investor');
                router.refresh();
              }}
            />
          )}
        </div>
      </div>

      {isExisting && (
        <div className="card space-y-4">
          <div className="border-b border-edge/60 pb-2">
            <div className="text-sm font-semibold text-slate-900">Deposit Additional Capital</div>
            <p className="mt-1 text-xs text-slate-500">
              Mint mUSDC on X Layer Testnet to your wallet and deposit it into your Ledgerly capital account via ERC-20 approve + deposit.
            </p>
          </div>

          <div>
            <label className="label">Deposit Amount (USDC)</label>
            <input
              className="field font-mono"
              value={depositAmount}
              onChange={e => setDepositAmount(e.target.value)}
            />
            <div className="mt-1 mono text-[11px] text-slate-500">raw: {toRaw(depositAmount || '0')}</div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <TxButton
              variant="default"
              label={`Step 1: Mint ${depositAmount} USDC`}
              onPrepare={async () =>
                api.prepareMintUsdc(accountId, toRaw(depositAmount))
              }
              className="w-full text-xs"
            />

            <TxButton
              label={`Step 2: Deposit to Account`}
              onPrepare={async () =>
                api.prepareDepositCapital(toRaw(depositAmount))
              }
              onSuccess={async () => {
                try {
                  await api.syncPolicy(accountId);
                  await api.getCapital(accountId);
                } catch {}
                router.push('/investor');
                router.refresh();
              }}
              className="btn-primary w-full text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
}
