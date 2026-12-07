'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { TxButton } from '@/components/TxButton';
import { api } from '@/lib/api';
import { toRaw, nowTs } from '@/lib/format';
import { useWallet } from '@/components/WalletProvider';

export default function NewPoPage() {
  const router = useRouter();
  const { accountId } = useWallet();
  const [id, setId] = useState(`po_${nowTs()}`);
  const [buyer, setBuyer] = useState('');
  const [face, setFace] = useState('20000');
  const [financing, setFinancing] = useState('16000');
  const [payee, setPayee] = useState('');
  const [evidence, setEvidence] = useState({
    documentReference: '',
    itemDescription: '',
    quantity: '1',
    unit: 'unit',
    expectedDeliveryDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
  });

  if (!accountId) return <div className="card">Connect a wallet first.</div>;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="text-xl font-semibold">New purchase order</h1>
      <div className="card space-y-3">
        <F label="PO ID" value={id} onChange={setId} />
        <F label="Buyer address" value={buyer} onChange={setBuyer} placeholder="0x..." />
        <F label="Face value (USDC)" value={face} onChange={setFace} />
        <F label="Financing requested (USDC)" value={financing} onChange={setFinancing} />
        <F label="Procurement payee" value={payee} onChange={setPayee} placeholder="0x..." />
        <hr className="border-edge" />
        <h2 className="text-sm font-semibold">Purchase order evidence</h2>
        <p className="text-xs text-slate-500">Enter document details. The backend hashes these fields and only the SHA-256 digest is stored on-chain.</p>
        <F label="PO document/reference number" value={evidence.documentReference} onChange={v => setEvidence({ ...evidence, documentReference: v })} placeholder="PO-2026-001" />
        <F label="Goods or services description" value={evidence.itemDescription} onChange={v => setEvidence({ ...evidence, itemDescription: v })} placeholder="Industrial fasteners" />
        <div className="grid grid-cols-2 gap-3">
          <F label="Quantity" value={evidence.quantity} onChange={v => setEvidence({ ...evidence, quantity: v })} placeholder="100" />
          <F label="Unit" value={evidence.unit} onChange={v => setEvidence({ ...evidence, unit: v })} placeholder="boxes" />
        </div>
        <div>
          <label className="label">Expected delivery date</label>
          <input type="date" className="field" value={evidence.expectedDeliveryDate} onChange={e => setEvidence({ ...evidence, expectedDeliveryDate: e.target.value })} />
        </div>
        <div className="pt-2">
          <TxButton
            label="Create purchase order"
            onPrepare={async () => api.prepareCreatePo({
              id, buyer, faceValue: toRaw(face), financingRequested: toRaw(financing),
              procurementPayee: payee, evidence,
            })}
            onSuccess={() => router.push('/supplier')}
          />
        </div>
        <p className="text-xs text-slate-500">The buyer must confirm this PO before the operator can verify and fund it.</p>
      </div>
    </div>
  );
}

function F({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label className="label">{label}</label>
      <input className="field" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}
