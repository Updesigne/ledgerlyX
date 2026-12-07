import { Router } from 'express';
import { requireOperatorKey } from '../middleware/auth.js';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { CreatePoBody, FundPoBody, VerifyPoBody } from '../schemas/index.js';
import { repo } from '../repositories/index.js';
import { callMethod, prepareCoreCall, viewMethod } from '../services/evm.js';
import { ingestTx } from '../services/chain-ingest.js';
import { hashPurchaseOrderEvidence } from '../services/evidence.js';
import { Mutex } from '../repositories/mutex.js';
import { computeProRata } from '../lib/allocations.js';

export const posRouter = Router();
const poActionLocks = new Map<string, Mutex>();

function withPoActionLock<T>(poId: string, action: () => Promise<T>): Promise<T> {
  let mutex = poActionLocks.get(poId);
  if (!mutex) {
    mutex = new Mutex();
    poActionLocks.set(poId, mutex);
  }
  return mutex.run(action);
}

async function syncPoProjection(po: any): Promise<void> {
  await repo.purchaseOrders.mutate((data) => {
    const current = data.pos[po.id];
    if (!current) return;
    current.status = po.status;
    current.fundedAmount = po.fundedAmount ?? current.fundedAmount;
  });
}

async function knownPoActionTx(poId: string, events: string[]): Promise<string | null> {
  const { events: storedEvents } = await repo.flows.read();
  const match = [...storedEvents].reverse().find((event: any) =>
    events.includes(event.event) && event.data?.poId === poId,
  );
  return match?.txHash ?? null;
}

async function recoverCompletedAction(
  poId: string,
  completedStatuses: string[],
  completedEvents: string[],
): Promise<string | null> {
  const po = await viewMethod<any>('getPurchaseOrder', { poId });
  if (!po || !completedStatuses.includes(po.status)) return null;
  await syncPoProjection(po);
  return knownPoActionTx(poId, completedEvents);
}

posRouter.get('/', asyncHandler(async (_req, res) => {
  const data = await repo.purchaseOrders.read();
  res.json(Object.values(data.pos));
}));

posRouter.get('/:id', asyncHandler(async (req, res) => {
  const data = await repo.purchaseOrders.read();
  const po = data.pos[req.params.id];
  if (!po) throw new HttpError(404, 'PO not found');
  res.json(po);
}));

posRouter.post('/prepare-create', asyncHandler(async (req, res) => {
  const body = CreatePoBody.parse(req.body);
  const evidenceHash = hashPurchaseOrderEvidence(body.evidence);
  res.json({
    transactions: [
      prepareCoreCall(
        'createPurchaseOrder',
        [
          body.id,
          body.buyer,
          BigInt(body.faceValue),
          BigInt(body.financingRequested),
          body.procurementPayee,
          evidenceHash,
        ],
        'Submit the purchase order from the supplier wallet.',
      ),
    ],
  });
}));

posRouter.post('/prepare-confirm', asyncHandler(async (req, res) => {
  const { poId } = VerifyPoBody.parse(req.body);
  res.json({
    transactions: [
      prepareCoreCall('confirmPurchaseOrder', [poId], 'Only the recorded buyer can confirm this purchase order.'),
    ],
  });
}));

posRouter.post('/:id/verify', requireOperatorKey, asyncHandler(async (req, res) => {
  const poId = req.params.id;
  await withPoActionLock(poId, async () => {
    const completedStatuses = ['Verified', 'OpportunityOpen', 'Active', 'RepaidByInvoiceTakeout'];
    const existing = await recoverCompletedAction(
      poId, completedStatuses, ['PurchaseOrderVerified', 'PoOpportunityOpen', 'PoFunded'],
    );
    if (existing) {
      res.json({ txHash: existing, alreadyComplete: true });
      return;
    }
    try {
      const result = await callMethod('verifyPurchaseOrder', [poId]);
      await ingestTx(result.transactionHash);
      res.json({ txHash: result.transactionHash });
    } catch (error) {
      const recovered = await recoverCompletedAction(
        poId, completedStatuses, ['PurchaseOrderVerified', 'PoOpportunityOpen', 'PoFunded'],
      ).catch(() => null);
      if (recovered) {
        res.json({ txHash: recovered, alreadyComplete: true, recovered: true });
        return;
      }
      throw error;
    }
  });
}));

posRouter.post('/:id/open-opportunity', requireOperatorKey, asyncHandler(async (req, res) => {
  const poId = req.params.id;
  await withPoActionLock(poId, async () => {
    const completedStatuses = ['OpportunityOpen', 'Active', 'RepaidByInvoiceTakeout'];
    const existing = await recoverCompletedAction(
      poId, completedStatuses, ['PoOpportunityOpen', 'PoFunded'],
    );
    if (existing) {
      res.json({ txHash: existing, alreadyComplete: true });
      return;
    }
    try {
      const result = await callMethod('openPoOpportunity', [poId]);
      await ingestTx(result.transactionHash);
      res.json({ txHash: result.transactionHash });
    } catch (error) {
      const recovered = await recoverCompletedAction(
        poId, completedStatuses, ['PoOpportunityOpen', 'PoFunded'],
      ).catch(() => null);
      if (recovered) {
        res.json({ txHash: recovered, alreadyComplete: true, recovered: true });
        return;
      }
      throw error;
    }
  });
}));

posRouter.post('/:id/fund', requireOperatorKey, asyncHandler(async (req, res) => {
  const poId = req.params.id;
  await withPoActionLock(poId, async () => {
    const body = FundPoBody.parse({ ...req.body, poId });

    const po = await viewMethod<any>('getPurchaseOrder', { poId });
    if (!po) throw new HttpError(404, 'PO not found on chain');
    if (['Active', 'RepaidByInvoiceTakeout'].includes(po.status)) {
      const txHash = await knownPoActionTx(poId, ['PoFunded']);
      await syncPoProjection(po);
      res.json({ txHash, alreadyComplete: true });
      return;
    }
    const target = BigInt(po.financingRequested);

    const parsedAllocations = body.allocations as { investor: string; amount: string }[] | undefined;
    const allocations = parsedAllocations ?? await (async () => {
      const { accounts } = await repo.investors.read();
      return computeProRata(
        Object.values(accounts)
          .map((a) => ({ investor: a.investor, amount: a.available }))
          .filter((a) => BigInt(a.amount) > 0n),
        target,
      );
    })();

    const total = allocations.reduce((s, a) => s + BigInt(a.amount), 0n);
    if (total !== target) {
      throw new HttpError(400, `Allocations total ${total} != financing_requested ${target}`);
    }

    const allocationArgs = allocations.map((a) => ({
      investor: a.investor as `0x${string}`,
      amount: BigInt(a.amount),
    }));

    try {
      const result = await callMethod('fundPoOpportunity', [poId, allocationArgs]);
      await ingestTx(result.transactionHash);
      res.json({ txHash: result.transactionHash, allocations });
    } catch (error) {
      const recovered = await recoverCompletedAction(
        poId, ['Active', 'RepaidByInvoiceTakeout'], ['PoFunded'],
      ).catch(() => null);
      if (recovered) {
        res.json({ txHash: recovered, allocations, alreadyComplete: true, recovered: true });
        return;
      }
      throw error;
    }
  });
}));

