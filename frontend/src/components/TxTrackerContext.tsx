'use client';
import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

export interface TxRecord {
  id: string;
  txHash: string;
  description: string;
  timestamp: number;
  source: 'wallet' | 'operator';
  status: 'confirmed' | 'failed' | 'pending';
}

interface TxContextType {
  transactions: TxRecord[];
  addTx: (tx: Omit<TxRecord, 'id' | 'timestamp'>) => void;
  clearTxs: () => void;
}

const TxContext = createContext<TxContextType | null>(null);

const STORAGE_KEY = 'ledgerly_session_txs';

export function TxTrackerProvider({ children }: { children: React.ReactNode }) {
  const [transactions, setTransactions] = useState<TxRecord[]>([]);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        setTransactions(JSON.parse(stored));
      }
    } catch {}
  }, []);

  const addTx = useCallback((tx: Omit<TxRecord, 'id' | 'timestamp'>) => {
    const record: TxRecord = {
      ...tx,
      id: `${tx.txHash}-${Date.now()}`,
      timestamp: Date.now(),
    };
    setTransactions((prev) => {
      if (prev.some((t) => t.txHash === record.txHash)) {
        return prev;
      }
      const updated = [record, ...prev];
      try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const clearTxs = useCallback(() => {
    setTransactions([]);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {}
  }, []);

  return (
    <TxContext.Provider value={{ transactions, addTx, clearTxs }}>
      {children}
    </TxContext.Provider>
  );
}

export function useTxTracker() {
  const ctx = useContext(TxContext);
  if (!ctx) {
    return {
      transactions: [],
      addTx: () => {},
      clearTxs: () => {},
    };
  }
  return ctx;
}

