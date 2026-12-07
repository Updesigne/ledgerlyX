import { Router } from 'express';
import { requireOperatorKey } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { MilestoneBody } from '../schemas/index.js';
import { repo } from '../repositories/index.js';
import { callMethod, prepareCoreCall } from '../services/evm.js';
import { ingestTx } from '../services/chain-ingest.js';

export const tradesRouter = Router();

tradesRouter.get('/:poId/timeline', asyncHandler(async (req, res) => {
  const data = await repo.trades.read();
  res.json(data.milestones[req.params.poId] ?? []);
}));

tradesRouter.post('/:poId/milestones', requireOperatorKey, asyncHandler(async (req, res) => {
  const body = MilestoneBody.parse({ ...req.body, poId: req.params.poId });
  const result = await callMethod('recordMilestone', [body.poId, body.milestoneType, body.evidenceHash]);
  await ingestTx(result.transactionHash);
  res.json({ txHash: result.transactionHash });
}));

tradesRouter.post('/:poId/milestones/prepare', asyncHandler(async (req, res) => {
  const body = MilestoneBody.parse({ ...req.body, poId: req.params.poId });
  res.json({
    transactions: [
      prepareCoreCall(
        'recordMilestone',
        [body.poId, body.milestoneType, body.evidenceHash],
        'Sign from the supplier, buyer, or operator wallet.',
      ),
    ],
  });
}));
