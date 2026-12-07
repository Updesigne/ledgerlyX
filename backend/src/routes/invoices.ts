import { Router } from 'express';
import { recoverTypedDataAddress, type Hex } from 'viem';
import { requireOperatorKey } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/error.js';
import {
  AcceptBody,
  AcceptSignatureBody,
  AcquireBody,
  EvmAddress,
  QuoteBody,
  SubmitInvoiceBody,
} from '../schemas/index.js';
import { repo } from '../repositories/index.js';
import { callMethod, prepareCoreCall, prepareTokenCall, viewMethod } from '../services/evm.js';
import { computeQuoteFromCircuit } from '../services/pricing.js';
import { deriveCircuitQuote, type CircuitQuoteResult } from '../services/tapeout.js';
import {
  acceptOfferTypedData,
  makeNonce,
  signQuote,
} from '../services/signing.js';
import { assignmentDocHash, noticeDocHash } from '../services/documents.js';
import { config } from '../config.js';
import { ingestTx } from '../services/chain-ingest.js';
import { hashInvoiceEvidence } from '../services/evidence.js';
import { logAcceptanceSignature } from '../services/tx-log.js';
import { computeProRata } from '../lib/allocations.js';

export const invoicesRouter = Router();

function toAllocationArgs(allocations: { investor: string; amount: string }[]) {
  return allocations.map((a) => ({
    investor: a.investor as `0x${string}`,
    amount: BigInt(a.amount),
  }));
}

invoicesRouter.get('/', asyncHandler(async (_req, res) => {
  const data = await repo.invoices.read();
  res.json(Object.values(data.invoices));
}));

invoicesRouter.get('/:id', asyncHandler(async (req, res) => {
  const data = await repo.invoices.read();
  const inv = data.invoices[req.params.id];
  if (!inv) throw new HttpError(404, 'Invoice not found');
  res.json(inv);
}));

invoicesRouter.post('/prepare-submit', asyncHandler(async (req, res) => {
  const body = SubmitInvoiceBody.parse(req.body);
  if (body.poId) {
    const po = await viewMethod<any>('getPurchaseOrder', { poId: body.poId });
    if (!po) throw new HttpError(404, `PO ${body.poId} was not found on-chain`);
    if (po.status !== 'Active') {
      throw new HttpError(
        409,
        `PO ${body.poId} is ${po.status || 'not active'}; a PO-backed invoice can only be submitted after the PO opportunity has been funded and is Active.`,
      );
    }
    if (po.buyer.toLowerCase() !== body.debtor.toLowerCase()) {
      throw new HttpError(400, `Invoice debtor must match PO buyer ${po.buyer}`);
    }
  }
  const evidenceHash = hashInvoiceEvidence(body.evidence);
  res.json({
    transactions: [
      prepareCoreCall(
        'submitInvoice',
        [body.id, body.debtor, body.poId ?? '', BigInt(body.faceValue), BigInt(body.dueDate), evidenceHash],
        'Submit the invoice from the supplier wallet.',
      ),
    ],
  });
}));

invoicesRouter.post('/prepare-confirm', asyncHandler(async (req, res) => {
  const { invoiceId } = AcceptBody.parse(req.body);
  res.json({
    transactions: [
      prepareCoreCall('confirmInvoice', [invoiceId], 'Only the recorded debtor can confirm this invoice.'),
    ],
  });
}));

invoicesRouter.post('/:id/verify', requireOperatorKey, asyncHandler(async (req, res) => {
  const result = await callMethod('verifyInvoice', [req.params.id]);
  await ingestTx(result.transactionHash);
  res.json({ txHash: result.transactionHash });
}));

invoicesRouter.post('/:id/quote', requireOperatorKey, asyncHandler(async (req, res) => {
  const { invoiceId } = QuoteBody.parse({ ...req.body, invoiceId: req.params.id });
  const inv = await viewMethod<any>('getInvoice', { invoiceId });
  if (!inv) throw new HttpError(404, 'Invoice not found on chain');

  const faceValue = BigInt(inv.faceValue);
  const durationDays = Number(inv.durationDays);
  const tier = Number((await viewMethod<number | null>('getBuyerTier', { buyer: inv.debtor })) ?? 0);
  if (!Number.isInteger(tier) || tier < 0 || tier > 2) {
    throw new HttpError(409, `Buyer tier ${tier} is outside the circuit's 0..2 range`);
  }

  // Pricing comes from the TapeOut circuit only. The oracle signs these exact
  // derived fields; the contract continues to enforce the oracle signature.
  let circuit: CircuitQuoteResult;
  try {
    circuit = await deriveCircuitQuote({ faceValue, durationDays, tier });
  } catch (err: any) {
    throw new HttpError(502, `TapeOut circuit eval failed: ${err?.message ?? String(err)}`);
  }
  const pricing = computeQuoteFromCircuit(faceValue, durationDays, circuit);

  const tapeOut = {
    processor: circuit.processor,
    circuitId: circuit.circuitId,
    chainId: circuit.chainId,
    circuitName: circuit.circuitName,
    netlistSha256: circuit.netlistSha256,
    inputsHex: circuit.inputsHex,
    outputsHex: circuit.outputsHex,
    tier: circuit.tier,
    advanceRateBps: circuit.advanceRateBps,
    discountFeeBps: circuit.discountFeeBps,
  };

  const nonce = makeNonce();
  const signed = await signQuote({
    invoiceId,
    originationFeeBps: pricing.originationFeeBps,
    annualRateBps: pricing.annualRateBps,
    riskAdjBps: pricing.riskAdjBps,
    purchasePrice: pricing.purchasePrice,
    nonce,
  });

  const result = await callMethod('recordQuote', [
    invoiceId,
    pricing.originationFeeBps,
    pricing.annualRateBps,
    pricing.riskAdjBps,
    BigInt(pricing.purchasePrice),
    nonce,
    signed.oracleSignature,
  ]);
  await ingestTx(result.transactionHash);

  await repo.quotes.mutate((d) => {
    d.quotes[invoiceId] = {
      invoiceId, ...pricing,
      quoteHash: signed.quoteHash, nonce,
      oraclePubkeyHex: config.oracleAddress,
      oracleSigHex: signed.oracleSignature,
      createdAt: new Date().toISOString(),
      source: 'tapeout',
      tapeOut,
    };
  });

  res.json({ txHash: result.transactionHash, pricing, quoteHash: signed.quoteHash, tapeOut });
}));

invoicesRouter.post('/:id/prepare-accept', asyncHandler(async (req, res) => {
  const { invoiceId, supplier } = AcceptBody.extend({ supplier: EvmAddress.optional() })
    .parse({ ...req.body, invoiceId: req.params.id });
  const quotes = await repo.quotes.read();
  const quote = quotes.quotes[invoiceId];
  if (!quote) throw new HttpError(409, 'No quote recorded for this invoice yet');
  const inv = await viewMethod<any>('getInvoice', { invoiceId });
  if (!inv) throw new HttpError(404, 'Invoice not found on chain');
  if (supplier && supplier.toLowerCase() !== inv.supplier.toLowerCase()) {
    throw new HttpError(
      409,
      `Only the invoice supplier (${inv.supplier}) can accept this quote. The connected wallet is ${supplier}.`,
    );
  }

  const docHash = assignmentDocHash(invoiceId, inv.supplier, inv.faceValue);
  res.json({
    typedData: acceptOfferTypedData(invoiceId, docHash, quote.quoteHash as Hex),
    note: 'Supplier: sign this EIP-712 typed data with the invoice supplier wallet, then POST the signature to /api/invoices/:id/prepare-accept-tx.',
  });
}));

invoicesRouter.post('/:id/prepare-accept-tx', asyncHandler(async (req, res) => {
  const { invoiceId, signature } = AcceptSignatureBody.parse({ ...req.body, invoiceId: req.params.id });
  const quotes = await repo.quotes.read();
  const quote = quotes.quotes[invoiceId];
  if (!quote) throw new HttpError(409, 'No quote recorded for this invoice yet');
  const inv = await viewMethod<any>('getInvoice', { invoiceId });
  if (!inv) throw new HttpError(404, 'Invoice not found on chain');
  const docHash = assignmentDocHash(invoiceId, inv.supplier, inv.faceValue);
  const typedData = acceptOfferTypedData(invoiceId, docHash, quote.quoteHash as Hex);

  // The contract checks this too, but validating here avoids burning gas on a
  // guaranteed revert and tells the user which wallet actually signed.
  let signer: Hex;
  try {
    signer = await recoverTypedDataAddress({ ...typedData, signature: signature as Hex } as any);
  } catch {
    throw new HttpError(400, 'The acceptance signature could not be recovered');
  }
  if (signer.toLowerCase() !== inv.supplier.toLowerCase()) {
    logAcceptanceSignature({
      invoiceId,
      expectedSupplier: inv.supplier,
      recoveredSigner: signer,
      valid: false,
    });
    throw new HttpError(
      400,
      `Acceptance was signed by ${signer}, not by the invoice supplier ${inv.supplier}. The wallet displayed in the app is not the account that produced this signature: select ${inv.supplier} as the active account in the wallet extension, then sign again.`,
    );
  }
  logAcceptanceSignature({
    invoiceId,
    expectedSupplier: inv.supplier,
    recoveredSigner: signer,
    valid: true,
  });

  res.json({
    transactions: [
      prepareCoreCall(
        'acceptOffer',
        [invoiceId, quote.quoteHash, docHash, signature],
        'Submit the supplier-signed acceptance from the supplier wallet.',
      ),
    ],
  });
}));

invoicesRouter.post('/:id/prepare-acknowledge', asyncHandler(async (req, res) => {
  const { invoiceId, buyer } = AcceptBody.extend({ buyer: EvmAddress.optional() })
    .parse({ ...req.body, invoiceId: req.params.id });
  const inv = await viewMethod<any>('getInvoice', { invoiceId });
  if (!inv) throw new HttpError(404, 'Invoice not found on chain');
  if (buyer && buyer.toLowerCase() !== inv.debtor.toLowerCase()) {
    throw new HttpError(
      409,
      `Only the invoice debtor (${inv.debtor}) can acknowledge the assignment. The connected wallet is ${buyer}.`,
    );
  }
  const notice = noticeDocHash(invoiceId, inv.debtor, config.coreAddress);
  res.json({
    transactions: [
      prepareCoreCall(
        'acknowledgeAssignment',
        [invoiceId, notice],
        'Only the recorded debtor can acknowledge the assignment notice.',
      ),
    ],
  });
}));

invoicesRouter.post('/:id/record-assignment', requireOperatorKey, asyncHandler(async (req, res) => {
  const result = await callMethod('recordAssignment', [req.params.id]);
  await ingestTx(result.transactionHash);
  res.json({ txHash: result.transactionHash });
}));

invoicesRouter.post('/:id/acquire', requireOperatorKey, asyncHandler(async (req, res) => {
  const { invoiceId } = AcquireBody.parse({ ...req.body, invoiceId: req.params.id });
  const quotes = await repo.quotes.read();
  const quote = quotes.quotes[invoiceId];
  if (!quote) throw new HttpError(409, 'No quote recorded for this invoice yet');
  const target = BigInt(quote.purchasePrice);

  let allocations = req.body.allocations as { investor: string; amount: string }[] | undefined;
  if (!allocations) {
    const { accounts } = await repo.investors.read();
    allocations = computeProRata(
      Object.values(accounts)
        .map((a) => ({ investor: a.investor, amount: a.available }))
        .filter((a) => BigInt(a.amount) > 0n),
      target,
    );
  }
  const total = allocations.reduce((s, a) => s + BigInt(a.amount), 0n);
  if (total !== target) {
    throw new HttpError(400, `Allocations total ${total} != purchase_price ${target}`);
  }

  const result = await callMethod('executeAcquisition', [invoiceId, toAllocationArgs(allocations)]);
  await ingestTx(result.transactionHash);

  const flows = await repo.flows.read();
  const last = flows.events[flows.events.length - 1];
  const shortfall = last?.event === 'TakeoutShortfall' ? last.data : null;

  res.json({ txHash: result.transactionHash, allocations, shortfall });
}));

invoicesRouter.get('/:id/prepare-topup', asyncHandler(async (req, res) => {
  const { invoiceId } = AcceptBody.parse({ ...req.body, invoiceId: req.params.id });
  const flows = await repo.flows.read();
  const shortfallEvent = [...flows.events]
    .reverse()
    .find((e: any) => e.event === 'TakeoutShortfall' && e.data.invoiceId === invoiceId);
  if (!shortfallEvent) throw new HttpError(409, 'No shortfall on record for this invoice');
  const amount = BigInt(shortfallEvent.data.shortfall);

  res.json({
    transactions: [
      prepareTokenCall('approve', [config.coreAddress, amount], 'Approve the core contract to spend your top-up mUSDC.'),
      prepareCoreCall('topUp', [invoiceId, amount], 'Submit the top-up from the supplier wallet.'),
    ],
  });
}));

