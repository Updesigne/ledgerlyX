import type {
  CapitalAccount, CircuitPreview, CircuitReplayResult, IngestResult, InvoiceRec, Milestone,
  Position, PreparedAccept, PreparedBatch, PurchaseOrderRec, QuoteRec, TapeOutCircuitInfo,
} from './types';

const API = process.env.NEXT_PUBLIC_API_URL!;
const OP_KEY = process.env.NEXT_PUBLIC_OPERATOR_KEY!;

async function request<T>(
  path: string,
  init?: RequestInit & { operator?: boolean },
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (init?.operator) headers['X-Operator-Key'] = OP_KEY;
  const res = await fetch(`${API}${path}`, { cache: 'no-store', ...init, headers });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error((body && (body.error || body.message)) || `${res.status}`);
  return body as T;
}

export const api = {
  listPos: () => request<PurchaseOrderRec[]>('/api/pos'),
  prepareCreatePo: (b: any) =>
    request<PreparedBatch>('/api/pos/prepare-create', { method: 'POST', body: JSON.stringify(b) }),
  prepareConfirmPo: (poId: string) =>
    request<PreparedBatch>('/api/pos/prepare-confirm', { method: 'POST', body: JSON.stringify({ poId }) }),
  operatorVerifyPo: (id: string) =>
    request<{ txHash: string }>(`/api/pos/${id}/verify`, { method: 'POST', operator: true }),
  operatorOpenPo: (id: string) =>
    request<{ txHash: string }>(`/api/pos/${id}/open-opportunity`, { method: 'POST', operator: true }),
  operatorFundPo: (id: string, allocations?: any[]) =>
    request<{ txHash: string }>(`/api/pos/${id}/fund`, { method: 'POST', operator: true, body: JSON.stringify({ allocations }) }),

  getTimeline: (poId: string) => request<Milestone[]>(`/api/trades/${poId}/timeline`),
  prepareMilestone: (poId: string, milestoneType: string, evidenceHash: string) =>
    request<PreparedBatch>(`/api/trades/${poId}/milestones/prepare`, {
      method: 'POST', body: JSON.stringify({ poId, milestoneType, evidenceHash }),
    }),

  listInvoices: () => request<InvoiceRec[]>('/api/invoices'),
  getInvoice: (id: string) => request<InvoiceRec>(`/api/invoices/${id}`),
  prepareSubmitInvoice: (b: any) =>
    request<PreparedBatch>('/api/invoices/prepare-submit', { method: 'POST', body: JSON.stringify(b) }),
  prepareConfirmInvoice: (invoiceId: string) =>
    request<PreparedBatch>('/api/invoices/prepare-confirm', { method: 'POST', body: JSON.stringify({ invoiceId }) }),
  operatorVerifyInvoice: (id: string) =>
    request<{ txHash: string }>(`/api/invoices/${id}/verify`, { method: 'POST', operator: true }),
  operatorQuote: (id: string) =>
    request<{ txHash: string; pricing: any; quoteHash: string }>(`/api/invoices/${id}/quote`, { method: 'POST', operator: true }),
  getQuote: async (id: string): Promise<QuoteRec | null> => {
    try { return await request<QuoteRec>(`/api/quotes/${id}`); } catch { return null; }
  },
  getCircuitInfo: () => request<TapeOutCircuitInfo>('/api/tapeout/circuit'),
  previewCircuit: (b: { faceValue: string; durationDays: number; buyerTier?: number }) =>
    request<CircuitPreview>('/api/tapeout/preview', {
      method: 'POST', body: JSON.stringify(b),
    }),
  replayCircuit: (id: string) =>
    request<CircuitReplayResult>(`/api/quotes/${id}/replay`, { method: 'POST' }),
  prepareAccept: (id: string, supplier?: string) =>
    request<PreparedAccept>(`/api/invoices/${id}/prepare-accept`, {
      method: 'POST', body: JSON.stringify({ invoiceId: id, supplier }),
    }),
  prepareAcceptTx: (id: string, signature: string) =>
    request<PreparedBatch>(`/api/invoices/${id}/prepare-accept-tx`, {
      method: 'POST', body: JSON.stringify({ invoiceId: id, signature }),
    }),
  prepareAcknowledge: (id: string, buyer?: string) =>
    request<PreparedBatch>(`/api/invoices/${id}/prepare-acknowledge`, {
      method: 'POST', body: JSON.stringify({ invoiceId: id, buyer }),
    }),
  operatorRecordAssignment: (id: string) =>
    request<{ txHash: string }>(`/api/invoices/${id}/record-assignment`, { method: 'POST', operator: true }),
  operatorAcquire: (id: string, allocations?: any[]) =>
    request<{ txHash: string; shortfall: any }>(`/api/invoices/${id}/acquire`, {
      method: 'POST', operator: true, body: JSON.stringify({ allocations }),
    }),
  prepareTopup: (id: string) =>
    request<PreparedBatch>(`/api/invoices/${id}/prepare-topup`, {
      method: 'GET',
    }),

  getPosition: (invoiceId: string) => request<Position>(`/api/positions/${invoiceId}`),
  preparePayment: (id: string, amount?: string) => amount
    ? request<PreparedBatch>(`/api/collections/${id}/prepare-payment`, {
        method: 'POST', body: JSON.stringify({ amount }),
      })
    : request<PreparedBatch>(`/api/collections/${id}/prepare-payment`),

  prepareCapitalAccount: (b: any) =>
    request<PreparedBatch>('/api/investors/prepare-capital-account', { method: 'POST', body: JSON.stringify(b) }),
  prepareUpdatePolicy: (b: any) =>
    request<PreparedBatch>('/api/investors/prepare-update-policy', { method: 'POST', body: JSON.stringify(b) }),
  syncPolicy: (investor: string) =>
    request<{ synced: boolean }>('/api/investors/sync-policy', { method: 'POST', body: JSON.stringify({ investor }) }),
  prepareDepositCapital: (amount: string) =>
    request<PreparedBatch>('/api/investors/prepare-deposit', { method: 'POST', body: JSON.stringify({ amount }) }),
  prepareMintUsdc: (account: string, amount: string) =>
    request<PreparedBatch>('/api/investors/prepare-mint-usdc', { method: 'POST', body: JSON.stringify({ account, amount }) }),
  getCapital: (investor: string) => request<CapitalAccount>(`/api/investors/${investor}/capital`),

  ingest: (txHash: string, signerId: string) =>
    request<IngestResult>(`/api/ingest/${txHash}`, {
      method: 'POST', body: JSON.stringify({ signerId }),
    }),
};
