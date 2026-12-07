'use client';
import { WalletProvider } from '@/components/WalletProvider';
import { TxTrackerProvider } from '@/components/TxTrackerContext';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <WalletProvider>
      <TxTrackerProvider>{children}</TxTrackerProvider>
    </WalletProvider>
  );
}
