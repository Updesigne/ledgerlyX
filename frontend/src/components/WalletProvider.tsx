'use client';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  connectWallet,
  discoverProviders,
  restoreWallet,
  setActiveProvider,
  switchWallet as requestWalletSwitch,
  type Provider,
  type WalletProviderDetail,
} from '@/lib/evm';

interface WalletCtx {
  wallet: Provider | null;
  accountId: string | null;
  connecting: boolean;
  error: string | null;
  providers: WalletProviderDetail[];
  selectedWalletUuid: string | null;
  selectWallet: (uuid: string) => Promise<void>;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  switchWallet: () => Promise<void>;
}

const Ctx = createContext<WalletCtx>({
  wallet: null, accountId: null, connecting: false, error: null,
  providers: [], selectedWalletUuid: null, selectWallet: async () => {},
  connect: async () => {}, disconnect: async () => {}, switchWallet: async () => {},
});

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [wallet, setWallet] = useState<Provider | null>(null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [providers, setProviders] = useState<WalletProviderDetail[]>([]);
  const [selectedWalletUuid, setSelectedWalletUuid] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const discovered = await discoverProviders();
        if (!active) return;
        setProviders(discovered);
        const saved = localStorage.getItem('ledgerly.walletUuid');
        const chosen = discovered.find((p) => p.info.uuid === saved) ?? discovered[0];
        if (chosen) {
          setActiveProvider(chosen.provider);
          setSelectedWalletUuid(chosen.info.uuid);
          localStorage.setItem('ledgerly.walletUuid', chosen.info.uuid);
        }
        const session = await restoreWallet();
        if (!active || !session) return;
        setWallet(session.wallet);
        setAccountId(session.accountId);
        localStorage.setItem('ledgerly.accountId', session.accountId);
      } catch {
        if (!active) return;
        setWallet(null);
        setAccountId(null);
        localStorage.removeItem('ledgerly.accountId');
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!wallet?.on) return;
    const handler = (accounts: string[]) => {
      const next = accounts[0] ?? null;
      setAccountId(next);
      if (next) localStorage.setItem('ledgerly.accountId', next);
      else localStorage.removeItem('ledgerly.accountId');
    };
    wallet.on('accountsChanged', handler);
    return () => wallet.removeListener?.('accountsChanged', handler);
  }, [wallet]);

  const selectWallet = useCallback(async (uuid: string) => {
    try {
      const chosen = providers.find((p) => p.info.uuid === uuid);
      if (!chosen) return;
      setConnecting(true);
      setError(null);
      setActiveProvider(chosen.provider);
      setSelectedWalletUuid(chosen.info.uuid);
      localStorage.setItem('ledgerly.walletUuid', chosen.info.uuid);
      setWallet(chosen.provider);
      setAccountId(null);
      const session = await connectWallet();
      setWallet(session.wallet);
      setAccountId(session.accountId);
      localStorage.setItem('ledgerly.accountId', session.accountId);
    } catch (err: any) {
      setError(err?.message ?? 'Wallet selection failed');
    } finally {
      setConnecting(false);
    }
  }, [providers]);

  const connect = useCallback(async () => {
    try {
      setConnecting(true);
      setError(null);
      const session = await connectWallet();
      setWallet(session.wallet);
      setAccountId(session.accountId);
      localStorage.setItem('ledgerly.accountId', session.accountId);
    } catch (err: any) {
      setError(err?.message ?? 'Connection failed');
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    setWallet(null);
    setAccountId(null);
    localStorage.removeItem('ledgerly.accountId');
  }, []);

  const switchAccount = useCallback(async () => {
    try {
      setConnecting(true);
      setError(null);
      const session = await requestWalletSwitch();
      setWallet(session.wallet);
      setAccountId(session.accountId);
      localStorage.setItem('ledgerly.accountId', session.accountId);
    } catch (err: any) {
      setError(err?.message ?? 'Wallet switch failed');
    } finally {
      setConnecting(false);
    }
  }, []);

  return (
    <Ctx.Provider value={{
      wallet, accountId, connecting, error, providers, selectedWalletUuid,
      selectWallet, connect, disconnect, switchWallet: switchAccount,
    }}>
      {children}
    </Ctx.Provider>
  );
}

export const useWallet = () => useContext(Ctx);
