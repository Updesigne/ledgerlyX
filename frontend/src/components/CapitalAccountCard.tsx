import { usdc } from '@/lib/format';
import type { CapitalAccount } from '@/lib/types';

export function CapitalAccountCard({ acct }: { acct: CapitalAccount }) {
  return (
    <div className="card space-y-5">
      <div className="flex items-center justify-between border-b border-edge/60 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Capital Account Status</h2>
          <p className="text-[11px] text-slate-500">Live balance breakdown and deployed credit facility.</p>
        </div>
        {acct.source && (
          <span className="pill text-[10px] font-mono uppercase tracking-wide">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
            {acct.source === 'chain' ? 'verified on-chain' : 'cached snapshot'}
          </span>
        )}
      </div>

      {/* 3 Metric Pills / Stat Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Available Capital"
          value={usdc(acct.available)}
          sub="Unencumbered liquidity ready to deploy"
          tone="success"
        />
        <StatCard
          label="Reserved"
          value={usdc(acct.reserved)}
          sub="Queued in pending allocations"
          tone="warn"
        />
        <StatCard
          label="Deployed Principal"
          value={usdc(acct.deployed)}
          sub="Earning return across active facilities"
          tone="accent"
        />
      </div>

      {/* Policy Rules Grid */}
      <div className="rounded-xl border border-edge/60 bg-slate-50/70 p-4">
        <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Enforced Underwriting Policy
        </div>
        <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs sm:grid-cols-3">
          <div>
            <span className="text-slate-500">Max PO Size:</span>{' '}
            <strong className="font-mono text-slate-800">{acct.policy.maxPoSize ? usdc(acct.policy.maxPoSize) : '—'}</strong>
          </div>
          <div>
            <span className="text-slate-500">Max Invoice:</span>{' '}
            <strong className="font-mono text-slate-800">{acct.policy.maxInvoiceSize ? usdc(acct.policy.maxInvoiceSize) : '—'}</strong>
          </div>
          <div>
            <span className="text-slate-500">Max Tenor:</span>{' '}
            <strong className="font-mono text-slate-800">{acct.policy.maxTenorDays != null ? `${acct.policy.maxTenorDays} days` : '—'}</strong>
          </div>
          <div>
            <span className="text-slate-500">Min Risk Tier:</span>{' '}
            <strong className="font-mono text-slate-800">{acct.policy.minRiskTier != null ? `Tier ${acct.policy.minRiskTier}` : '—'}</strong>
          </div>
          <div className="sm:col-span-2">
            <span className="text-slate-500">Max Per Opportunity:</span>{' '}
            <strong className="font-mono text-slate-800">
              {acct.policy.maxPerOpportunityBps != null ? `${(acct.policy.maxPerOpportunityBps / 100).toFixed(1)}% portfolio cap` : '—'}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  tone: 'success' | 'warn' | 'accent';
}) {
  const toneClasses = {
    success: 'text-emerald-700 bg-emerald-50/60 border-emerald-200/80',
    warn: 'text-amber-700 bg-amber-50/60 border-amber-200/80',
    accent: 'text-blue-700 bg-blue-50/60 border-blue-200/80',
  }[tone];

  return (
    <div className={`rounded-xl border p-4 shadow-2xs transition ${toneClasses}`}>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 opacity-80">
        {label}
      </div>
      <div className="mt-1 font-mono text-lg font-bold tracking-tight">
        {value}
      </div>
      <div className="mt-1 text-[11px] text-slate-500">
        {sub}
      </div>
    </div>
  );
}
