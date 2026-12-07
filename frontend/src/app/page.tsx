'use client';
import Link from 'next/link';
import { useWallet } from '@/components/WalletProvider';

export default function HomePage() {
  const { accountId, connect } = useWallet();

  return (
    <div className="space-y-12 py-4">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-edge/90 bg-gradient-to-b from-white via-white to-slate-50/50 p-8 md:p-12 shadow-sm">
        <div className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 shadow-2xs">
            <span className="flex h-2 w-2 rounded-full bg-accent"></span>
            X Layer Trade Finance Protocol
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-5xl md:leading-tight">
            Institutional trade finance,<br />
            <span className="text-slate-500 font-normal">transparent on-chain.</span>
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
            Ledgerly enables investors to finance purchase orders and acquire the resulting invoices
            at a signed oracle discount. Dual financing paths, verifiable proof documents, and 
            real-time capital deployment on X Layer Testnet.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {!accountId ? (
              <button
                type="button"
                onClick={connect}
                className="btn btn-primary px-5 py-2 text-sm shadow-md"
              >
                Connect X Layer Wallet
              </button>
            ) : (
              <Link
                href="/investor"
                className="btn btn-primary px-5 py-2 text-sm shadow-md"
              >
                Go to Investor Portal →
              </Link>
            )}
            <Link
              href="/operator"
              className="btn btn-subtle border border-edge px-4 py-2 text-sm hover:border-slate-300"
            >
              Operator Console
            </Link>
          </div>
        </div>

        {/* Decorative subtle stat badges */}
        <div className="mt-8 grid grid-cols-2 gap-4 border-t border-slate-100 pt-8 sm:grid-cols-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Currency</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-800">Mock USDC</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Standard</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-800">ERC-20 / EIP-712</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Settlement</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-800">Atomic Pro-Rata</div>
          </div>
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Network</div>
            <div className="mt-1 font-mono text-sm font-semibold text-slate-800">X Layer RPC</div>
          </div>
        </div>
      </section>

      {/* Feature Navigation Cards - Tabfolio Style Clean Grids */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">Workflows & Instruments</h2>
            <p className="text-xs text-slate-500">Select a portal to originate, verify, or fund trade facilities.</p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <WorkflowCard
            tag="Path A"
            title="PO-Backed Invoice Financing"
            href="/supplier"
            actionLabel="Supplier Portal"
            body="Investors advance packing credit against a verified PO. The subsequent invoice purchase price retires the PO facility first, then pays the residual directly to the supplier."
          />
          <WorkflowCard
            tag="Path B"
            title="Direct Invoice Discounting"
            href="/supplier/invoices/new"
            actionLabel="Create Invoice"
            body="Submit a buyer-confirmed commercial invoice with delivery proof, accept a signed oracle quote, and receive the discounted purchase capital without a prior purchase order."
          />
          <WorkflowCard
            tag="Capital Pool"
            title="Investor Portfolio & Policy"
            href="/investor"
            actionLabel="View Portfolio"
            body="Establish custom risk policies (tenor, buyer tier, max invoice size). Capital deployment, pro-rata collection repayments, and yields are distributed automatically on-chain."
          />
          <WorkflowCard
            tag="Oracle & Admin"
            title="Operator Verification Console"
            href="/operator"
            actionLabel="Open Console"
            body="Operator verification for POs and invoices, cryptographic quote issuance, takeout reconciliation, and acquisition execution with instant visual transaction logging."
          />
        </div>
      </section>
    </div>
  );
}

function WorkflowCard({
  tag,
  title,
  body,
  href,
  actionLabel,
}: {
  tag: string;
  title: string;
  body: string;
  href: string;
  actionLabel: string;
}) {
  return (
    <Link
      href={href}
      className="card group relative flex flex-col justify-between overflow-hidden border border-edge/80 hover:border-slate-300"
    >
      <div>
        <div className="flex items-center justify-between">
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-mono font-medium text-slate-600">
            {tag}
          </span>
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-50 text-slate-400 group-hover:bg-slate-900 group-hover:text-white transition">
            →
          </span>
        </div>
        <h3 className="mt-4 text-base font-semibold text-slate-900 group-hover:text-slate-950">
          {title}
        </h3>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          {body}
        </p>
      </div>

      <div className="mt-5 pt-3 border-t border-slate-100/80 flex items-center justify-between text-xs font-medium text-slate-600 group-hover:text-accent">
        <span>{actionLabel}</span>
        <span className="opacity-0 group-hover:opacity-100 transition">Enter workspace ↗</span>
      </div>
    </Link>
  );
}
