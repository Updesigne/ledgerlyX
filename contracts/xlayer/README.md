# Ledgerly contracts for X Layer (Solidity)

Solidity port of the NEAR Rust contracts in `contracts/ledgerly-core` and
`contracts/mock-usdc`. The business rules, states, events and capital accounting
mirror the Rust implementation; identity uses EVM addresses and amounts are
`uint256` in the token's smallest unit.

## Differences from the NEAR version

- `MockUSDC` is an OpenZeppelin ERC-20 with **6 decimals** and a public testnet-only `mint`.
- Deposits, top-ups and collections use standard `approve` + direct core calls:
  `depositCapital(amount)`, `topUp(invoiceId, amount)`, `collect(invoiceId, amount)`.
- Quotes and offer acceptance use **EIP-712** signatures (`Quote`, `AcceptOffer`)
  with secp256k1 keys; signatures are mandatory. The domain is
  `(name: "LedgerlyCore", version: "1", chainId, verifyingContract)`.
- Cross-contract NEAR promises/callbacks are synchronous EVM calls. Failed transfers
  revert the whole transaction instead of leaving state inconsistent.
- NEAR storage deposits, yoctoNEAR attachments and gas constants do not exist on EVM.
- `markBlSeen` is restricted to a verifier address; the contract can be paused by the operator.
- Pro-rata collection dust is assigned to the last investor, so no funds are stranded.

## Layout

- `src/LedgerlyCore.sol` — core financing state machine.
- `src/MockUSDC.sol` — demo ERC-20, 6 decimals.
- `src/libraries/LedgerlyTypes.sol` — shared structs and enums.
- `src/libraries/QuoteSignatures.sol` — EIP-712 type hashes.
- `test/LedgerlyCore.t.sol` — unit and end-to-end flow tests.
- `script/Deploy.s.sol` — deployment script.

## Build and test

```sh
npm install
forge build
forge test -vv
```

If `forge` cannot download solc automatically, install `solc` 0.8.24 into
`~/.svm/0.8.24/solc-0.8.24` or set `solc` in `foundry.toml` to a local binary path.

## Deploy to X Layer testnet

Network: chain ID `1952`, RPC `https://testrpc.xlayer.tech/terigon`, gas token OKB.
Fund the deployer from the OKX X Layer faucet first.

```sh
cp .env.example .env
# fill PRIVATE_KEY (0x...), OPERATOR, ORACLE, VERIFIER
source .env
forge script script/Deploy.s.sol \
  --rpc-url "$RPC_URL" --chain-id 1952 --broadcast
```

Copy the deployed `token` and `core` addresses from the `Deployed` event into
`backend/.env` (`TOKEN_ADDRESS` and `CORE_ADDRESS`). The frontend reads contract
addresses from the backend, so only `frontend/.env.local` API/chain settings are
needed there.

## Notes

This is testnet demo software, not audited production code. `MockUSDC.mint` is
unrestricted, and the operator/oracle keys must never hold real value.
