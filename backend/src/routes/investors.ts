import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { CreateCapitalAccountBody, EvmAddress, PolicySchema } from '../schemas/index.js';
import { repo } from '../repositories/index.js';
import { prepareCoreCall, prepareTokenCall, viewMethod, isCapitalAccountInitialized } from '../services/evm.js';
import { config } from '../config.js';
import { ingestTx } from '../services/chain-ingest.js';

export const investorsRouter = Router();

function toPolicyArgs(policy: z.infer<typeof PolicySchema>) {
  return [
    BigInt(policy.maxPoSize),
    BigInt(policy.maxInvoiceSize),
    policy.maxTenorDays,
    policy.minRiskTier,
    policy.maxPerOpportunityBps,
  ];
}

investorsRouter.post(
  '/prepare-update-policy',
  asyncHandler(async (req, res) => {
    const policy = PolicySchema.parse(req.body.policy);
    res.json({
      transactions: [
        prepareCoreCall('setPolicy', [toPolicyArgs(policy)], 'Update your capital account risk policy.'),
      ],
    });
  }),
);

investorsRouter.post(
  '/sync-policy',
  asyncHandler(async (req, res) => {
    const { investor } = z.object({ investor: EvmAddress }).parse(req.body);
    const onChain = await viewMethod<any>('getCapitalAccount', { investor });
    if (!isCapitalAccountInitialized(onChain)) throw new HttpError(404, 'No capital account for investor on chain');

    await repo.investors.mutate((d) => {
      const cur = d.accounts[investor] ?? {
        investor,
        displayName: investor,
        available: onChain.available,
        reserved: onChain.reserved,
        deployed: onChain.deployed,
        policy: {},
        createdAt: new Date().toISOString(),
      };
      cur.available = onChain.available;
      cur.reserved = onChain.reserved;
      cur.deployed = onChain.deployed;
      cur.policy = {
        maxPoSize: onChain.policy?.maxPoSize,
        maxInvoiceSize: onChain.policy?.maxInvoiceSize,
        maxTenorDays: onChain.policy?.maxTenorDays,
        minRiskTier: onChain.policy?.minRiskTier,
        maxPerOpportunityBps: onChain.policy?.maxPerOpportunityBps,
      };
      d.accounts[investor] = cur;
    });

    res.json({ synced: true });
  }),
);

investorsRouter.post(
  '/prepare-deposit',
  asyncHandler(async (req, res) => {
    const { amount } = z.object({
      amount: z.string().regex(/^\d+$/).refine((v) => BigInt(v) > 0n, 'amount must be > 0'),
    }).parse(req.body);

    res.json({
      transactions: [
        prepareTokenCall('approve', [config.coreAddress, BigInt(amount)], 'Approve the core contract to spend your mUSDC.'),
        prepareCoreCall('depositCapital', [BigInt(amount)], 'Deposit mUSDC into your capital account.'),
      ],
    });
  }),
);

investorsRouter.post(
  '/prepare-mint-usdc',
  asyncHandler(async (req, res) => {
    const { account, amount } = z.object({
      account: EvmAddress,
      amount: z.string().regex(/^\d+$/).refine((v) => BigInt(v) > 0n, 'amount must be > 0'),
    }).parse(req.body);

    res.json({
      transactions: [
        prepareTokenCall('mint', [account, BigInt(amount)], 'Mint testnet mUSDC (unrestricted demo token).'),
      ],
    });
  }),
);

const CAPITAL_LOOKUP_TIMEOUT_MS = 2500;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      timeout = setTimeout(
        () => reject(new Error(`X Layer capital lookup timed out after ${timeoutMs}ms`)),
        timeoutMs,
      );
    }),
  ]).finally(() => {
    if (timeout) clearTimeout(timeout);
  });
}

investorsRouter.post(
  '/prepare-capital-account',
  asyncHandler(async (req, res) => {
    const body = CreateCapitalAccountBody.extend({ investor: EvmAddress.optional() }).parse(req.body);

    // Fail before the wallet prompt when the address is already registered:
    // on-chain createCapitalAccount reverts with ERR_ACCOUNT_EXISTS otherwise.
    if (body.investor) {
      const existing = await withTimeout(
        viewMethod<any>('getCapitalAccount', { investor: body.investor }),
        CAPITAL_LOOKUP_TIMEOUT_MS,
      ).catch(() => null);
      if (existing && isCapitalAccountInitialized(existing)) {
        throw new HttpError(
          409,
          'This wallet already has a capital account. Deposit additional capital instead of creating a new one.',
        );
      }
    }

    res.json({
      transactions: [
        prepareCoreCall(
          'createCapitalAccount',
          [BigInt(body.amount), toPolicyArgs(body.policy)],
          'The contract mints exactly `amount` of testnet mUSDC to itself and credits your account.',
        ),
      ],
    });
  }),
);

investorsRouter.get(
  '/:investor/capital',
  asyncHandler(async (req, res) => {
    const investor = EvmAddress.parse(req.params.investor);
    let onChain: any;
    try {
      onChain = await withTimeout(
        viewMethod<any>('getCapitalAccount', { investor }),
        CAPITAL_LOOKUP_TIMEOUT_MS,
      );
    } catch (err) {
      // Only use the JSON cache when the chain could not be read. A successful
      // read that returns a zeroed struct means the account does not exist.
      const cache = await repo.investors.read();
      const hit = cache.accounts[investor];
      if (!hit) throw new HttpError(404, 'Investor not found');
      return res.json({ ...hit, source: 'json-cache', investor });
    }
    if (!isCapitalAccountInitialized(onChain)) {
      throw new HttpError(404, 'No capital account yet for this wallet. Create one to start investing.');
    }
    const policy = onChain.policy ?? {};
    return res.json({
      source: 'chain',
      investor,
      available: onChain.available,
      reserved: onChain.reserved,
      deployed: onChain.deployed,
      policy: {
        maxPoSize: policy.maxPoSize,
        maxInvoiceSize: policy.maxInvoiceSize,
        maxTenorDays: policy.maxTenorDays,
        minRiskTier: policy.minRiskTier,
        maxPerOpportunityBps: policy.maxPerOpportunityBps,
      },
    });
  }),
);

investorsRouter.post(
  '/ingest/:txHash',
  asyncHandler(async (req, res) => {
    const result = await ingestTx(req.params.txHash);
    res.json(result);
  }),
);
