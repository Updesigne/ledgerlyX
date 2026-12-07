import 'dotenv/config';
import {
  createPublicClient,
  createWalletClient,
  http,
  recoverTypedDataAddress,
  type Address,
  type Hex,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { chain, config } from '../src/config.js';
import { viewMethod } from '../src/services/evm.js';

interface InvoiceRec {
  id: string;
  supplier: string;
  status: string;
}

interface PreparedAccept {
  typedData: {
    domain: Record<string, unknown>;
    types: Record<string, unknown>;
    primaryType: 'AcceptOffer';
    message: {
      invoiceId: string;
      assignmentDocHash: string;
      quoteHash: Hex;
    };
  };
  note: string;
}

interface PreparedCall {
  to: Address;
  data: Hex;
  value: string;
  note?: string;
}

interface ApiOptions {
  method?: 'GET' | 'POST';
  body?: Record<string, unknown>;
  operator?: boolean;
}

const API = `http://127.0.0.1:${config.port}`;
const args = process.argv.slice(2);
const help = args.includes('--help') || args.includes('-h');
const dryRun = args.includes('--dry-run');
const createQuote = args.includes('--quote');
const allQuoted = args.includes('--all-quoted');
const invoiceIds = args.filter((arg) => !arg.startsWith('--'));

function short(value: string, head = 14, tail = 10): string {
  return value.length > head + tail + 1
    ? `${value.slice(0, head)}…${value.slice(-tail)}`
    : value;
}

function usage(): void {
  console.log(`Usage:
  npm run accept-offer -- <invoiceId> [invoiceId ...]
  npm run accept-offer -- --quote <invoiceId>
  npm run accept-offer -- --all-quoted
  npm run accept-offer -- --dry-run <invoiceId>

Options:
  --quote       If the invoice is Verified, ask the backend oracle to sign and
                record a quote first. Quote signing uses ORACLE_PRIVATE_KEY;
                the supplier key only signs the acceptance.
  --all-quoted  Accept every quoted invoice belonging to SUPPLIER_PRIVATE_KEY.
  --dry-run     Build and validate the EIP-712 signature, but do not broadcast.

The backend must be running on the configured PORT. The supplier key comes from
SUPPLIER_PRIVATE_KEY in backend/.env and is never printed.`);
}

async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (options.operator) headers['X-Operator-Key'] = config.operatorApiKey;

  const response = await fetch(`${API}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;
  if (!response.ok) {
    throw new Error(payload?.error ?? `${response.status} ${text.slice(0, 200)}`);
  }
  return payload as T;
}

function normalizeKey(raw: string): Hex {
  return (raw.startsWith('0x') ? raw : `0x${raw}`) as Hex;
}

/** Prefer the API projection, but fall back to on-chain state if it is stale. */
async function loadInvoice(invoiceId: string): Promise<InvoiceRec> {
  try {
    return await api<InvoiceRec>(`/api/invoices/${invoiceId}`);
  } catch {
    const invoice = await viewMethod<any>('getInvoice', { invoiceId });
    if (!invoice) throw new Error(`Invoice ${invoiceId} not found on chain`);
    return {
      id: invoice.id ?? invoiceId,
      supplier: invoice.supplier,
      status: invoice.status,
    };
  }
}

async function main(): Promise<void> {
  if (help || (invoiceIds.length === 0 && !allQuoted)) {
    usage();
    process.exitCode = help ? 0 : 1;
    return;
  }

  const rawKey = process.env.SUPPLIER_PRIVATE_KEY;
  if (!rawKey) throw new Error('SUPPLIER_PRIVATE_KEY is not set in backend/.env');
  const account = privateKeyToAccount(normalizeKey(rawKey));

  const publicClient = createPublicClient({ chain, transport: http(config.rpcUrl) });
  const walletClient = createWalletClient({ account, chain, transport: http(config.rpcUrl) });

  console.log(`[accept-offer] supplier=${account.address}`);
  console.log(`[accept-offer] chain=${chain.id} (${chain.name})`);
  if (dryRun) console.log('[accept-offer] dry-run enabled; no transaction will be broadcast');

  let targets = invoiceIds;
  if (allQuoted) {
    const invoices = await api<InvoiceRec[]>('/api/invoices');
    targets = invoices
      .filter((invoice) => invoice.supplier.toLowerCase() === account.address.toLowerCase())
      .filter((invoice) => invoice.status === 'Quoted')
      .map((invoice) => invoice.id);
    if (targets.length === 0) {
      console.log('[accept-offer] no quoted invoices found for this supplier');
      return;
    }
  }

  let failures = 0;
  for (const invoiceId of targets) {
    try {
      let invoice = await loadInvoice(invoiceId);
      if (invoice.supplier.toLowerCase() !== account.address.toLowerCase()) {
        throw new Error(
          `supplier mismatch: invoice supplier is ${invoice.supplier}, key derives ${account.address}`,
        );
      }

      if (invoice.status === 'Accepted' || invoice.status === 'AssignmentRecorded') {
        console.log(`[${invoiceId}] already ${invoice.status}; skipping`);
        continue;
      }

      if (invoice.status === 'Verified' && createQuote && !dryRun) {
        const quoteResult = await api<{ txHash?: string }>(
          `/api/invoices/${invoiceId}/quote`,
          { method: 'POST', operator: true, body: { invoiceId } },
        );
        console.log(`[${invoiceId}] quote tx=${quoteResult.txHash ?? 'unknown'}`);
        invoice = await loadInvoice(invoiceId);
      }

      if (invoice.status !== 'Quoted') {
        throw new Error(
          `invoice status is ${invoice.status}; expected Quoted. Run with --quote if it is Verified.`,
        );
      }

      const prepared = await api<PreparedAccept>(
        `/api/invoices/${invoiceId}/prepare-accept`,
        { method: 'POST', body: { invoiceId, supplier: account.address } },
      );
      const typedData = prepared.typedData;
      const signature = await account.signTypedData(typedData);
      const recovered = await recoverTypedDataAddress({ ...typedData, signature });
      if (recovered.toLowerCase() !== account.address.toLowerCase()) {
        throw new Error(`signature recovery mismatch: ${recovered}`);
      }
      console.log(`[${invoiceId}] signer=${recovered}`);
      console.log(`[${invoiceId}] signature=${short(signature)}`);
      console.log(`[${invoiceId}] quoteHash=${typedData.message.quoteHash}`);

      if (dryRun) {
        console.log(`[${invoiceId}] dry-run complete; no transaction broadcast`);
        continue;
      }

      const preparedTx = await api<{ transactions: PreparedCall[] }>(
        `/api/invoices/${invoiceId}/prepare-accept-tx`,
        { method: 'POST', body: { invoiceId, signature } },
      );
      const tx = preparedTx.transactions[0];
      if (!tx) throw new Error('backend returned no acceptOffer transaction');

      const hash = await walletClient.sendTransaction({
        account,
        chain,
        to: tx.to,
        data: tx.data,
        value: BigInt(tx.value ?? '0'),
      });
      console.log(`[${invoiceId}] tx=${hash}`);

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== 'success') throw new Error(`transaction reverted: ${hash}`);
      console.log(
        `[${invoiceId}] receipt=success block=${receipt.blockNumber.toString()} gas=${receipt.gasUsed.toString()}`,
      );

      const ingest = await api<{ ingested: boolean; events: number }>(
        `/api/ingest/${hash}`,
        { method: 'POST', body: {} },
      );
      console.log(
        `[${invoiceId}] ingest=${ingest.ingested ? 'confirmed' : 'skipped'} events=${ingest.events}`,
      );
      console.log(`[${invoiceId}] next= buyer acknowledgement`);
    } catch (err) {
      failures += 1;
      console.error(`[${invoiceId}] failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(`[accept-offer] fatal: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
