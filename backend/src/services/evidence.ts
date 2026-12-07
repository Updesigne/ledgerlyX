import { createHash } from 'node:crypto';

export interface PurchaseOrderEvidence {
  documentReference: string;
  itemDescription: string;
  quantity: string;
  unit: string;
  expectedDeliveryDate: string;
}

export interface InvoiceEvidence {
  invoiceNumber: string;
  issueDate: string;
  itemDescription: string;
  quantity: string;
  unit: string;
  deliveryDate: string;
  paymentTerms: string;
  documentReference: string;
}

function clean(value: string): string {
  return value.trim().replace(/\s+/g, ' ');
}

function digest(values: string[]): string {
  return `sha256:${createHash('sha256').update(JSON.stringify(values), 'utf8').digest('hex')}`;
}

export function hashPurchaseOrderEvidence(evidence: PurchaseOrderEvidence): string {
  return digest([
    'ledgerly:purchase-order-evidence:v1',
    clean(evidence.documentReference),
    clean(evidence.itemDescription),
    clean(evidence.quantity),
    clean(evidence.unit),
    clean(evidence.expectedDeliveryDate),
  ]);
}

export function hashInvoiceEvidence(evidence: InvoiceEvidence): string {
  return digest([
    'ledgerly:invoice-evidence:v1',
    clean(evidence.invoiceNumber),
    clean(evidence.issueDate),
    clean(evidence.itemDescription),
    clean(evidence.quantity),
    clean(evidence.unit),
    clean(evidence.deliveryDate),
    clean(evidence.paymentTerms),
    clean(evidence.documentReference),
  ]);
}
