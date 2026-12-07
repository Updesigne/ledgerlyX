import { createHash } from 'node:crypto';
import { createPublicClient, http, parseAbi, type Address, type Hex } from 'viem';
import { config, tapeOutChain } from '../config.js';
import {
  CIRCUIT_BASE_ADVANCE_BPS,
  type CircuitPricing,
} from './pricing.js';
import { logCircuitEval } from './tx-log.js';

export const tapeOutAbi = parseAbi([
  'function circuitInfo(uint256 id) view returns (uint32 nIn, uint32 nOut, uint32 nState, uint32 gateCount)',
  'function netlist(uint256 id) view returns (bytes)',
  'function eval(uint256 id, bytes inputs) view returns (bytes outputs)',
]);

/** Tier fees in bps. The circuit's 3-bit tier drives both advance rate and fee. */
const TIER_FEE_BPS = [125, 110, 95, 80, 70, 60, 50, 40] as const;

export interface CircuitInputPins {
  amountBucket: number;
  daysBucket: number;
  /** Buyer tier 0..2 encoded as OpenGate's builder + IGNIX-holder bits. */
  buyerTierBits: number;
}

export interface CircuitOutputPins {
  /** OpenGate TierLogic output: min(7, size + age + builder + ignix). */
  tier: number;
}

export interface TapeOutQuoteMeta {
  processor: Address | null;
  circuitId: number | null;
  chainId: number;
  circuitName: string;
  netlistSha256: string;
  inputsHex: Hex;
  outputsHex: Hex;
  tier: number;
  advanceRateBps: number;
  discountFeeBps: number;
}

export interface CircuitQuoteResult extends CircuitPricing, TapeOutQuoteMeta {}

export type CircuitEvaluator = (inputs: Hex) => Promise<Hex> | Hex;

const client = createPublicClient({
  chain: tapeOutChain,
  transport: http(config.tapeOut.rpcUrl),
});

function normalizeHex(value: unknown, label: string): Hex {
  if (typeof value !== 'string' || !/^0x[0-9a-fA-F]*$/.test(value)) {
    throw new Error(`${label} must be a hex string`);
  }
  return value.toLowerCase() as Hex;
}

export function assertTapeOutConfigured(): void {
  if (!config.tapeOut.processor || !config.tapeOut.circuitId) {
    throw new Error(
      'TapeOut circuit is not configured. Set TAPE_OUT_PROCESSOR and TAPE_OUT_CIRCUIT_ID.',
    );
  }
}

export interface TapeOutCircuitMetadata {
  processor: Address;
  circuitId: number;
  chainId: number;
  circuitName: string;
  netlistSha256: string;
  netlistLiveSha256: string;
  netlistVerified: boolean;
  netlistBytes: number;
  nIn: number;
  nOut: number;
  nState: number;
  gateCount: number;
}

/** Read the configured circuit shape and verify its stored netlist hash live. */
export async function readCircuitMetadata(): Promise<TapeOutCircuitMetadata> {
  assertTapeOutConfigured();
  const processor = config.tapeOut.processor!;
  const circuitId = config.tapeOut.circuitId!;
  const [info, rawNetlist] = await Promise.all([
    client.readContract({
      address: processor,
      abi: tapeOutAbi,
      functionName: 'circuitInfo',
      args: [BigInt(circuitId)],
    }),
    client.readContract({
      address: processor,
      abi: tapeOutAbi,
      functionName: 'netlist',
      args: [BigInt(circuitId)],
    }),
  ]);

  const netlist = normalizeHex(rawNetlist, 'Circuit netlist');
  const bytes = Buffer.from(netlist.slice(2), 'hex');
  const liveSha256 = `0x${createHash('sha256').update(bytes).digest('hex')}`;
  const configuredSha256 = config.tapeOut.netlistSha256.toLowerCase();

  return {
    processor,
    circuitId,
    chainId: config.tapeOut.chainId,
    circuitName: config.tapeOut.circuitName,
    netlistSha256: config.tapeOut.netlistSha256,
    netlistLiveSha256: liveSha256,
    netlistVerified: configuredSha256 !== '' && liveSha256 === configuredSha256,
    netlistBytes: bytes.length,
    nIn: Number(info[0]),
    nOut: Number(info[1]),
    nState: Number(info[2]),
    gateCount: Number(info[3]),
  };
}

/** Face-value bucket: 0 <=10m, 1 <=100m, 2 <=1bn, 3 >1bn. */
export function amountBucket(faceValue: bigint): number {
  if (faceValue <= 10_000_000n) return 0;
  if (faceValue <= 100_000_000n) return 1;
  if (faceValue <= 1_000_000_000n) return 2;
  return 3;
}

/** Tenor bucket: 0 <=30d, 1 <=60d, 2 <=90d, 3 >90d. */
export function daysBucket(durationDays: number): number {
  if (durationDays <= 30) return 0;
  if (durationDays <= 60) return 1;
  if (durationDays <= 90) return 2;
  return 3;
}

/**
 * Buyer tier 0..2 becomes OpenGate's two status bits:
 * tier 0 = 00, tier 1 = builder (01), tier 2 = builder + holder (11).
 */
export function buyerTierBits(tier: number): number {
  if (!Number.isInteger(tier) || tier < 0 || tier > 2) {
    throw new Error('Buyer tier must be 0, 1, or 2');
  }
  return tier;
}

/** Six LSB-first input bits: amount[1:0], tenor[3:2], buyer status[5:4]. */
export function packInputs(amount: number, tenorDays: number, buyerTier: number): Hex {
  if (![amount, tenorDays, buyerTier].every((v) => Number.isInteger(v) && v >= 0 && v <= 3)) {
    throw new Error('Circuit input pins must be 0..3');
  }
  const packed = amount | (tenorDays << 2) | (buyerTier << 4);
  return `0x${packed.toString(16).padStart(2, '0')}`;
}

/** Three LSB-first output bits: tier = min(7, size + age + builder + holder). */
export function decodeOutputs(outputs: Hex): CircuitOutputPins {
  const raw = normalizeHex(outputs, 'Circuit output');
  if ((raw.length - 2) / 2 < 1) throw new Error('Circuit output is empty');

  const packed = Number.parseInt(raw.slice(2, 4), 16);
  if ((packed & 0xf8) !== 0) throw new Error(`Invalid circuit tier bits: ${packed}`);
  return { tier: packed & 0x07 };
}

/** Reference model for the deployed OpenGate TierLogic v1 circuit. */
export function expectedOutputs(amount: number, tenorDays: number, buyerTier: number): CircuitOutputPins {
  if (![amount, tenorDays, buyerTier].every((v) => Number.isInteger(v) && v >= 0 && v <= 3)) {
    throw new Error('Circuit input pins must be 0..3');
  }
  return { tier: Math.min(7, amount + tenorDays + buyerTier) };
}

/** Map the circuit's tier into the quote fields signed by the oracle. */
export function priceFromTier(faceValue: bigint, tier: number): CircuitPricing {
  if (faceValue <= 0n) throw new Error('faceValue must be > 0');
  if (!Number.isInteger(tier) || tier < 0 || tier > 7) {
    throw new Error('Circuit tier must be 0..7');
  }

  const advanceRateBps = CIRCUIT_BASE_ADVANCE_BPS + tier * 100;
  const discountFeeBps = TIER_FEE_BPS[tier];
  if (advanceRateBps <= discountFeeBps) {
    throw new Error('Circuit discount exceeds advance rate');
  }

  const purchasePrice =
    (faceValue * BigInt(advanceRateBps - discountFeeBps)) / 10_000n;

  return {
    advanceRateBps,
    discountFeeBps,
    riskAdjBps: tier * 100,
    purchasePrice: purchasePrice.toString(),
  };
}

/** Call the configured TapeOut processor with eval(uint256, bytes). */
export async function evalCircuit(inputs: Hex): Promise<Hex> {
  assertTapeOutConfigured();
  const processor = config.tapeOut.processor!;
  const circuitId = BigInt(config.tapeOut.circuitId!);
  const normalized = normalizeHex(inputs, 'Circuit input');
  const outputs = normalizeHex(await client.readContract({
    address: processor,
    abi: tapeOutAbi,
    functionName: 'eval',
    args: [circuitId, normalized],
  }), 'Circuit output');
  logCircuitEval({
    circuitName: config.tapeOut.circuitName,
    processor,
    circuitId: config.tapeOut.circuitId ?? null,
    chainId: config.tapeOut.chainId,
    inputs: normalized,
    outputs,
    tier: decodeOutputs(outputs).tier,
  });
  return outputs;
}

/**
 * Derive quote inputs only from on-chain invoice state, execute the circuit,
 * and return both the pricing values and the provenance needed by the UI.
 */
export async function deriveCircuitQuote(params: {
  faceValue: bigint;
  durationDays: number;
  tier: number;
  evaluator?: CircuitEvaluator;
}): Promise<CircuitQuoteResult> {
  const pins: CircuitInputPins = {
    amountBucket: amountBucket(params.faceValue),
    daysBucket: daysBucket(params.durationDays),
    buyerTierBits: buyerTierBits(params.tier),
  };
  const inputsHex = packInputs(pins.amountBucket, pins.daysBucket, pins.buyerTierBits);
  const evaluator = params.evaluator ?? evalCircuit;
  const outputsHex = normalizeHex(await evaluator(inputsHex), 'Circuit output');
  const { tier } = decodeOutputs(outputsHex);
  const pricing = priceFromTier(params.faceValue, tier);

  return {
    ...pricing,
    processor: config.tapeOut.processor ?? null,
    circuitId: config.tapeOut.circuitId || null,
    chainId: config.tapeOut.chainId,
    circuitName: config.tapeOut.circuitName,
    netlistSha256: config.tapeOut.netlistSha256,
    inputsHex,
    outputsHex,
    tier,
  };
}

/** Re-run eval() against stored inputs so the UI can prove the quote. */
export async function replayCircuit(inputs: Hex): Promise<{
  processor: Address | null;
  circuitId: number | null;
  chainId: number;
  circuitName: string;
  inputsHex: Hex;
  outputsHex: Hex;
  tier: number;
}> {
  const inputsHex = normalizeHex(inputs, 'Circuit input');
  const outputsHex = await evalCircuit(inputsHex);
  const pins = decodeOutputs(outputsHex);
  return {
    processor: config.tapeOut.processor ?? null,
    circuitId: config.tapeOut.circuitId || null,
    chainId: config.tapeOut.chainId,
    circuitName: config.tapeOut.circuitName,
    inputsHex,
    outputsHex,
    ...pins,
  };
}
