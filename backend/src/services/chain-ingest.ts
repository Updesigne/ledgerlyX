import { repo } from '../repositories/index.js';
import { decodeCoreEvents, isCapitalAccountInitialized, txStatus, viewMethod } from './evm.js';
import { logTxIngest } from './tx-log.js';

export async function ingestTx(
  txHash: string,
  _signerId?: string,
): Promise<{ ingested: boolean; events: number }> {
  const flows = await repo.flows.read();
  if (flows.transactions.some((t: any) => t.txHash === txHash && t.status === 'confirmed')) {
    logTxIngest({ hash: txHash, status: 'already-ingested', events: [] });
    return { ingested: false, events: 0 };
  }

  const receipt = await txStatus(txHash);
  if (!receipt) throw new Error(`Transaction receipt not available for ${txHash}`);

  const events = decodeCoreEvents(receipt);

  if (receipt.status === 'reverted' && events.length === 0) {
    await repo.flows.mutate((d) => {
      d.transactions.push({
        txHash, status: 'failed',
        error: 'Transaction reverted on X Layer',
        at: new Date().toISOString(),
      });
    });
    logTxIngest({
      hash: txHash,
      status: 'failed',
      events: events.map((event) => event.event),
    });
    return { ingested: false, events: 0 };
  }

  await repo.flows.mutate((d) => {
    const seen = new Set(d.events.map((e: any) => e.eventId));
    for (const evt of events) {
      const eventId = `${txHash}:${evt.index}`;
      if (seen.has(eventId)) continue;
      d.events.push({
        eventId, txHash,
        blockHash: receipt.blockHash,
        standard: 'xlayer', version: '1',
        event: evt.event, data: evt.data,
        at: new Date().toISOString(),
      });
    }
    d.transactions.push({
      txHash,
      status: receipt.status === 'success' ? 'confirmed' : 'failed',
      blockHash: receipt.blockHash,
      at: new Date().toISOString(),
    });
  });

  await reprojectAll();
  logTxIngest({
    hash: txHash,
    status: receipt.status === 'success' ? 'confirmed' : 'failed',
    events: events.map((event) => event.event),
  });
  return { ingested: true, events: events.length };
}

export async function reprojectAll(): Promise<void> {
  const { events } = await repo.flows.read();
  const actors = new Map<string, any>();
  const pos = new Map<string, any>();
  const invoices = new Map<string, any>();
  const quotes = new Map<string, any>();
  const assignments = new Map<string, any>();
  const investors = new Map<string, any>();
  const poPositions = new Map<string, any>();
  const invPositions = new Map<string, any>();
  const milestones = new Map<string, any[]>();

  for (const evt of events) {
    applyEvent({ actors, pos, invoices, quotes, assignments, investors, poPositions, invPositions, milestones }, evt);
  }

  await repo.actors.mutate((d) => { for (const [k, v] of actors) d.actors[k] = v; });
  await repo.purchaseOrders.mutate((d) => { for (const [k, v] of pos) d.pos[k] = v; });
  await repo.invoices.mutate((d) => { for (const [k, v] of invoices) d.invoices[k] = v; });
  await repo.quotes.mutate((d) => { for (const [k, v] of quotes) d.quotes[k] = v; });
  await repo.assignments.mutate((d) => { for (const [k, v] of assignments) d.assignments[k] = v; });
  await repo.investors.mutate((d) => { for (const [k, v] of investors) d.accounts[k] = v; });
  await repo.positions.mutate((d) => {
    d.poFinancing = Object.fromEntries(poPositions);
    d.invoiceAcquisition = Object.fromEntries(invPositions);
  });
  await repo.trades.mutate((d) => { for (const [k, v] of milestones) d.milestones[k] = v; });

  // Capital balances are authoritative on-chain; overlay them for all known investors.
  try {
    const stored = await repo.investors.read();
    const allInvestorIds = new Set([...Object.keys(stored.accounts), ...investors.keys()]);
    const synced = new Map<string, any>();
    for (const investor of allInvestorIds) {
      const base = investors.get(investor) ?? { ...stored.accounts[investor] };
      try {
        const onChain = await viewMethod<any>('getCapitalAccount', { investor });
        if (onChain && isCapitalAccountInitialized(onChain)) {
          base.available = onChain.available;
          base.reserved = onChain.reserved;
          base.deployed = onChain.deployed;
          if (onChain.policy) {
            base.policy = {
              maxPoSize: onChain.policy.maxPoSize,
              maxInvoiceSize: onChain.policy.maxInvoiceSize,
              maxTenorDays: onChain.policy.maxTenorDays,
              minRiskTier: onChain.policy.minRiskTier,
              maxPerOpportunityBps: onChain.policy.maxPerOpportunityBps,
            };
          }
        }
      } catch {
        // Keep projected values when the RPC is unavailable.
      }
      synced.set(investor, base);
    }
    await repo.investors.mutate((d) => {
      for (const [k, v] of synced) d.accounts[k] = v;
    });
  } catch (err) {
    console.warn('[chain-ingest] on-chain investor sync failed, using projected balances', err);
  }
}

interface Bag {
  actors: Map<string, any>; pos: Map<string, any>;
  invoices: Map<string, any>; quotes: Map<string, any>;
  assignments: Map<string, any>; investors: Map<string, any>;
  poPositions: Map<string, any>; invPositions: Map<string, any>;
  milestones: Map<string, any[]>;
}

function applyEvent(bag: Bag, evt: any): void {
  const d = evt.data ?? {};
  switch (evt.event) {
    case 'CapitalAccountCreated':
      bag.investors.set(d.investor, {
        investor: d.investor, displayName: d.investor,
        available: d.amount, reserved: '0', deployed: '0',
        policy: {}, createdAt: evt.at,
      });
      break;
    case 'CapitalDeposited': {
      const cur = bag.investors.get(d.investor);
      if (cur) cur.available = (BigInt(cur.available) + BigInt(d.amount)).toString();
      break;
    }
    case 'PurchaseOrderCreated':
      bag.pos.set(d.poId, {
        id: d.poId, supplier: d.supplier, buyer: d.buyer,
        faceValue: d.faceValue, financingRequested: d.financingRequested,
        status: 'Created', fundedAmount: '0',
        createdAt: evt.at, txHash: evt.txHash,
      });
      break;
    case 'PurchaseOrderBuyerConfirmed': {
      const c = bag.pos.get(d.poId); if (c) c.status = 'BuyerConfirmed'; break;
    }
    case 'PurchaseOrderVerified': {
      const c = bag.pos.get(d.poId); if (c) c.status = 'Verified'; break;
    }
    case 'PoOpportunityOpen': {
      const c = bag.pos.get(d.poId); if (c) c.status = 'OpportunityOpen'; break;
    }
    case 'PoFunded': {
      const c = bag.pos.get(d.poId);
      if (c) { c.status = 'Active'; c.fundedAmount = d.total; }
      break;
    }
    case 'MilestoneRecorded': {
      const list = bag.milestones.get(d.poId) ?? [];
      list.push({ type: d.milestoneType, actor: d.actor, evidenceHash: d.evidenceHash, at: evt.at, txHash: evt.txHash });
      bag.milestones.set(d.poId, list);
      break;
    }
    case 'InvoiceSubmitted':
      bag.invoices.set(d.invoiceId, {
        id: d.invoiceId, supplier: d.supplier, debtor: d.debtor,
        poId: d.poId || null, faceValue: d.faceValue,
        durationDays: d.durationDays,
        acquisitionType: d.poId ? 'po_backed' : 'direct',
        status: 'Submitted', createdAt: evt.at,
      });
      break;
    case 'InvoiceConfirmed': {
      const c = bag.invoices.get(d.invoiceId); if (c) c.status = 'Confirmed'; break;
    }
    case 'InvoiceVerified': {
      const c = bag.invoices.get(d.invoiceId); if (c) c.status = 'Verified'; break;
    }
    case 'QuoteRecorded': {
      bag.quotes.set(d.invoiceId, {
        invoiceId: d.invoiceId, originationFeeBps: d.originationFeeBps,
        annualRateBps: d.annualRateBps, riskAdjBps: d.riskAdjBps,
        purchasePrice: d.purchasePrice, quoteHash: d.quoteHash,
        createdAt: evt.at,
      });
      const c = bag.invoices.get(d.invoiceId); if (c) c.status = 'Quoted';
      break;
    }
    case 'OfferAccepted': {
      const c = bag.invoices.get(d.invoiceId); if (c) c.status = 'Accepted';
      bag.assignments.set(d.invoiceId, {
        invoiceId: d.invoiceId, assignmentDocHash: d.assignmentDocHash,
        createdAt: evt.at,
      });
      break;
    }
    case 'AssignmentAcknowledged': {
      const c = bag.assignments.get(d.invoiceId);
      if (c) { c.noticeHash = d.noticeHash; c.buyerAcknowledged = true; }
      break;
    }
    case 'AssignmentRecorded': {
      const c = bag.invoices.get(d.invoiceId); if (c) c.status = 'AssignmentRecorded'; break;
    }
    case 'TakeoutShortfall': {
      const c = bag.invoices.get(d.invoiceId); if (c) c.status = 'AwaitingTopUp'; break;
    }
    case 'AcquisitionExecuted': {
      const c = bag.invoices.get(d.invoiceId); if (c) c.status = 'AcquisitionActive';
      bag.invPositions.set(d.invoiceId, {
        invoiceId: d.invoiceId, fundingType: d.fundingType,
        purchasePrice: d.purchasePrice,
        poPrincipalRetired: d.poPrincipalRetired,
        poFeePaid: d.poFeePaid,
        supplierResidual: d.supplierPayout,
        partialCollected: '0', settled: false, createdAt: evt.at,
      });
      break;
    }
    case 'TopUpReceived':
    case 'CollectionReceived': {
      if (evt.event === 'CollectionReceived') {
        const cur = bag.invPositions.get(d.invoiceId);
        if (cur) cur.partialCollected = (BigInt(cur.partialCollected) + BigInt(d.amount)).toString();
        const inv = bag.invoices.get(d.invoiceId);
        if (inv && cur) {
          inv.status = BigInt(cur.partialCollected) >= BigInt(inv.faceValue) ? 'Settled' : 'CollectionPartial';
          cur.settled = inv.status === 'Settled';
        }
      }
      break;
    }
    default:
      break;
  }
}
