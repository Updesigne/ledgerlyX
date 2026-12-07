import 'dotenv/config';
import { defineChain, isAddress, type Address, type Hex } from 'viem';

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing env: ${name}`);
  return v;
}

function address(name: string): Address {
  const v = required(name);
  if (!isAddress(v)) throw new Error(`Invalid EVM address in ${name}: ${v}`);
  return v;
}

function privateKey(name: string): Hex {
  const raw = required(name).trim();
  const key = (raw.startsWith('0x') ? raw : `0x${raw}`) as Hex;
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error(`${name} must be a 32-byte hex private key`);
  return key;
}

function optionalAddress(name: string): Address | undefined {
  const raw = process.env[name]?.trim();
  if (!raw) return undefined;
  if (!isAddress(raw)) throw new Error(`Invalid EVM address in ${name}: ${raw}`);
  return raw;
}

function optionalInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (!Number.isFinite(value)) throw new Error(`${name} must be an integer`);
  return value;
}

const chainId = parseInt(process.env.CHAIN_ID ?? '1952', 10);
const rpcUrl = process.env.RPC_URL ?? 'https://testrpc.xlayer.tech/terigon';
const explorerUrl = process.env.EXPLORER_URL ?? 'https://www.okx.com/web3/explorer/xlayer-test';

const tapeOutChainId = optionalInt('TAPE_OUT_CHAIN_ID', 1952);
const tapeOutRpcUrl = process.env.TAPE_OUT_RPC_URL?.trim() ?? rpcUrl;

export const chain = defineChain({
  id: chainId,
  name: chainId === 196 ? 'X Layer Mainnet' : 'X Layer Testnet',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: [rpcUrl] } },
  blockExplorers: { default: { name: 'X Layer Explorer', url: explorerUrl } },
});

// The circuit processor can live on a different X Layer network from the
// Ledgerly contracts, so it gets its own chain/RPC configuration.
export const tapeOutChain = defineChain({
  id: tapeOutChainId,
  name: tapeOutChainId === 196 ? 'X Layer Mainnet' : 'X Layer Testnet',
  nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
  rpcUrls: { default: { http: [tapeOutRpcUrl] } },
  blockExplorers: { default: { name: 'X Layer Explorer', url: explorerUrl } },
});

export const config = {
  port: parseInt(process.env.PORT ?? '4000', 10),
  dataDir: process.env.DATA_DIR ?? './data',
  chainId,
  rpcUrl,
  explorerUrl,
  coreAddress: address('CORE_ADDRESS'),
  tokenAddress: address('TOKEN_ADDRESS'),
  operatorAddress: address('OPERATOR_ADDRESS'),
  oracleAddress: address('ORACLE_ADDRESS'),
  operatorPrivateKey: privateKey('OPERATOR_PRIVATE_KEY'),
  oraclePrivateKey: privateKey('ORACLE_PRIVATE_KEY'),
  operatorApiKey: required('OPERATOR_API_KEY'),
  tapeOut: {
    processor: optionalAddress('TAPE_OUT_PROCESSOR'),
    circuitId: optionalInt('TAPE_OUT_CIRCUIT_ID', 0),
    chainId: tapeOutChainId,
    rpcUrl: tapeOutRpcUrl,
    circuitName: process.env.TAPE_OUT_CIRCUIT_NAME?.trim() || 'OpenGate TierLogic v1',
    netlistSha256: process.env.TAPE_OUT_NETLIST_SHA256?.trim() ?? '',
    submissionUrl: process.env.TAPE_OUT_SUBMISSION_URL?.trim() ?? '',
  },
} as const;
