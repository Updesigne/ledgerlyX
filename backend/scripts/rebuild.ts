import { initEvm } from '../src/services/evm.js';
import { reprojectAll } from '../src/services/chain-ingest.js';

async function main() {
  await initEvm();
  await reprojectAll();
  console.log('[rebuild] projections rebuilt from flows.events[]');
}
main().catch((e) => { console.error(e); process.exit(1); });
