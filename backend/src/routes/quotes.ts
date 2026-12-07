import { Router } from 'express';
import type { Hex } from 'viem';
import { config } from '../config.js';
import { asyncHandler, HttpError } from '../middleware/error.js';
import { repo } from '../repositories/index.js';
import { replayCircuit } from '../services/tapeout.js';

export const quotesRouter = Router();

quotesRouter.get(
  '/:invoiceId',
  asyncHandler(async (req, res) => {
    const data = await repo.quotes.read();
    const quote = data.quotes[req.params.invoiceId];
    if (!quote) throw new HttpError(404, 'No quote for this invoice');
    res.json(quote);
  }),
);

quotesRouter.post(
  '/:invoiceId/replay',
  asyncHandler(async (req, res) => {
    const data = await repo.quotes.read();
    const quote = data.quotes[req.params.invoiceId];
    if (!quote) throw new HttpError(404, 'No quote for this invoice');
    if (!quote.tapeOut?.inputsHex || !quote.tapeOut.outputsHex) {
      throw new HttpError(409, 'This quote has no TapeOut circuit metadata');
    }
    if (
      quote.tapeOut.processor?.toLowerCase() !== config.tapeOut.processor?.toLowerCase() ||
      quote.tapeOut.circuitId !== config.tapeOut.circuitId ||
      quote.tapeOut.chainId !== config.tapeOut.chainId
    ) {
      throw new HttpError(409, 'This quote was priced by a different TapeOut circuit');
    }

    try {
      const live = await replayCircuit(quote.tapeOut.inputsHex as Hex);
      const match =
        live.outputsHex.toLowerCase() === quote.tapeOut.outputsHex.toLowerCase();
      res.json({
        ...live,
        match,
        storedOutputsHex: quote.tapeOut.outputsHex,
      });
    } catch (err: any) {
      throw new HttpError(502, `TapeOut replay failed: ${err?.message ?? String(err)}`);
    }
  }),
);
