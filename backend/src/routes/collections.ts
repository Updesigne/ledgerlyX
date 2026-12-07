import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { repo } from '../repositories/index.js';
import { config } from '../config.js';
import { prepareCoreCall, prepareTokenCall, viewMethod } from '../services/evm.js';

export const collectionsRouter = Router();

const CollectionBody = z.object({
  amount: z.string().regex(/^\d+$/).refine((v) => BigInt(v) > 0n, 'amount must be > 0'),
});

collectionsRouter.get('/:invoiceId/prepare-payment', asyncHandler(async (req, res) => {
  const invoiceId = req.params.invoiceId;
  let status: string | undefined;
  let faceValue = '0';
  let debtor: string | undefined;
  try {
    const chain = await viewMethod<any>('getInvoice', { invoiceId });
    status = chain.status;
    faceValue = chain.faceValue;
    debtor = chain.debtor;
  } catch {
    const inv = await repo.invoices.read();
    const record = inv.invoices[invoiceId];
    if (!record) throw new HttpError(404, 'Invoice not found');
    status = record.status;
    faceValue = record.faceValue;
    debtor = record.debtor;
  }
  if (!status || !['AcquisitionActive', 'CollectionPartial'].includes(status)) {
    throw new HttpError(409, `Invoice is ${status ?? 'unknown'}, cannot accept collection`);
  }
  const amount = BigInt(faceValue);
  res.json({
    debtor,
    maxAmount: faceValue,
    transactions: [
      prepareTokenCall('approve', [config.coreAddress, amount], 'Approve the core contract to spend your mUSDC repayment.'),
      prepareCoreCall('collect', [invoiceId, amount], 'Submit the repayment from the recorded debtor wallet.'),
    ],
    note: 'The debtor must approve then call collect. Pass { amount } to POST /api/collections/:invoiceId/prepare-payment to repay a partial amount.',
  });
}));

collectionsRouter.post('/:invoiceId/prepare-payment', asyncHandler(async (req, res) => {
  const invoiceId = req.params.invoiceId;
  const { amount: raw } = CollectionBody.parse(req.body?.amount ? req.body : { amount: undefined });
  const amount = BigInt(raw);
  res.json({
    transactions: [
      prepareTokenCall('approve', [config.coreAddress, amount], 'Approve the core contract to spend your mUSDC repayment.'),
      prepareCoreCall('collect', [invoiceId, amount], 'Submit the repayment from the recorded debtor wallet.'),
    ],
  });
}));

collectionsRouter.get('/:invoiceId/status', asyncHandler(async (req, res) => {
  const invoiceId = req.params.invoiceId;
  let record: any;
  try {
    const chainInv = await viewMethod<any>('getInvoice', { invoiceId });
    const chainPos = await viewMethod<any>('getInvoicePosition', { invoiceId });
    record = {
      id: invoiceId,
      status: chainInv.status,
      faceValue: chainInv.faceValue,
      partialCollected: chainPos.partialCollected ?? '0',
      settled: chainPos.settled ?? chainInv.status === 'Settled',
    };
  } catch {
    const inv = await repo.invoices.read();
    record = inv.invoices[invoiceId];
    if (!record) throw new HttpError(404, 'Invoice not found');
    const pos = (await repo.positions.read()).invoiceAcquisition[invoiceId];
    record = {
      id: record.id,
      status: record.status,
      faceValue: record.faceValue,
      partialCollected: pos?.partialCollected ?? '0',
      settled: record.status === 'Settled',
    };
  }
  res.json({
    invoiceId: record.id,
    status: record.status,
    faceValue: record.faceValue,
    partialCollected: record.partialCollected,
    settled: record.settled,
  });
}));
