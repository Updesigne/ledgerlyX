import { read, mutate } from './store.js';

export interface Actor {
  id: string;
  role: 'supplier' | 'buyer' | 'logistics' | 'operator' | 'investor';
  displayName: string;
  address: string;
  riskTier?: number;
}

export interface PurchaseOrderRec {
  id: string; supplier: string; buyer: string;
  faceValue: string; financingRequested: string;
  procurementPayee?: string; evidenceHash?: string;
  status: string; fundedAmount: string; createdAt: string; txHash?: string;
}

export interface InvoiceRec {
  id: string; supplier: string; debtor: string; poId: string | null;
  faceValue: string; durationDays: number;
  acquisitionType: 'po_backed' | 'direct';
  status: string; createdAt: string;
}

export interface TapeOutQuoteMeta {
  processor: string | null;
  circuitId: number | null;
  chainId: number;
  netlistSha256: string;
  circuitName: string;
  inputsHex: string;
  outputsHex: string;
  tier: number;
  advanceRateBps: number;
  discountFeeBps: number;
}

export interface QuoteRec {
  invoiceId: string; originationFeeBps: number; annualRateBps: number;
  riskAdjBps: number; timeCostBps: number; totalDiscountBps: number;
  purchasePrice: string; quoteHash: string; nonce: string;
  oraclePubkeyHex?: string; oracleSigHex?: string; createdAt: string;
  source?: 'tapeout' | 'legacy';
  tapeOut?: TapeOutQuoteMeta;
}

export interface AssignmentRec {
  invoiceId: string; assignmentDocHash: string;
  noticeHash?: string; supplierPubkey?: string; supplierSig?: string;
  buyerAcknowledged?: boolean; createdAt: string;
}

export interface InvestorRec {
  investor: string; displayName: string;
  available: string; reserved: string; deployed: string;
  policy: {
    maxPoSize: string; maxInvoiceSize: string;
    maxTenorDays: number; minRiskTier: number; maxPerOpportunityBps: number;
  };
  createdAt: string;
}

export interface PoPositionRec {
  id: string; poId: string;
  allocations: { investor: string; amount: string }[];
  totalDeployed: string; repaid: boolean;
}

export interface InvoicePositionRec {
  invoiceId: string; fundingType?: string;
  purchasePrice?: string; poPrincipalRetired?: string;
  poFeePaid?: string; supplierResidual?: string;
  partialCollected?: string; settled?: boolean; createdAt?: string;
}

export interface FlowRec { events: any[]; transactions: any[]; }

export const initial = {
  actors: { actors: {} as Record<string, Actor> },
  purchaseOrders: { pos: {} as Record<string, PurchaseOrderRec> },
  trades: { milestones: {} as Record<string, any[]> },
  verification: { reports: [] as any[], riskTiers: {} as Record<string, number> },
  invoices: { invoices: {} as Record<string, InvoiceRec> },
  quotes: { quotes: {} as Record<string, QuoteRec> },
  assignments: { assignments: {} as Record<string, AssignmentRec> },
  investors: { accounts: {} as Record<string, InvestorRec> },
  positions: {
    poFinancing: {} as Record<string, PoPositionRec>,
    invoiceAcquisition: {} as Record<string, InvoicePositionRec>,
  },
  flows: { events: [], transactions: [] } as FlowRec,
};

export const repo = {
  actors:      { read: () => read('actors', initial.actors),           mutate: (fn: (d: typeof initial.actors) => void) => mutate('actors', initial.actors, fn) },
  purchaseOrders: { read: () => read('purchase-orders', initial.purchaseOrders), mutate: (fn: (d: typeof initial.purchaseOrders) => void) => mutate('purchase-orders', initial.purchaseOrders, fn) },
  trades:      { read: () => read('trades', initial.trades),           mutate: (fn: (d: typeof initial.trades) => void) => mutate('trades', initial.trades, fn) },
  verification:{ read: () => read('verification', initial.verification), mutate: (fn: (d: typeof initial.verification) => void) => mutate('verification', initial.verification, fn) },
  invoices:    { read: () => read('invoices', initial.invoices),       mutate: (fn: (d: typeof initial.invoices) => void) => mutate('invoices', initial.invoices, fn) },
  quotes:      { read: () => read('quotes', initial.quotes),           mutate: (fn: (d: typeof initial.quotes) => void) => mutate('quotes', initial.quotes, fn) },
  assignments: { read: () => read('assignments', initial.assignments), mutate: (fn: (d: typeof initial.assignments) => void) => mutate('assignments', initial.assignments, fn) },
  investors:   { read: () => read('investors', initial.investors),     mutate: (fn: (d: typeof initial.investors) => void) => mutate('investors', initial.investors, fn) },
  positions:   { read: () => read('positions', initial.positions),     mutate: (fn: (d: typeof initial.positions) => void) => mutate('positions', initial.positions, fn) },
  flows:       { read: () => read('flows', initial.flows),             mutate: (fn: (d: typeof initial.flows) => void) => mutate('flows', initial.flows, fn) },
};
