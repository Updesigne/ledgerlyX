import { z } from 'zod';
import { isAddress } from 'viem';

export const EvmAddress = z.string().refine((v) => isAddress(v), 'Invalid EVM address');
const HexSignature = z.string().regex(/^0x[0-9a-fA-F]+$/);

export const PolicySchema = z.object({
  maxPoSize: z.string().regex(/^\d+$/),
  maxInvoiceSize: z.string().regex(/^\d+$/),
  maxTenorDays: z.number().int().min(1).max(365),
  minRiskTier: z.number().int().min(0).max(2),
  maxPerOpportunityBps: z.number().int().min(1).max(10_000),
});

export const CreateCapitalAccountBody = z.object({
  amount: z.string().regex(/^\d+$/).refine((v) => BigInt(v) > 0n, 'amount must be > 0'),
  policy: PolicySchema,
  displayName: z.string().min(1).max(80).optional(),
});

export const CreatePoBody = z.object({
  id: z.string().min(1),
  buyer: EvmAddress,
  faceValue: z.string().regex(/^\d+$/),
  financingRequested: z.string().regex(/^\d+$/),
  procurementPayee: EvmAddress,
  evidence: z.object({
    documentReference: z.string().trim().min(1).max(500),
    itemDescription: z.string().trim().min(1).max(1000),
    quantity: z.string().trim().min(1).max(100),
    unit: z.string().trim().min(1).max(80),
    expectedDeliveryDate: z.string().date(),
  }),
});

export const VerifyPoBody = z.object({ poId: z.string().min(1) });
export const FundPoBody = z.object({
  poId: z.string().min(1),
  allocations: z.array(z.object({
    investor: EvmAddress, amount: z.string().regex(/^\d+$/),
  })).optional(),
});

export const SubmitInvoiceBody = z.object({
  id: z.string().min(1),
  debtor: EvmAddress,
  poId: z.string().min(1).nullable(),
  faceValue: z.string().regex(/^\d+$/),
  dueDate: z.number().int().positive(),
  evidence: z.object({
    invoiceNumber: z.string().trim().min(1).max(120),
    issueDate: z.string().date(),
    itemDescription: z.string().trim().min(1).max(1000),
    quantity: z.string().trim().min(1).max(100),
    unit: z.string().trim().min(1).max(80),
    deliveryDate: z.string().date(),
    paymentTerms: z.string().trim().min(1).max(300),
    documentReference: z.string().trim().min(1).max(500),
  }),
});

export const QuoteBody = z.object({
  invoiceId: z.string().min(1),
  debtorTier: z.number().int().min(0).max(2).optional(),
});

export const CircuitPreviewBody = z.object({
  faceValue: z.string().regex(/^\d+$/).refine((v) => BigInt(v) > 0n, 'faceValue must be > 0'),
  durationDays: z.number().int().min(1).max(365),
  buyerTier: z.number().int().min(0).max(2).optional(),
});

export const AcceptBody = z.object({ invoiceId: z.string().min(1) });
export const AcceptSignatureBody = z.object({
  invoiceId: z.string().min(1),
  signature: HexSignature,
});

export const AcquireBody = z.object({
  invoiceId: z.string().min(1),
  allocations: z.array(z.object({
    investor: EvmAddress, amount: z.string().regex(/^\d+$/),
  })).optional(),
});

export const MilestoneBody = z.object({
  poId: z.string().min(1),
  milestoneType: z.enum([
    'PurchaseOrderIssued', 'ProcurementCompleted', 'GoodsDispatched',
    'GoodsDelivered', 'GoodsAccepted',
  ]),
  evidenceHash: z.string().min(1),
});
