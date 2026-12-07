import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';

export function requireOperatorKey(req: Request, res: Response, next: NextFunction): void {
  const key = req.header('X-Operator-Key');
  if (key !== config.operatorApiKey) {
    res.status(401).json({ error: 'Missing or invalid X-Operator-Key' });
    return;
  }
  next();
}
