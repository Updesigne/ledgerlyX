import { promises as fs } from 'node:fs';
import path from 'node:path';
import { config } from '../src/config.js';
import { resetAll } from '../src/repositories/store.js';

async function main() {
  await resetAll();
  await fs.mkdir(path.join(config.dataDir, '..', 'uploads'), { recursive: true });
  console.log(`[reset] cleared ${config.dataDir}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
