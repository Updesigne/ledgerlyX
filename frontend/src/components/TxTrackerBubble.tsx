'use client';
import React, { useState } from 'react';
import { useTxTracker } from './TxTrackerContext';
import { explorerTxUrl } from '@/lib/evm';

export function TxTrackerBubble() {
  const { transactions, clearTxs } = useTxTracker();
  const [open, setOpen] = useState(false);

  const count = transactions.length;

  return (
    <>
      {/* Floating Bubble */}
      <div className="fixed bottom-6 right-6 z-50">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="group relative flex items-center gap-2.5 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg transition-all duration-200 hover:bg-slate-800 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-accent/50"
          title="Session Transactions"
        >
          {/* Animated pulse indicator when count > 0 */}
          {count > 0 && (
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
            </span>
          )}

          <svg className="h-4 w-4 text-slate-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>

          <span>Session Txs</span>

          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1.5 text-xs font-semibold text-white">
            {count}
          </span>
        </button>
      </div>

      {/* Modal */}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-xl rounded-xl border border-edge bg-white p-6 shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-edge pb-4">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">Session Transactions</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  All transactions executed in this session on X Layer Testnet.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {count > 0 && (
                  <button
                    type="button"
                    onClick={clearTxs}
                    className="text-xs text-slate-400 hover:text-danger underline px-2 py-1"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                >
                  <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                  </svg>
                </button>
              </div>
            </div>

            {/* List */}
            <div className="mt-4 max-h-[60vh] overflow-y-auto divide-y divide-edge">
              {transactions.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <svg className="mx-auto h-8 w-8 text-slate-300 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                  <p className="text-sm">No transactions executed yet this session.</p>
                  <p className="text-xs text-slate-400 mt-1">Actions in Operator or Wallet views will record here.</p>
                </div>
              ) : (
                transactions.map((tx) => {
                  const explorerUrl = explorerTxUrl(tx.txHash);
                  const formattedTime = new Date(tx.timestamp).toLocaleTimeString();
                  return (
                    <div key={tx.id} className="py-3 flex items-start justify-between gap-4 hover:bg-slate-50 px-2 rounded-lg transition">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-slate-800 truncate">
                            {tx.description}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono uppercase text-slate-600">
                            {tx.source}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-500 truncate" title={tx.txHash}>
                            {tx.txHash.slice(0, 10)}...{tx.txHash.slice(-8)}
                          </span>
                          <span className="text-xs text-slate-400">· {formattedTime}</span>
                        </div>
                      </div>

                      <a
                        href={explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:text-indigo-700 hover:underline shrink-0 pt-1"
                      >
                        View in Explorer
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </a>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="mt-5 pt-3 border-t border-edge flex items-center justify-between text-xs text-slate-500">
              <span>Network: <strong className="font-mono text-slate-700">X Layer Testnet</strong></span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="btn py-1 px-3 text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

