import { Router } from 'express';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { CircuitPreviewBody } from '../schemas/index.js';
import {
  amountBucket,
  daysBucket,
  deriveCircuitQuote,
  readCircuitMetadata,
} from '../services/tapeout.js';

export const tapeOutRouter = Router();

tapeOutRouter.get(
  '/circuit',
  asyncHandler(async (_req, res) => {
    try {
      res.json(await readCircuitMetadata());
    } catch (err: any) {
      throw new HttpError(502, `TapeOut circuit lookup failed: ${err?.message ?? String(err)}`);
    }
  }),
);

tapeOutRouter.post(
  '/preview',
  asyncHandler(async (req, res) => {
    const body = CircuitPreviewBody.parse(req.body);
    const faceValue = BigInt(body.faceValue);
    const buyerTier = body.buyerTier ?? 0;

    try {
      const circuit = await deriveCircuitQuote({
        faceValue,
        durationDays: body.durationDays,
        tier: buyerTier,
      });
      res.json({
        ...circuit,
        faceValue: body.faceValue,
        durationDays: body.durationDays,
        buyerTier,
        buyerTierSource: body.buyerTier === undefined ? 'default' : 'request',
        amountBucket: amountBucket(faceValue),
        daysBucket: daysBucket(body.durationDays),
      });
    } catch (err: any) {
      throw new HttpError(502, `TapeOut circuit preview failed: ${err?.message ?? String(err)}`);
    }
  }),
);
