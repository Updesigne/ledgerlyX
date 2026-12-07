import { Router } from 'express';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { repo } from '../repositories/index.js';
import { viewMethod } from '../services/evm.js';

export const positionsRouter = Router();

positionsRouter.get('/po/:poId', asyncHandler(async (req, res) => {
  const poId = req.params.poId;
  try {
    const onChain = await viewMethod<any>('getPoPosition', { poId });
    if (onChain) {
      return res.json({
        source: 'chain',
        ...onChain,
        allocations: onChain.allocations?.map((a: any) => ({
          investor: a.investor,
          amount: a.amount,
        })),
      });
    }
  } catch { /* fallthrough */ }
  const data = await repo.positions.read();
  const hit = data.poFinancing[poId];
  if (!hit) throw new HttpError(404, 'PO position not found');
  res.json({ source: 'json-cache', ...hit });
}));

positionsRouter.get('/:invoiceId', asyncHandler(async (req, res) => {
  const invoiceId = req.params.invoiceId;
  try {
    const onChain = await viewMethod<any>('getInvoicePosition', { invoiceId });
    if (onChain) {
      return res.json({
        source: 'chain',
        invoiceId,
        poPositionId: onChain.poPositionId ?? null,
        allocations: onChain.allocations?.map((a: any) => ({
          investor: a.investor,
          amount: a.amount,
        })),
        purchasePrice: onChain.purchasePrice,
        partialCollected: onChain.partialCollected,
        settled: onChain.settled,
      });
    }
  } catch { /* fallthrough */ }
  const data = await repo.positions.read();
  const hit = data.invoiceAcquisition[invoiceId];
  if (!hit) throw new HttpError(404, 'Position not found');
  res.json({ source: 'json-cache', ...hit });
}));
