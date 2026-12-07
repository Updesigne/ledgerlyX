'use client';

const CHAIN_ID = parseInt(process.env.NEXT_PUBLIC_CHAIN_ID ?? '1952', 10);
export const EXPLORER_URL = process.env.NEXT_PUBLIC_EXPLORER_URL
  ?? 'https://www.okx.com/web3/explorer/xlayer-test';

declare global {
  interface Window {
    ethereum?: {
      request: (args: { method: string; params?: unknown[] | object }) => Promise<any>;
      on?: (event: string, handler: (...args: any[]) => void) => void;
      removeListener?: (event: string, handler: (...args: any[]) => void) => void;
    };
  }
}

export interface Provider {
  request: NonNullable<Window['ethereum']>['request'];
  on?: NonNullable<Window['ethereum']>['on'];
  removeListener?: NonNullable<Window['ethereum']>['removeListener'];
}

export interface WalletProviderDetail {
  info: { uuid: string; name: string; icon?: string; rdns?: string };
  provider: Provider;
}

// EIP-6963 lets the app choose a specific wallet instead of relying on
// window.ethereum, which is whichever extension happened to inject first.
let selectedProvider: Provider | null = null;

export function setActiveProvider(provider: Provider | null): void {
  selectedProvider = provider;
}

export function getProvider(): Provider | null {
  if (typeof window === 'undefined') return null;
  return selectedProvider ?? window.ethereum ?? null;
}

export function discoverProviders(): Promise<WalletProviderDetail[]> {
  if (typeof window === 'undefined') return Promise.resolve([]);
  return new Promise((resolve) => {
    const found = new Map<string, WalletProviderDetail>();
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<WalletProviderDetail>).detail;
      if (detail?.info?.uuid && detail?.provider) {
        found.set(detail.info.uuid, detail);
      }
    };
    window.addEventListener('eip6963:announceProvider', handler);
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    setTimeout(() => {
      window.removeEventListener('eip6963:announceProvider', handler);
      resolve([...found.values()]);
    }, 300);
  });
}

function hexChainId(): string {
  return `0x${CHAIN_ID.toString(16)}`;
}

async function ensureChain(provider: Provider): Promise<void> {
  const current = await provider.request({ method: 'eth_chainId' });
  if (typeof current === 'string' && parseInt(current, 16) === CHAIN_ID) return;
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: hexChainId() }],
    });
  } catch (err: any) {
    if (err?.code === 4902) {
      await provider.request({
        method: 'wallet_addEthereumChain',
        params: [{
          chainId: hexChainId(),
          chainName: CHAIN_ID === 196 ? 'X Layer Mainnet' : 'X Layer Testnet',
          nativeCurrency: { name: 'OKB', symbol: 'OKB', decimals: 18 },
          rpcUrls: [process.env.NEXT_PUBLIC_RPC_URL ?? 'https://testrpc.xlayer.tech/terigon'],
          blockExplorerUrls: [EXPLORER_URL],
        }],
      });
      return;
    }
    throw err;
  }
}

function firstAccount(accounts: unknown): string | null {
  if (Array.isArray(accounts) && typeof accounts[0] === 'string') return accounts[0];
  return null;
}

export async function connectWallet(): Promise<{ wallet: Provider; accountId: string }> {
  const provider = getProvider();
  if (!provider) throw new Error('No EVM wallet found. Install OKX Wallet, MetaMask, or Rabby.');
  await ensureChain(provider);
  const accountId = firstAccount(await provider.request({ method: 'eth_requestAccounts' }));
  if (!accountId) throw new Error('The wallet returned no accounts');
  return { wallet: provider, accountId };
}

export async function restoreWallet(): Promise<{ wallet: Provider; accountId: string } | null> {
  const provider = getProvider();
  if (!provider) return null;
  const accountId = firstAccount(await provider.request({ method: 'eth_accounts' }));
  if (!accountId) return null;
  return { wallet: provider, accountId };
}

export async function switchWallet(): Promise<{ wallet: Provider; accountId: string }> {
  const provider = getProvider();
  if (!provider) throw new Error('No EVM wallet found');
  try {
    await provider.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] });
  } catch {
    // Some wallets do not implement requestPermissions; fall back to eth_requestAccounts.
  }
  return connectWallet();
}

export function onAccountsChanged(handler: (accounts: string[]) => void): (() => void) | undefined {
  const provider = getProvider();
  if (!provider?.on) return undefined;
  provider.on('accountsChanged', handler);
  return () => provider.removeListener?.('accountsChanged', handler);
}

export interface PreparedCall {
  to: string;
  data: string;
  value: string;
  note?: string;
}

export interface PreparedBatch {
  transactions: PreparedCall[];
  note?: string;
  typedData?: unknown;
}

interface TypedData {
  domain: Record<string, unknown>;
  types: Record<string, Array<{ name: string; type: string }>>;
  primaryType: string;
  message: Record<string, unknown>;
}

const EIP712_DOMAIN_FIELDS: Record<string, string> = {
  name: 'string',
  version: 'string',
  chainId: 'uint256',
  verifyingContract: 'address',
  salt: 'bytes32',
};

/**
 * MetaMask and other wallets hash the domain from the explicit EIP712Domain
 * entry in `types`. If it is missing they sign a different digest than the
 * backend and contract, so recovery returns a phantom address instead of the
 * account that actually signed. Always send the domain type explicitly.
 */
function withEip712DomainType(typedData: TypedData): TypedData {
  if (typedData.types.EIP712Domain) return typedData;
  const domainType = Object.keys(typedData.domain)
    .filter((key) => EIP712_DOMAIN_FIELDS[key])
    .map((key) => ({ name: key, type: EIP712_DOMAIN_FIELDS[key] }));
  return {
    ...typedData,
    types: { EIP712Domain: domainType, ...typedData.types },
  };
}

/** Some wallets sign with their selected account regardless of the address
 * passed to eth_signTypedData_v4. Verify the active account before signing or
 * sending so the signature and the transaction cannot come from different keys. */
async function assertActiveAccount(provider: Provider, account: string): Promise<void> {
  // eth_accounts can return every account authorised for this dapp, and its
  // order is not a reliable indicator of the wallet's currently selected
  // account. eth_requestAccounts returns the active account first in the
  // wallets we support, so use it for the final signer/sender guard.
  const accounts = await provider.request({ method: 'eth_requestAccounts' });
  const active = firstAccount(accounts);
  if (!active || active.toLowerCase() !== account.toLowerCase()) {
    throw new Error(
      `Wallet account changed: expected ${account}, found ${active ?? 'none'}. Select ${account} in the wallet extension and retry.`,
    );
  }
}

export async function signTypedData(
  typedData: TypedData,
  account: string,
): Promise<string> {
  const provider = getProvider();
  if (!provider) throw new Error('No EVM wallet found');
  // Several extensions cache the account authorised for a dapp. Asking for
  // permissions again forces them to re-read the currently selected account
  // before we request the signature, instead of signing with a stale account.
  try {
    await provider.request({
      method: 'wallet_requestPermissions',
      params: [{ eth_accounts: {} }],
    });
  } catch {
    // Some wallets do not implement this; eth_requestAccounts below still
    // returns their active account.
  }
  await assertActiveAccount(provider, account);
  return provider.request({
    method: 'eth_signTypedData_v4',
    params: [account, JSON.stringify(withEip712DomainType(typedData))],
  });
}

/** Wallets are inconsistent about receipt status: most use the JSON-RPC hex
 * quantity "0x1", but some return a number, boolean, or "success". */
function receiptSucceeded(status: unknown): boolean {
  if (status === true || status === 1 || status === 'success') return true;
  if (typeof status !== 'string') return false;
  const normalized = status.toLowerCase();
  return normalized === '0x1' || normalized === '1' || normalized === 'success';
}

/** Decode Error(string) revert payloads so users see the real contract reason. */
function decodeRevertReason(data: unknown): string | undefined {
  if (typeof data !== 'string' || !data.startsWith('0x08c379a0')) return undefined;
  try {
    const words = data.slice(10).match(/.{64}/g);
    if (!words || words.length < 3) return undefined;
    const length = Number(BigInt(`0x${words[1]}`));
    const payload = words.slice(2).join('');
    const bytes = new Uint8Array(length);
    for (let i = 0; i < length; i++) {
      bytes[i] = parseInt(payload.slice(i * 2, i * 2 + 2), 16);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return undefined;
  }
}

async function describeRevert(provider: Provider, hash: string, receipt: any): Promise<string> {
  try {
    const tx = await provider.request({ method: 'eth_getTransactionByHash', params: [hash] });
    if (!tx?.to || typeof tx.input !== 'string') return 'status 0x0';
    const result = await provider.request({
      method: 'eth_call',
      params: [
        {
          from: tx.from,
          to: tx.to,
          data: tx.input,
          value: tx.value ?? '0x0',
          gas: tx.gas,
        },
        `0x${BigInt(receipt.blockNumber).toString(16)}`,
      ],
    });
    return decodeRevertReason(result) ?? 'status 0x0';
  } catch {
    return 'status 0x0';
  }
}

async function waitForReceipt(provider: Provider, hash: string): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt++) {
    const receipt = await provider.request({
      method: 'eth_getTransactionReceipt',
      params: [hash],
    });
    if (receipt) {
      if (receiptSucceeded(receipt.status)) return;
      const reason = await describeRevert(provider, hash, receipt);
      throw new Error(`Transaction ${hash} reverted on X Layer: ${reason}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Timed out waiting for receipt for ${hash}`);
}

export async function submitPrepared(
  prepared: PreparedBatch | PreparedCall,
  _account: string,
): Promise<string> {
  const provider = getProvider();
  if (!provider) throw new Error('No EVM wallet found');
  await ensureChain(provider);
  await assertActiveAccount(provider, _account);

  const calls: PreparedCall[] = 'transactions' in prepared
    ? prepared.transactions
    : [prepared];

  let lastHash = '';
  for (const call of calls) {
    lastHash = await provider.request({
      method: 'eth_sendTransaction',
      params: [{
        from: _account,
        to: call.to,
        data: call.data,
        value: `0x${BigInt(call.value ?? '0').toString(16)}`,
      }],
    });
    if (typeof lastHash !== 'string' || !lastHash.startsWith('0x')) {
      throw new Error('Wallet did not return a transaction hash');
    }
    // Makes approve -> spend flows deterministic, and ensures the backend can
    // decode the receipt as soon as it receives the hash.
    await waitForReceipt(provider, lastHash);
  }
  if (!lastHash) throw new Error('No transactions to submit');
  return lastHash;
}

export const explorerTxUrl = (hash: string) => `${EXPLORER_URL}/tx/${hash}`;
