#!/usr/bin/env python3
"""Generate and verify Ledgerly's minimal 6-input / 3-output TapeOut circuit.

The circuit is an exact drop-in replacement for the OpenGate TierLogic v1
truth table currently used by the backend:

    tier = min(7, amountBucket + daysBucket + buyerStatus)

where every input pin is a 2-bit value in 0..3.  It is combinational
(nState = 0), uses 30 NAND gates, and stores the same 6-bit input packing and
3-bit output packing as OpenGate.

The implementation is a three-operand binary adder plus saturation:

  * two NAND full adders sum the two bit columns (a0/d0/b0 and a1/d1/b1)
  * the bit-1 carry is folded in with a NAND half adder
  * the carry into bit 2 is ORed into every output bit, which turns 8 and 9
    into 7 and leaves 0..7 unchanged

Run:
    python3 scripts/tapeout/generate_tier_logic.py
    python3 scripts/tapeout/generate_tier_logic.py --check
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

N_IN = 6
N_OUT = 3
CIRCUIT_NAME = "Ledgerly TierLogic v1"
HERE = Path(__file__).resolve().parent


# ---------------------------------------------------------------------------
# Truth table: exactly the OpenGate TierLogic v1 rule.
# ---------------------------------------------------------------------------
def unpack_inputs(pins: int) -> tuple[int, int, int]:
    return pins & 0x03, (pins >> 2) & 0x03, (pins >> 4) & 0x03


def expected_tier(amount: int, days: int, buyer: int) -> int:
    if not all(0 <= value <= 3 for value in (amount, days, buyer)):
        raise ValueError("circuit pins must be 0..3")
    return min(7, amount + days + buyer)


# ---------------------------------------------------------------------------
# NAND-only netlist builder (TAP-02 section 2).
# ---------------------------------------------------------------------------
class NetlistBuilder:
    def __init__(self, n_in: int) -> None:
        self.n_in = n_in
        self.records: list[bytes] = []
        self.next_signal = 2 + n_in  # 0 = const 0, 1 = const 1, then inputs

    def nand(self, a: int, b: int) -> int:
        if a < 0 or b < 0 or a >= self.next_signal or b >= self.next_signal:
            raise ValueError("NAND references must point backwards")
        self.records.append(b"\x00" + a.to_bytes(3, "big") + b.to_bytes(3, "big"))
        signal = self.next_signal
        self.next_signal += 1
        return signal

    @property
    def netlist(self) -> bytes:
        return b"".join(self.records)

    @property
    def gate_count(self) -> int:
        return len(self.records)


def full_adder(builder: NetlistBuilder, a: int, b: int, carry_in: int) -> tuple[int, int]:
    """Return (sum, carry_out) with the classic 9-NAND full adder."""
    n1 = builder.nand(a, b)              # ~(a & b)
    n2 = builder.nand(a, n1)
    n3 = builder.nand(b, n1)
    xor_ab = builder.nand(n2, n3)        # a ^ b

    n5 = builder.nand(xor_ab, carry_in)  # ~((a ^ b) & carry_in)
    n6 = builder.nand(xor_ab, n5)
    n7 = builder.nand(carry_in, n5)
    result = builder.nand(n6, n7)        # a ^ b ^ carry_in

    carry_out = builder.nand(n1, n5)     # majority(a, b, carry_in)
    return result, carry_out


def build_netlist() -> tuple[bytes, int]:
    builder = NetlistBuilder(N_IN)
    # Signal 2+i is input bit i.  Inputs are LSB-first (TAP-02 section 5).
    a0, a1, d0, d1, b0, b1 = (2 + i for i in range(N_IN))

    # Column 0 and column 1 of the three-operand addition.
    sum0, carry0 = full_adder(builder, a0, d0, b0)
    sum1, carry1 = full_adder(builder, a1, d1, b1)

    # Fold carry0 (0/1) into the column-1 sum using a NAND half adder.
    half_nand = builder.nand(sum1, carry0)  # ~(sum1 & carry0)
    half_carry = builder.nand(half_nand, half_nand)
    half_x1 = builder.nand(sum1, half_nand)
    half_x2 = builder.nand(carry0, half_nand)
    bit1 = builder.nand(half_x1, half_x2)   # sum1 ^ carry0

    # Bits 2 and 3 of the total sum.
    bit3_n = builder.nand(carry1, half_carry)  # ~(carry1 & half_carry)

    # Saturation: for totals 8 and 9, force every output bit high.
    not_carry1 = builder.nand(carry1, carry1)
    not_bit1 = builder.nand(bit1, bit1)
    not_bit0 = builder.nand(sum0, sum0)

    # Emit outputs last and in bit order so the final three signals are the
    # three output pins (TAP-02 section 3.3 / 4).
    builder.nand(not_bit0, bit3_n)  # output bit 0 = sum0 | bit3
    builder.nand(not_bit1, bit3_n)  # output bit 1 = bit1 | bit3
    builder.nand(not_carry1, half_nand)  # output bit 2 = carry1 | carry2

    return builder.netlist, builder.gate_count


# ---------------------------------------------------------------------------
# Independent TAP-02 evaluator, used to verify every input combination.
# ---------------------------------------------------------------------------
def evaluate(netlist: bytes, input_byte: int) -> int:
    if len(netlist) % 7:
        raise ValueError("truncated NAND record")
    signals = [False, True] + [bool((input_byte >> i) & 1) for i in range(N_IN)]
    for offset in range(0, len(netlist), 7):
        if netlist[offset] != 0x00:
            raise ValueError(f"unsupported opcode at byte {offset}")
        a = int.from_bytes(netlist[offset + 1 : offset + 4], "big")
        b = int.from_bytes(netlist[offset + 4 : offset + 7], "big")
        if a >= len(signals) or b >= len(signals):
            raise ValueError(f"forward reference at byte {offset}")
        signals.append(not (signals[a] and signals[b]))

    result = 0
    for bit, value in enumerate(signals[-N_OUT:]):
        if value:
            result |= 1 << bit
    return result


def build_truth_table(netlist: bytes) -> list[dict]:
    rows: list[dict] = []
    for pins in range(1 << N_IN):
        amount, days, buyer = unpack_inputs(pins)
        expected = expected_tier(amount, days, buyer)
        actual = evaluate(netlist, pins)
        if actual != expected:
            raise AssertionError(
                f"pins=0x{pins:02x} expected=0x{expected:02x} actual=0x{actual:02x}"
            )
        rows.append(
            {
                "inputByte": f"0x{pins:02x}",
                "amountBucket": amount,
                "daysBucket": days,
                "buyerStatus": buyer,
                "tier": actual,
                "outputByte": f"0x{actual:02x}",
            }
        )
    return rows


def solidity_library(netlist: bytes, digest: bytes, gate_count: int, expected: bytes) -> str:
    return "\n".join(
        [
            "// SPDX-License-Identifier: MIT",
            "pragma solidity 0.8.24;",
            "",
            "/// @notice GENERATED FILE - do not edit by hand.",
            "/// Regenerate with: python3 scripts/tapeout/generate_tier_logic.py",
            "/// TAP-02 combinational circuit: nIn=6, nOut=3, nState=0.",
            "library TapeOutTierLogicNetlist {",
            f'    string internal constant NAME = "{CIRCUIT_NAME}";',
            "    uint32 internal constant N_IN = 6;",
            "    uint32 internal constant N_OUT = 3;",
            f"    uint32 internal constant GATE_COUNT = {gate_count};",
            f"    bytes32 internal constant NETLIST_SHA256 = 0x{digest.hex()};",
            "",
            "    /// @dev NAND records: 0x00 a:u24 b:u24, big-endian indices.",
            "    bytes internal constant NETLIST =",
            f'        hex"{netlist.hex()}";',
            "",
            "    /// @dev Expected output byte for each 6-bit input (0x00..0x3f).",
            "    bytes internal constant EXPECTED =",
            f'        hex"{expected.hex()}";',
            "}",
        ]
    ) + "\n"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--check",
        action="store_true",
        help="verify committed artifacts without rewriting them",
    )
    args = parser.parse_args()

    netlist, gate_count = build_netlist()
    rows = build_truth_table(netlist)
    digest = hashlib.sha256(netlist).digest()
    expected = bytes(int(row["outputByte"], 16) for row in rows)

    artifact = {
        "name": CIRCUIT_NAME,
        "description": (
            "Exact 6-input / 3-output replacement for OpenGate TierLogic v1. "
            "Output tier is min(7, amountBucket + daysBucket + buyerStatus)."
        ),
        "tap": 2,
        "nIn": N_IN,
        "nOut": N_OUT,
        "nState": 0,
        "gateCount": gate_count,
        "netlistBytes": len(netlist),
        "netlist": "0x" + netlist.hex(),
        "sha256": "0x" + digest.hex(),
        "inputEncoding": {
            "bits0..1": "amount bucket: 0 <=10m, 1 <=100m, 2 <=1bn, 3 >1bn",
            "bits2..3": "tenor bucket: 0 <=30d, 1 <=60d, 2 <=90d, 3 >90d",
            "bits4..5": "buyer status bits, 0..3",
            "bitOrder": "LSB-first (TAP-02 section 5)",
        },
        "outputEncoding": {
            "bits0..2": "tier 0..7; higher tier = higher advance rate and lower fee",
            "bitOrder": "LSB-first (TAP-02 section 5)",
        },
        "truthTable": rows,
    }

    json_text = json.dumps(artifact, indent=2) + "\n"
    sol_text = solidity_library(netlist, digest, gate_count, expected)
    json_path = HERE / "tier-logic.json"
    sol_path = HERE / "TapeOutTierLogicNetlist.sol"

    if args.check:
        for path, text in ((json_path, json_text), (sol_path, sol_text)):
            if not path.exists():
                raise SystemExit(f"missing artifact: {path}")
            if path.read_text() != text:
                raise SystemExit(f"artifact out of date: {path}")
        print(f"OK: {json_path.name} and {sol_path.name} match the generator")
        return

    json_path.write_text(json_text)
    sol_path.write_text(sol_text)
    print(
        f"wrote {json_path.name} and {sol_path.name}: "
        f"{gate_count} NAND gates, {len(netlist)} bytes, "
        f"sha256=0x{digest.hex()}"
    )


if __name__ == "__main__":
    main()
