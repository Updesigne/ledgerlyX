import { describe, expect, it } from 'vitest';
import {
  hashInvoiceEvidence,
  hashPurchaseOrderEvidence,
} from '../src/services/evidence.js';

describe('evidence hashes', () => {
  it('creates a versioned SHA-256 digest for purchase-order evidence', () => {
    const evidence = {
      documentReference: ' PO-1 ',
      itemDescription: '  Steel bolts  ',
      quantity: '100',
      unit: 'boxes',
      expectedDeliveryDate: '2026-12-01',
    };
    const hash = hashPurchaseOrderEvidence(evidence);

    expect(hash).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(hashPurchaseOrderEvidence({ ...evidence, documentReference: 'PO-1' })).toBe(hash);
    expect(hashPurchaseOrderEvidence({ ...evidence, quantity: '101' })).not.toBe(hash);
  });

  it('creates a distinct hash for invoice evidence', () => {
    const evidence = {
      invoiceNumber: 'INV-1',
      issueDate: '2026-11-11',
      itemDescription: 'Steel bolts',
      quantity: '100',
      unit: 'boxes',
      deliveryDate: '2026-11-10',
      paymentTerms: 'Net 30',
      documentReference: 'invoice-1.pdf',
    };

    expect(hashInvoiceEvidence(evidence)).toMatch(/^sha256:[a-f0-9]{64}$/);
    expect(hashInvoiceEvidence(evidence)).not.toBe(hashPurchaseOrderEvidence({
      documentReference: 'invoice-1.pdf',
      itemDescription: 'Steel bolts',
      quantity: '100',
      unit: 'boxes',
      expectedDeliveryDate: '2026-11-10',
    }));
  });
});
