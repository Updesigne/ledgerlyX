import express from 'express';
import cors from 'cors';
import { errorHandler, asyncHandler } from './middleware/error.js';
import { investorsRouter } from './routes/investors.js';
import { posRouter } from './routes/pos.js';
import { invoicesRouter } from './routes/invoices.js';
import { quotesRouter } from './routes/quotes.js';
import { tapeOutRouter } from './routes/tapeout.js';
import { tradesRouter } from './routes/trades.js';
import { positionsRouter } from './routes/positions.js';
import { collectionsRouter } from './routes/collections.js';
import { ingestTx } from './services/chain-ingest.js';
import { config } from './config.js';

export function createApp(): express.Express {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  app.get('/health', (_req, res) => res.json({ ok: true }));

  app.post(
    '/api/ingest/:txHash',
    asyncHandler(async (req, res) => {
      const signerId = typeof req.body?.signerId === 'string'
        ? req.body.signerId
        : config.operatorAddress;
      const result = await ingestTx(req.params.txHash, signerId);
      res.json(result);
    }),
  );

  app.use('/api/investors', investorsRouter);
  app.use('/api/pos', posRouter);
  app.use('/api/invoices', invoicesRouter);
  app.use('/api/quotes', quotesRouter);
  app.use('/api/tapeout', tapeOutRouter);
  app.use('/api/trades', tradesRouter);
  app.use('/api/positions', positionsRouter);
  app.use('/api/collections', collectionsRouter);

  app.use(errorHandler);
  return app;
}
