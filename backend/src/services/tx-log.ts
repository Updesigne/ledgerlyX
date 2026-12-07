import { createHash } from 'node:crypto';
import { chain, config } from '../config.js';

/**
 * Terminal audit trail for everything the backend prepares, signs, broadcasts,
 * or ingests. Private keys, API keys, and full signatures are never printed.
 */
const ENABLED = process.env.LEDGERLY_TX_LOG !== '0' && process.env.NODE_ENV !== 'test';

const SENSITIVE_KEY = /(signature|privatekey|apikey|secret|password|authorization|bearer)/i;
const EIP712_SIGNATURE = /^0x[0-9a-fA-F]{130}$/;
const SECRET_VALUES = new Set(
  [config.operatorPrivateKey, config.oraclePrivateKey, config.operatorApiKey].map((value) =>
    value.toLowerCase(),
  ),
);

function now(): string {
  return new Date().toISOString();
}

function short(value: string, head = 10, tail = 8): string {
  if (!value) return '—';
  if (tail === 0) return value.length > head ? `${value.slice(0, head)}…` : value;
  return value.length > head + tail + 1
    ? `${value.slice(0, head)}…${value.slice(-tail)}`
    : value;
}

/** Keep signature fingerprints for debugging, but never emit the full value. */
function redact(value: unknown, key?: string): unknown {
  if (typeof value === 'string') {
    if ((key && SENSITIVE_KEY.test(key)) || SECRET_VALUES.has(value.toLowerCase())) {
      return '[redacted]';
    }
    if (EIP712_SIGNATURE.test(value)) return short(value, 14, 10);
    return value;
  }
  if (typeof value === 'bigint') return value.toString();
  if (key && SENSITIVE_KEY.test(key)) return '[redacted]';
  if (Array.isArray(value)) return value.map((item) => redact(item));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([entryKey, entryValue]) => [entryKey, redact(entryValue, entryKey)]),
    );
  }
  return value;
}

function json(value: unknown): string {
  return JSON.stringify(redact(value));
}

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/** Viem errors can contain full ABI dumps; keep audit lines short and useful. */
function oneLineError(value: string): string {
  const reason = value.match(/reverted with the following reason:\s*\n\s*([^\n]+)/i)?.[1];
  const text = (reason ?? value.split('\n').map((line) => line.trim()).find(Boolean) ?? value).trim();
  return text.length > 240 ? `${text.slice(0, 237)}…` : text;
}

function info(scope: string, message: string): void {
  if (ENABLED) console.log(`[ledgerly][${scope}] ${now()} ${message}`);
}

function warn(scope: string, message: string): void {
  if (ENABLED) console.error(`[ledgerly][${scope}] ${now()} ${message}`);
}

function fields(parts: Record<string, string | number | boolean | undefined>): string {
  return Object.entries(parts)
    .filter((entry): entry is [string, string | number | boolean] => entry[1] !== undefined)
    .map(([key, value]) => `${key}=${value}`)
    .join(' ');
}

export function logPreparedCall(params: {
  kind: 'core' | 'token';
  fn: string;
  to: string;
  data: string;
  value: string;
  args: unknown[];
  note?: string;
}): void {
  const digest = sha256(params.data);
  info('tx:prepare', fields({
    chain: `${chain.id} (${chain.name})`,
    target: params.kind,
    fn: params.fn,
    to: params.to,
    value: params.value,
    calldataBytes: Math.max(0, (params.data.length - 2) / 2),
    calldataSha256: digest,
    note: params.note,
  }));
  info('tx:prepare:args', fields({ fn: params.fn, args: json(params.args) }));
  info('tx:prepare:data', fields({ fn: params.fn, data: short(params.data, 18, 0), sha256: digest }));
}

export function logOperatorSign(params: {
  fn: string;
  from: string;
  to: string;
  args: unknown[];
}): void {
  info('tx:operator:sign', fields({
    chain: `${chain.id} (${chain.name})`,
    fn: params.fn,
    signer: params.from,
    to: params.to,
    args: json(params.args),
  }));
}

export function logOperatorBroadcast(params: {
  fn: string;
  from: string;
  to: string;
  hash: string;
}): void {
  info('tx:operator:broadcast', fields({
    chain: `${chain.id} (${chain.name})`,
    fn: params.fn,
    signer: params.from,
    to: params.to,
    tx: params.hash,
    explorer: `${config.explorerUrl}/tx/${params.hash}`,
  }));
}

export function logTxReceipt(params: {
  fn: string;
  hash: string;
  status: 'success' | 'reverted';
  blockNumber?: bigint;
  gasUsed?: bigint;
  logCount?: number;
}): void {
  const scope = params.status === 'success' ? 'tx:receipt' : 'tx:receipt:failed';
  const message = fields({
    fn: params.fn,
    tx: params.hash,
    status: params.status,
    block: params.blockNumber?.toString(),
    gasUsed: params.gasUsed?.toString(),
    logs: params.logCount,
  });
  if (params.status === 'success') info(scope, message);
  else warn(scope, message);
}

export function logTxFailure(params: {
  fn: string;
  hash?: string;
  error: string;
}): void {
  warn('tx:failed', fields({ fn: params.fn, tx: params.hash, error: oneLineError(params.error) }));
}

export function logTxIngest(params: {
  hash: string;
  status: 'confirmed' | 'failed' | 'already-ingested';
  events: string[];
}): void {
  info('tx:ingest', fields({
    chain: `${chain.id} (${chain.name})`,
    tx: params.hash,
    status: params.status,
    events: params.events.length ? params.events.join(',') : 'none',
    explorer: `${config.explorerUrl}/tx/${params.hash}`,
  }));
}

export function logQuoteSigned(params: {
  invoiceId: string;
  quoteHash: string;
  oracle: string;
  signature: string;
  fields: Record<string, unknown>;
}): void {
  info('sign:quote', fields({
    chain: `${chain.id} (${chain.name})`,
    signer: params.oracle,
    invoiceId: params.invoiceId,
    quoteHash: params.quoteHash,
    signature: short(params.signature, 12, 10),
    message: json(params.fields),
  }));
}

export function logAcceptanceSignature(params: {
  invoiceId: string;
  expectedSupplier: string;
  recoveredSigner: string;
  valid: boolean;
}): void {
  const scope = params.valid ? 'sign:acceptance' : 'sign:acceptance:failed';
  const message = fields({
    chain: `${chain.id} (${chain.name})`,
    invoiceId: params.invoiceId,
    expectedSupplier: params.expectedSupplier,
    recoveredSigner: params.recoveredSigner,
    valid: params.valid,
  });
  if (params.valid) info(scope, message);
  else warn(scope, message);
}

export function logCircuitEval(params: {
  circuitName: string;
  processor: string;
  circuitId: number | null;
  chainId: number;
  inputs: string;
  outputs: string;
  tier: number;
}): void {
  info('eval:circuit', fields({
    chain: `${params.chainId} (${params.chainId === 196 ? 'X Layer Mainnet' : 'X Layer Testnet'})`,
    circuit: params.circuitName,
    processor: params.processor,
    circuitId: params.circuitId ?? undefined,
    inputs: params.inputs,
    outputs: params.outputs,
    tier: params.tier,
    readOnly: true,
  }));
}
