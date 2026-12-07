import { describe, it, expect, beforeAll } from 'vitest';
import { recoverTypedDataAddress, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

const oraclePk = `0x${'07'.repeat(32)}` as Hex;
const operatorPk = `0x${'11'.repeat(32)}` as Hex;

process.env.CORE_ADDRESS = '0x0000000000000000000000000000000000000001';
process.env.TOKEN_ADDRESS = '0x0000000000000000000000000000000000000002';
process.env.OPERATOR_ADDRESS = privateKeyToAccount(operatorPk).address;
process.env.ORACLE_ADDRESS = privateKeyToAccount(oraclePk).address;
process.env.OPERATOR_PRIVATE_KEY = operatorPk;
process.env.ORACLE_PRIVATE_KEY = oraclePk;
process.env.OPERATOR_API_KEY = 'k';

let signQuote: typeof import('../src/services/signing.js').signQuote;
let acceptOfferTypedData: typeof import('../src/services/signing.js').acceptOfferTypedData;
let quoteDomain: typeof import('../src/services/signing.js').quoteDomain;
let quoteEip712Types: typeof import('../src/lib/abi.js').quoteEip712Types;

beforeAll(async () => {
  ({ signQuote, acceptOfferTypedData, quoteDomain } = await import('../src/services/signing.js'));
  ({ quoteEip712Types } = await import('../src/lib/abi.js'));
});

describe('EIP-712 signing', () => {
  it('produces a quote signature recoverable to the oracle address', async () => {
    const params = {
      invoiceId: 'inv_1',
      originationFeeBps: 400,
      annualRateBps: 700,
      riskAdjBps: 100,
      purchasePrice: '9750000000000000000000000',
      nonce: 'deadbeef',
    };
    const out = await signQuote(params);
    const recovered = await recoverTypedDataAddress({
      domain: quoteDomain(),
      types: quoteEip712Types,
      primaryType: 'Quote',
      message: out.message,
      signature: out.oracleSignature,
    });
    expect(recovered.toLowerCase()).toBe(process.env.ORACLE_ADDRESS!.toLowerCase());
    expect(out.quoteHash).toMatch(/^0x[0-9a-f]{64}$/);
  });

  it('builds supplier accept-offer typed data with the expected domain', () => {
    const typed = acceptOfferTypedData('inv_1', 'doc-hash', `0x${'ab'.repeat(32)}` as Hex);
    expect(typed.primaryType).toBe('AcceptOffer');
    expect(typed.domain.name).toBe('LedgerlyCore');
    expect(typed.domain.version).toBe('1');
    expect(typed.domain.chainId).toBe(1952);
    expect(typed.message.invoiceId).toBe('inv_1');
  });
});
