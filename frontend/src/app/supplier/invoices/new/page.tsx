'use client';
import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { TxButton } from '@/components/TxButton';
import { api } from '@/lib/api';
import { toRaw, nowTs, daysFromNow } from '@/lib/format';
import { useWallet } from '@/components/WalletProvider';
import { PathBadge } from '@/components/PathBadge';
import { CircuitProofCard } from '@/components/CircuitProofCard';

function NewInvoiceForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { accountId } = useWallet();
  const [usePO, setUsePO] = useState<boolean>(!!params.get('poId'));
  const [id, setId] = useState(`inv_${nowTs()}`);
  const [debtor, setDebtor] = useState('');
  const [poId, setPoId] = useState(params.get('poId') ?? '');
  const [face, setFace] = useState('25000');
  const [durationDays, setDurationDays] = useState(90);
  const today = new Date().toISOString().slice(0, 10);
  const [evidence, setEvidence] = useState({
    invoiceNumber: `INV-${nowTs()}`,
    issueDate: today,
    itemDescription: '',
    quantity: '1',
    unit: 'unit',
    deliveryDate: today,
    paymentTerms: 'Net 30',
    documentReference: '',
  });

  const acquisitionType = usePO ? 'po_backed' : 'direct';
  const dueDate = daysFromNow(durationDays);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">New invoice</h1>
        <PathBadge type={acquisitionType} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        {accountId ? (
          <div className="card space-y-3">
            <div className="flex gap-2">
              <button className={`flex-1 rounded-md border px-3 py-2 text-sm ${!usePO ? 'border-accent bg-indigo-50 font-semibold text-accent' : 'border-edge'}`} onClick={() => setUsePO(false)}>
                Direct invoice
                <div className="text-xs text-slate-500">No PO — invoice buyers fund straight to you</div>
              </button>
              <button className={`flex-1 rounded-md border px-3 py-2 text-sm ${usePO ? 'border-accent bg-indigo-50 font-semibold text-accent' : 'border-edge'}`} onClick={() => setUsePO(true)}>
                PO-backed
                <div className="text-xs text-slate-500">Requires a funded, Active PO; takeout retires the facility first</div>
              </button>
            </div>
            <F label="Invoice ID" value={id} onChange={setId} />
            <F label="Debtor (buyer) address" value={debtor} onChange={setDebtor} placeholder="0x..." />
            {usePO && <F label="PO ID" value={poId} onChange={setPoId} />}
            <F label="Face value (USDC)" value={face} onChange={setFace} />
            <div>
              <label className="label">Tenor (days)</label>
              <input type="number" className="field" value={durationDays} onChange={e => setDurationDays(parseInt(e.target.value || '0', 10))} />
              <div className="mono mt-1 text-xs text-slate-500">due {new Date(dueDate * 1000).toLocaleDateString()}</div>
            </div>
            <hr className="border-edge" />
            <h2 className="text-sm font-semibold">Invoice evidence</h2>
            <p className="text-xs text-slate-500">Enter invoice and delivery details. The backend hashes these fields and only the SHA-256 digest is stored on-chain.</p>
            <F label="Invoice number" value={evidence.invoiceNumber} onChange={v => setEvidence({ ...evidence, invoiceNumber: v })} />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label">Issue date</label>
                <input type="date" className="field" value={evidence.issueDate} onChange={e => setEvidence({ ...evidence, issueDate: e.target.value })} />
              </div>
              <div>
                <label className="label">Delivery/service date</label>
                <input type="date" className="field" value={evidence.deliveryDate} onChange={e => setEvidence({ ...evidence, deliveryDate: e.target.value })} />
              </div>
            </div>
            <F label="Goods or services description" value={evidence.itemDescription} onChange={v => setEvidence({ ...evidence, itemDescription: v })} placeholder="Industrial fasteners" />
            <div className="grid grid-cols-2 gap-3">
              <F label="Quantity" value={evidence.quantity} onChange={v => setEvidence({ ...evidence, quantity: v })} placeholder="100" />
              <F label="Unit" value={evidence.unit} onChange={v => setEvidence({ ...evidence, unit: v })} placeholder="boxes" />
            </div>
            <F label="Payment terms" value={evidence.paymentTerms} onChange={v => setEvidence({ ...evidence, paymentTerms: v })} placeholder="Net 30" />
            <F label="Source document/reference" value={evidence.documentReference} onChange={v => setEvidence({ ...evidence, documentReference: v })} placeholder="invoice.pdf or secure document ID" />
            <div className="pt-2">
              <TxButton
                label={`Submit ${acquisitionType === 'direct' ? 'direct' : 'PO-backed'} invoice`}
                onPrepare={async () => api.prepareSubmitInvoice({
                  id, debtor, poId: usePO ? poId : null,
                  faceValue: toRaw(face), dueDate, evidence,
                })}
                onSuccess={() => router.push(`/supplier/invoices/${id}`)}
              />
            </div>
          </div>
        ) : (
          <div className="card">
            <div className="text-sm font-semibold">Connect a wallet to submit</div>
            <p className="mt-1 text-sm text-slate-500">
              The circuit panel stays live and read-only while you review how the invoice would be priced.
            </p>
          </div>
        )}
        <CircuitProofCard faceValue={toRaw(face)} durationDays={durationDays} />
      </div>
    </div>
  );
}

export default function NewInvoicePage() {
  return (
    <Suspense fallback={<div className="card">Loading invoice form…</div>}>
      <NewInvoiceForm />
    </Suspense>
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
