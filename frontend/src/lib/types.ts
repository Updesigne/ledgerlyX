export type Role = 'supplier' | 'buyer' | 'investor' | 'operator';

export interface PurchaseOrderRec {
  id: string; supplier: string; buyer: string;
  faceValue: string; financingRequested: string; procurementPayee: string;
  evidenceHash: string; status: string; fundedAmount: string;
  createdAt: string; txHash?: string;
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
  circuitName?: string;
  netlistSha256: string;
  inputsHex: string;
  outputsHex: string;
  tier?: number;
  advanceRateBps: number;
  discountFeeBps: number;
}

export interface QuoteRec {
  invoiceId: string; originationFeeBps: number; annualRateBps: number;
  riskAdjBps: number; timeCostBps: number; totalDiscountBps: number;
  purchasePrice: string; quoteHash: string; nonce: string; createdAt: string;
  source?: 'tapeout' | 'legacy';
  tapeOut?: TapeOutQuoteMeta;
}

export interface CircuitReplayResult {
  processor: string | null;
  circuitId: number | null;
  chainId: number;
  circuitName?: string;
  inputsHex: string;
  outputsHex: string;
  storedOutputsHex: string;
  tier?: number;
  match: boolean;
}

export interface TapeOutCircuitInfo {
  processor: string;
  circuitId: number;
  chainId: number;
  circuitName: string;
  netlistSha256: string;
  netlistLiveSha256: string;
  netlistVerified: boolean;
  netlistBytes: number;
  nIn: number;
  nOut: number;
  nState: number;
  gateCount: number;
}

export interface CircuitPreview {
  processor: string | null;
  circuitId: number | null;
  chainId: number;
  circuitName?: string;
  netlistSha256: string;
  faceValue: string;
  durationDays: number;
  buyerTier: number;
  buyerTierSource: 'default' | 'request';
  amountBucket: number;
  daysBucket: number;
  inputsHex: string;
  outputsHex: string;
  tier: number;
  advanceRateBps: number;
  discountFeeBps: number;
  riskAdjBps: number;
  purchasePrice: string;
}

export interface CapitalAccount {
  investor: string; available: string; reserved: string; deployed: string;
  policy: { maxPoSize?: string; maxInvoiceSize?: string; maxTenorDays?: number;
            minRiskTier?: number; maxPerOpportunityBps?: number; };
  source?: string;
}

export interface Milestone { type: string; evidenceHash: string; at: string; txHash: string; }

export interface Position {
  invoiceId: string; fundingType?: string; purchasePrice?: string;
  poPrincipalRetired?: string; poFeePaid?: string; supplierResidual?: string;
  partialCollected?: string; settled?: boolean; createdAt?: string; source?: string;
}

export interface PreparedCall {
  to: string; data: string; value: string; note?: string;
}

export interface PreparedBatch {
  transactions: PreparedCall[]; note?: string;
}

export interface PreparedAccept {
  typedData: {
    domain: Record<string, unknown>;
    types: Record<string, Array<{ name: string; type: string }>>;
    primaryType: string;
    message: Record<string, unknown>;
  };
  note?: string;
}

export interface IngestResult { ingested: boolean; events: number; }
