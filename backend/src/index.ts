import { promises as fs } from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { initEvm } from './services/evm.js';
import { createApp } from './app.js';
import { reprojectAll } from './services/chain-ingest.js';

const LOCK_FILE = path.join(config.dataDir, '.lock');

async function acquireLock(): Promise<void> {
  await fs.mkdir(config.dataDir, { recursive: true });
  try {
    const pid = await fs.readFile(LOCK_FILE, 'utf-8');
    try {
      process.kill(parseInt(pid, 10), 0);
      throw new Error(
        `Another backend is already running (pid ${pid}). Delete ${LOCK_FILE} if this is stale.`,
      );
    } catch (err: any) {
      if (err.code !== 'ESRCH') throw err;
    }
  } catch (err: any) {
    if (err.code !== 'ENOENT') throw err;
  }
  await fs.writeFile(LOCK_FILE, String(process.pid));
}

async function releaseLock(): Promise<void> {
  try { await fs.unlink(LOCK_FILE); } catch { /* ignore */ }
}

async function main(): Promise<void> {
  await acquireLock();
  await initEvm();
  await reprojectAll();

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`[ledgerly] backend listening on http://localhost:${config.port}`);
    console.log(`[ledgerly] core contract: ${config.coreAddress}`);
    console.log(`[ledgerly] operator: ${config.operatorAddress}`);
    console.log(`[ledgerly] chain: ${config.chainId} (${config.rpcUrl})`);
  });

  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.on(sig, async () => {
      console.log(`[ledgerly] ${sig} received, shutting down`);
      server.close();
      await releaseLock();
      process.exit(0);
    });
  }
}

main().catch(async (err) => {
  console.error('[ledgerly] fatal', err);
  await releaseLock();
  process.exit(1);
});
