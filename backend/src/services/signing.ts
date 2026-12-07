import { randomBytes } from 'node:crypto';
import { hashTypedData, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { config, chain } from '../config.js';
import {
  acceptOfferEip712Types,
  quoteEip712Types,
} from '../lib/abi.js';
import type { PreparedAccept } from './evm.js';
import { logQuoteSigned } from './tx-log.js';

const oracleAccount = privateKeyToAccount(config.oraclePrivateKey);

export interface Oracle {
  address: Hex;
  signTypedData: (parameters: Parameters<typeof oracleAccount.signTypedData>[0]) => Promise<Hex>;
}

let cached: Oracle | null = null;

export function getOracle(): Oracle {
  if (cached) return cached;
  if (oracleAccount.address.toLowerCase() !== config.oracleAddress.toLowerCase()) {
    throw new Error('ORACLE_PRIVATE_KEY does not match ORACLE_ADDRESS');
  }
  cached = {
    address: oracleAccount.address,
    signTypedData: (parameters) => oracleAccount.signTypedData(parameters),
  };
  return cached;
}

export const makeNonce = (): string => randomBytes(16).toString('hex');

export interface SignedQuote {
  quoteHash: Hex;
  oracleSignature: Hex;
  message: {
    invoiceId: string;
    originationFeeBps: number;
    annualRateBps: number;
    riskAdjBps: number;
    purchasePrice: bigint;
    nonce: string;
  };
}

export function quoteDomain() {
  return {
    name: 'LedgerlyCore',
    version: '1',
    chainId: chain.id,
    verifyingContract: config.coreAddress,
  } as const;
}

/**
 * The EIP712Domain entry must be present in `types` when typed data is signed
 * by a browser wallet. MetaMask hashes the domain from this entry; if it is
 * missing it signs a different digest than viem/the contract, and recovery
 * returns a phantom address instead of the wallet's account.
 */
export const eip712DomainTypes = {
  EIP712Domain: [
    { name: 'name', type: 'string' },
    { name: 'version', type: 'string' },
    { name: 'chainId', type: 'uint256' },
    { name: 'verifyingContract', type: 'address' },
  ],
} as const;

export async function signQuote(params: {
  invoiceId: string;
  originationFeeBps: number;
  annualRateBps: number;
  riskAdjBps: number;
  purchasePrice: string;
  nonce: string;
}): Promise<SignedQuote> {
  const oracle = getOracle();
  const message = {
    invoiceId: params.invoiceId,
    originationFeeBps: params.originationFeeBps,
    annualRateBps: params.annualRateBps,
    riskAdjBps: params.riskAdjBps,
    purchasePrice: BigInt(params.purchasePrice),
    nonce: params.nonce,
  };
  const typedData = {
    domain: quoteDomain(),
    types: quoteEip712Types,
    primaryType: 'Quote' as const,
    message,
  };
  const oracleSignature = await oracle.signTypedData(typedData);
  const quoteHash = hashTypedData(typedData);
  logQuoteSigned({
    invoiceId: params.invoiceId,
    quoteHash,
    oracle: oracle.address,
    signature: oracleSignature,
    fields: message,
  });
  return { quoteHash, oracleSignature, message };
}

export function acceptOfferTypedData(
  invoiceId: string,
  assignmentDocHash: string,
  quoteHash: Hex,
): PreparedAccept['typedData'] {
  return {
    domain: quoteDomain(),
    types: { ...eip712DomainTypes, ...acceptOfferEip712Types },
    primaryType: 'AcceptOffer',
    message: { invoiceId, assignmentDocHash, quoteHash },
  };
}
