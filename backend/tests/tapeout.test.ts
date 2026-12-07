import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import type { Hex } from 'viem';
import {
  amountBucket,
  buyerTierBits,
  daysBucket,
  decodeOutputs,
  deriveCircuitQuote,
  expectedOutputs,
  packInputs,
  priceFromTier,
} from '../src/services/tapeout.js';
import { computeQuoteFromCircuit } from '../src/services/pricing.js';
import { config } from '../src/config.js';

interface TierLogicArtifact {
  nIn: number;
  nOut: number;
  nState: number;
  gateCount: number;
  netlist: Hex;
  sha256: Hex;
}

const tierLogic = JSON.parse(
  readFileSync(
    new URL('../../contracts/xlayer/scripts/tapeout/tier-logic.json', import.meta.url),
    'utf8',
  ),
) as TierLogicArtifact;

/** Minimal TAP-02 NAND evaluator for the generated drop-in circuit. */
function evaluateTierLogic(netlist: Hex, inputByte: number, nIn: number, nOut: number): number {
  const bytes = Buffer.from(netlist.slice(2), 'hex');
  if (bytes.length % 7 !== 0) throw new Error('truncated NAND record');

  const signals = [false, true];
  for (let i = 0; i < nIn; i++) signals.push(Boolean((inputByte >> i) & 1));

  for (let offset = 0; offset < bytes.length; offset += 7) {
    if (bytes[offset] !== 0x00) throw new Error(`unsupported opcode at ${offset}`);
    const a = bytes.readUIntBE(offset + 1, 3);
    const b = bytes.readUIntBE(offset + 4, 3);
    if (a >= signals.length || b >= signals.length) {
      throw new Error(`forward reference at ${offset}`);
    }
    signals.push(!(signals[a] && signals[b]));
  }

  let outputs = 0;
  const first = signals.length - nOut;
  for (let bit = 0; bit < nOut; bit++) {
    if (signals[first + bit]) outputs |= 1 << bit;
  }
  return outputs;
}

describe('TapeOut OpenGate circuit encoding', () => {
  it('packs invoice facts into the six LSB-first input bits', () => {
    expect(amountBucket(10_000_000n)).toBe(0);
    expect(amountBucket(100_000_000n)).toBe(1);
    expect(amountBucket(1_000_000_000n)).toBe(2);
    expect(amountBucket(1_000_000_001n)).toBe(3);

    expect(daysBucket(30)).toBe(0);
    expect(daysBucket(60)).toBe(1);
    expect(daysBucket(90)).toBe(2);
    expect(daysBucket(91)).toBe(3);

    // OpenGate bits: amount, tenor, builder + IGNIX-holder status.
    expect(buyerTierBits(0)).toBe(0);
    expect(buyerTierBits(1)).toBe(1);
    expect(buyerTierBits(2)).toBe(2);
    expect(packInputs(2, 0, 2)).toBe('0x22');
    expect(packInputs(0, 0, 0)).toBe('0x00');
  });

  it('decodes the three LSB-first tier bits', () => {
    expect(decodeOutputs('0x03')).toEqual({ tier: 3 });
    expect(decodeOutputs('0x07')).toEqual({ tier: 7 });
    expect(() => decodeOutputs('0x')).toThrow();
    expect(() => decodeOutputs('0xfb')).toThrow(/tier bits/);
  });

  it('matches the deployed TierLogic reference model on all inputs', () => {
    for (let size = 0; size <= 3; size++) {
      for (let age = 0; age <= 3; age++) {
        for (let tier = 0; tier <= 3; tier++) {
          expect(expectedOutputs(size, age, tier)).toEqual({
            tier: Math.min(7, size + age + tier),
          });
        }
      }
    }
  });

  it('maps the tier to an advance rate, fee and purchase price', () => {
    expect(priceFromTier(1_000_000_000n, 4)).toEqual({
      advanceRateBps: 8900,
      discountFeeBps: 70,
      riskAdjBps: 400,
      purchasePrice: '883000000',
    });
    expect(() => priceFromTier(1_000_000_000n, 8)).toThrow();
    expect(() => packInputs(4, 0, 1)).toThrow();
  });
});

describe('generated Ledgerly TierLogic circuit', () => {
  it('is a 6-input / 3-output / 30-NAND combinational netlist', () => {
    expect(tierLogic).toMatchObject({
      nIn: 6,
      nOut: 3,
      nState: 0,
      gateCount: 30,
    });
    const bytes = Buffer.from(tierLogic.netlist.slice(2), 'hex');
    expect(bytes.length).toBe(tierLogic.gateCount * 7);
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(
      tierLogic.sha256.slice(2),
    );
  });

  it('matches the OpenGate truth table on all 64 inputs', () => {
    expect(tierLogic.nIn).toBe(6);
    expect(tierLogic.nOut).toBe(3);

    for (let pins = 0; pins < 64; pins++) {
      const amount = pins & 0x03;
      const days = (pins >> 2) & 0x03;
      const buyer = (pins >> 4) & 0x03;
      const expected = expectedOutputs(amount, days, buyer).tier;
      expect(evaluateTierLogic(tierLogic.netlist, pins, tierLogic.nIn, tierLogic.nOut)).toBe(
        expected,
      );
    }
  });
});

describe('circuit-derived quote', () => {
  it('derives pricing from eval() output, not from a static tier table', async () => {
    const face = 1_000_000_000n;
    const circuit = await deriveCircuitQuote({
      faceValue: face,
      durationDays: 30,
      tier: 2,
      evaluator: async (inputs) => {
        expect(inputs).toBe('0x22');
        return '0x04';
      },
    });

    expect(circuit.inputsHex).toBe('0x22');
    expect(circuit.outputsHex).toBe('0x04');
    expect(circuit.tier).toBe(4);
    expect(circuit.circuitName).toBe(config.tapeOut.circuitName);
    expect(circuit.purchasePrice).toBe('883000000');

    const pricing = computeQuoteFromCircuit(face, 30, circuit);
    expect(pricing.originationFeeBps).toBe(70);
    expect(pricing.annualRateBps).toBe(600);
    expect(pricing.riskAdjBps).toBe(400);
    expect(pricing.totalDiscountBps).toBe(1170);
    expect(pricing.purchasePrice).toBe('883000000');
  });

  it('changes circuit inputs when the on-chain buyer tier changes', async () => {
    const seen: string[] = [];
    const evaluator = (inputs: Hex) => {
      seen.push(inputs);
      return '0x02';
    };

    await deriveCircuitQuote({
      faceValue: 10_000_000n,
      durationDays: 10,
      tier: 0,
      evaluator,
    });
    await deriveCircuitQuote({
      faceValue: 10_000_000n,
      durationDays: 10,
      tier: 2,
      evaluator,
    });

    expect(seen).toEqual(['0x00', '0x20']);
  });

  it('refuses to sign a quote when eval() returns unusable output', async () => {
    await expect(
      deriveCircuitQuote({
        faceValue: 1_000_000n,
        durationDays: 30,
        tier: 1,
        evaluator: () => '0x',
      }),
    ).rejects.toThrow();
  });
});
