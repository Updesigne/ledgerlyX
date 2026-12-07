'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useWallet } from './WalletProvider';
import { shortAccount } from '@/lib/format';
import { TxTrackerBubble } from './TxTrackerBubble';

const ROLES = [
  { key: 'home', label: 'Overview', href: '/' },
  { key: 'desk', label: 'Pitch Desk', href: '/desk' },
  { key: 'supplier', label: 'Supplier', href: '/supplier' },
  { key: 'buyer', label: 'Buyer', href: '/buyer' },
  { key: 'investor', label: 'Investor', href: '/investor' },
  { key: 'operator', label: 'Operator', href: '/operator' },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const {
    accountId, connect, connecting, disconnect, switchWallet, error,
    providers, selectedWalletUuid, selectWallet,
  } = useWallet();
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col">
      {/* Floating Modern Header / Island Navbar */}
      <header className="sticky top-0 z-40 w-full px-4 pt-3 pb-2 transition-all duration-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between rounded-full border border-edge/80 bg-white/80 px-4 py-2 shadow-sm backdrop-blur-md">
          {/* Logo & Network Tag */}
          <div className="flex items-center gap-3">
            <Link href="/" className="group flex items-center gap-2 pl-1">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white shadow-sm transition group-hover:bg-slate-800">
                L
              </span>
              <span className="text-sm font-bold tracking-tight text-slate-900">
                Ledgerly
              </span>
            </Link>
            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50/80 px-2 py-0.5 text-[10px] font-mono font-medium uppercase tracking-wider text-slate-600">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
              X Layer Testnet
            </span>
          </div>

          {/* Segmented Tab Navigation */}
          <nav className="flex items-center rounded-full border border-slate-200/80 bg-slate-100/70 p-1 shadow-inner">
            {ROLES.map((r) => {
              const active = r.href === '/' ? pathname === '/' : pathname?.startsWith(r.href);
              return (
                <Link
                  key={r.key}
                  href={r.href}
                  className={`tab-item ${active ? 'tab-item-active' : ''}`}
                >
                  {r.label}
                </Link>
              );
            })}
          </nav>

          {/* Wallet Actions */}
          <div className="flex items-center gap-2">
            {providers.length > 0 && (
              <select
                aria-label="Wallet provider"
                className="hidden max-w-28 rounded-full border border-edge bg-slate-50/60 px-2 py-1 text-[11px] text-slate-600 md:block"
                value={selectedWalletUuid ?? ''}
                onChange={(e) => void selectWallet(e.target.value)}
                disabled={connecting}
                title="Choose which injected wallet the app signs with"
              >
                {providers.map((p) => (
                  <option key={p.info.uuid} value={p.info.uuid}>
                    {p.info.name}
                  </option>
                ))}
              </select>
            )}
            {error && (
              <span className="hidden text-xs text-danger lg:inline" title={error}>
                {error.length > 25 ? `${error.slice(0, 25)}…` : error}
              </span>
            )}
            {accountId ? (
              <div className="flex items-center gap-1.5 rounded-full border border-edge bg-slate-50/60 p-1 pl-2.5">
                <span className="mono text-xs font-medium text-slate-700" title={accountId}>
                  {shortAccount(accountId)}
                </span>
                <button
                  type="button"
                  className="rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-white hover:text-slate-900 hover:shadow-2xs transition"
                  onClick={switchWallet}
                  disabled={connecting}
                >
                  {connecting ? 'Switching…' : 'Switch'}
                </button>
                <button
                  type="button"
                  className="rounded-full px-2 py-1 text-[11px] font-medium text-slate-400 hover:bg-white hover:text-danger hover:shadow-2xs transition"
                  onClick={() => void disconnect()}
                  title="Disconnect wallet"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={connect}
                disabled={connecting}
              >
                {connecting ? 'Connecting…' : 'Connect wallet'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-6 md:py-8">
        {children}
      </main>

      {/* Modern minimal footer */}
      <footer className="mt-auto border-t border-edge/60 bg-white/50 backdrop-blur-xs py-6 text-center text-xs text-slate-400">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600">Ledgerly</span>
            <span>·</span>
            <span>Decentralized Trade Finance Protocol</span>
          </div>
          <div className="mono text-[11px] text-slate-400">
            Powered by X Layer · ERC-20
          </div>
        </div>
      </footer>

      {/* Global Floating Transaction Tracker */}
      <TxTrackerBubble />
    </div>
  );
}
