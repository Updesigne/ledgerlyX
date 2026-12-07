import {
  createPublicClient,
  createWalletClient,
  encodeFunctionData,
  http,
  parseEventLogs,
  type Address,
  type Hash,
  type Hex,
  type TransactionReceipt,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { chain, config } from '../config.js';
import { coreAbi, INVOICE_STATUS, PO_STATUS, tokenAbi } from '../lib/abi.js';
import { Mutex } from '../repositories/mutex.js';
import {
  logOperatorBroadcast,
  logOperatorSign,
  logPreparedCall,
  logTxFailure,
  logTxReceipt,
} from './tx-log.js';

const transport = http(config.rpcUrl);

export const publicClient = createPublicClient({ chain, transport });
export const operatorAccount = privateKeyToAccount(config.operatorPrivateKey);
const walletClient = createWalletClient({ account: operatorAccount, chain, transport });

const transactionMutex = new Mutex();

export async function initEvm(): Promise<void> {
  // Clients are created eagerly; this exists to mirror the old initNear lifecycle.
  await publicClient.getChainId();
}

/** Convert bigints (and nested bigints) into JSON-safe decimal strings. */
export function toJsonSafe(value: unknown): any {
  if (typeof value === 'bigint') return value.toString();
  if (Array.isArray(value)) return value.map(toJsonSafe);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      out[k] = toJsonSafe(v);
    }
    return out;
  }
  return value;
}

function normalizeRead(method: string, value: any): any {
  if (!value || typeof value !== 'object') return value;
  if (method === 'getPurchaseOrder' && typeof value.status === 'number') {
    value.status = PO_STATUS[value.status] ?? String(value.status);
  }
  if (method === 'getInvoice' && typeof value.status === 'number') {
    value.status = INVOICE_STATUS[value.status] ?? String(value.status);
  }
  return value;
}

/**
 * `getCapitalAccount` returns a zeroed struct for addresses that never called
 * `createCapitalAccount` (the mapping has no existence flag exposed). Treat a
 * zeroed struct as "no account" so a fresh wallet is not mistaken for one that
 * already exists. A real account always has capital or a non-zero policy.
 */
export function isCapitalAccountInitialized(account: any): boolean {
  if (!account) return false;
  const capital =
    BigInt(account.available ?? '0') +
    BigInt(account.reserved ?? '0') +
    BigInt(account.deployed ?? '0');
  if (capital > 0n) return true;
  const policy = account.policy ?? {};
  return (
    BigInt(policy.maxPoSize ?? '0') > 0n ||
    BigInt(policy.maxInvoiceSize ?? '0') > 0n ||
    Number(policy.maxTenorDays ?? 0) > 0 ||
    Number(policy.maxPerOpportunityBps ?? 0) > 0
  );
}

function readArgsFor(method: string, args: Record<string, unknown>): readonly unknown[] {
  const entry = (coreAbi as readonly {
    type?: string;
    name?: string;
    inputs?: readonly { name?: string }[];
  }[]).find((item) => item.type === 'function' && item.name === method);

  if (!entry?.inputs) return Object.values(args);
  return entry.inputs.map((input) => (input.name ? args[input.name] : undefined));
}

export async function viewMethod<T>(method: string, args: Record<string, unknown> = {}): Promise<T> {
  const result = await publicClient.readContract({
    address: config.coreAddress,
    abi: coreAbi,
    functionName: method as any,
    args: readArgsFor(method, args) as any,
  });
  return normalizeRead(method, toJsonSafe(result)) as T;
}

export interface CallResult {
  transactionHash: Hash;
  receipt: TransactionReceipt;
}

export async function callMethod(method: string, args: unknown[] = []): Promise<CallResult> {
  return transactionMutex.run(async () => {
    let transactionHash: Hash | undefined;
    let failureLogged = false;

    logOperatorSign({
      fn: method,
      from: operatorAccount.address,
      to: config.coreAddress,
      args,
    });

    try {
      transactionHash = await walletClient.writeContract({
        account: operatorAccount,
        address: config.coreAddress,
        abi: coreAbi,
        functionName: method as any,
        args: args as any,
      });
      logOperatorBroadcast({
        fn: method,
        from: operatorAccount.address,
        to: config.coreAddress,
        hash: transactionHash,
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash: transactionHash });
      logTxReceipt({
        fn: method,
        hash: transactionHash,
        status: receipt.status,
        blockNumber: receipt.blockNumber,
        gasUsed: receipt.gasUsed,
        logCount: receipt.logs.length,
      });
      if (receipt.status !== 'success') {
        const error = `Transaction ${transactionHash} reverted on X Layer`;
        logTxFailure({ fn: method, hash: transactionHash, error });
        failureLogged = true;
        throw new Error(error);
      }
      return { transactionHash, receipt };
    } catch (err) {
      if (!failureLogged) {
        logTxFailure({
          fn: method,
          hash: transactionHash,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      throw err;
    }
  });
}

export async function txStatus(txHash: string): Promise<TransactionReceipt | null> {
  try {
    return await publicClient.getTransactionReceipt({ hash: txHash as Hash });
  } catch {
    return null;
  }
}

export interface PreparedCall {
  to: Address;
  data: Hex;
  value: '0';
  note?: string;
}

export interface PreparedAccept {
  typedData: {
    domain: {
      name: string;
      version: string;
      chainId: number;
      verifyingContract: Address;
    };
    types: {
      EIP712Domain: readonly { name: string; type: string }[];
    } & typeof import('../lib/abi.js').acceptOfferEip712Types;
    primaryType: 'AcceptOffer';
    message: {
      invoiceId: string;
      assignmentDocHash: string;
      quoteHash: Hex;
    };
  };
  note: string;
}

export function prepareCoreCall(
  functionName: string,
  args: unknown[] = [],
  note?: string,
): PreparedCall {
  const data = encodeFunctionData({ abi: coreAbi, functionName: functionName as any, args: args as any });
  logPreparedCall({
    kind: 'core',
    fn: functionName,
    to: config.coreAddress,
    data,
    value: '0',
    args,
    note,
  });
  return {
    to: config.coreAddress,
    data,
    value: '0',
    ...(note ? { note } : {}),
  };
}

export function prepareTokenCall(
  functionName: string,
  args: unknown[] = [],
  note?: string,
): PreparedCall {
  const data = encodeFunctionData({ abi: tokenAbi, functionName: functionName as any, args: args as any });
  logPreparedCall({
    kind: 'token',
    fn: functionName,
    to: config.tokenAddress,
    data,
    value: '0',
    args,
    note,
  });
  return {
    to: config.tokenAddress,
    data,
    value: '0',
    ...(note ? { note } : {}),
  };
}

export function decodeCoreEvents(receipt: TransactionReceipt): Array<{ index: number; event: string; data: any }> {
  const coreLogs = receipt.logs.filter(
    (log) => log.address.toLowerCase() === config.coreAddress.toLowerCase(),
  );
  const decoded = parseEventLogs({ abi: coreAbi, logs: coreLogs, strict: false }) as unknown as Array<{
    eventName: string;
    args: Record<string, unknown>;
  }>;
  return decoded.map((log, index) => ({
    index,
    event: log.eventName,
    data: toJsonSafe(log.args),
  }));
}
