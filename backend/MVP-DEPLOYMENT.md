# Ledgerly MVP: deployment and demo runbook

This guide explains how to deploy the NEAR testnet contracts, connect the backend and frontend to them, provision demo wallets, and demonstrate the supplier, buyer, investor, and operator flows.

> **MVP/testnet only.** `mock-usdc` is an unrestricted test token; the backend operator key is powerful; the frontend currently exposes the operator API key; and the contracts have not been audited. Do not use real funds or production credentials.

## 1. Architecture at a glance

- **NEAR contracts:** `ledgerly-core` owns the PO, invoice, capital-account, quote, assignment, and position state. `mock-usdc` supplies the test NEP-141 token.
- **Backend:** Express API prepares user wallet calls, submits operator-only actions using the configured operator key, reads contract state, ingests `EVENT_JSON` transaction logs, and stores event projections in local JSON files under `backend/data/`.
- **Frontend:** Next.js app uses a connected NEAR wallet for supplier/buyer/investor transactions. Operator actions are sent to the backend and signed by the backend operator account; the operator does not sign those actions in the browser wallet.
- **Wallet roles:** the role links are navigation, not separate logins or authorization. The connected wallet account must match the supplier, buyer/debtor, or investor account required by the contract. The contracts enforce those checks.

## 2. Accounts and keys to prepare

Use NEAR **testnet** accounts with enough testnet NEAR for contract deployment, storage deposits, and transaction gas. Prepare distinct accounts where practical:

| Account | Used for |
| --- | --- |
| `operator.testnet` (or your chosen ID) | Contract operator; backend signer for operator actions; optional storage-deposit payer. |
| `ledgerly-core.testnet` | The `ledgerly-core` contract account. |
| `mock-usdc.testnet` | The `mock-usdc` token contract account. |
| Supplier wallet | Creates POs/invoices, accepts a quote, and may top up a PO takeout. |
| Buyer/debtor wallet | Confirms POs/invoices, acknowledges assignment, and pays collections. |
| Investor wallet(s) | Creates an investor capital account and is referenced in funding allocations. |
| Procurement payee wallet | Receives PO funding; can be the supplier wallet if appropriate. |

Create/fund accounts using your NEAR wallet or the NEAR CLI version configured for this project. The deploy script uses `near deploy` with `--initFunction` and `--initArgs`; make sure the CLI is authenticated and can sign/deploy as both the `CORE` and `TOKEN` accounts. The backend operator key must belong to `OPERATOR_ACCOUNT_ID`.

The contract IDs and operator ID are configurable; the defaults above are only defaults. Keep account IDs consistent across deployment, backend configuration, frontend configuration, and the data entered in the UI.

### Protect credentials

- Put private keys only in local ignored environment files or a secure secret manager. Never commit them or place them in `NEXT_PUBLIC_*` variables.
- `backend/src/services/near.ts` expects `OPERATOR_PRIVATE_KEY` in NEAR key-pair string form (normally `ed25519:<base58 secret key>`), matching the operator account.
- `backend/src/services/signing.ts` expects `ORACLE_PRIVATE_KEY` to be a base58-encoded Ed25519 seed (32 bytes; an `ed25519:` prefix is accepted).
- The repository contains `contracts/scripts/seed.txt` with key material. Treat any credentials in that file as exposed: do not use them; rotate/revoke them if they correspond to a real account, and remove the secret material from repository history before sharing the repository.

## 3. Deploy the contracts

From the repository root, build and deploy with the script:

```sh
cd contracts
OPERATOR=operator.testnet CORE=ledgerly-core.testnet TOKEN=mock-usdc.testnet bash scripts/deploy.sh
```

The script:

1. Builds both Rust crates for `wasm32-unknown-unknown` in release mode.
2. Deploys and initializes `mock-usdc` with name `Mock USD Coin`, symbol `mUSDC`, and 24 decimals.
3. Deploys and initializes `ledgerly-core` with the operator and token account IDs.

It expects Rust/stable, the Wasm target (provided by `rust-toolchain.toml`), and a compatible configured `near` CLI. The deployment account credentials must exist in the CLI key store. Re-running deployment against existing accounts can fail because the contracts are initialized already; use fresh testnet contract accounts for a clean demo rather than assuming this script upgrades or resets them.

### Register NEP-141 token storage

After deployment, register token accounts that need to send or receive mUSDC. For the demo, include the supplier, buyer/debtor, investor(s), procurement payee, and core account as relevant. The helper script always includes `CORE` and skips accounts already registered:

```sh
ACCOUNTS="supplier.testnet buyer.testnet investor.testnet payee.testnet" \
TOKEN=mock-usdc.testnet CORE=ledgerly-core.testnet \
STORAGE_PAYER=operator.testnet bash scripts/register-storage.sh
```

The payer needs enough NEAR to cover each account's minimum storage deposit. NEP-141 storage registration is a one-time token-account registration, separate from a wallet's Ledgerly investor capital account. The frontend also checks the connected wallet before user-initiated `ft_transfer` and `ft_transfer_call` actions and batches `storage_deposit` with that action when necessary. That frontend helper does not register third-party receivers for backend/operator-signed transfers, so pre-register transfer recipients such as the procurement payee and supplier.

## 4. Configure and run the backend

Create a private local backend environment file based on `backend/.env.example` (do not commit it):

```sh
cd backend
cp .env.example .env
```

Set these values in `backend/.env`:

| Variable | Value |
| --- | --- |
| `PORT` | `4000` for the default local setup. |
| `DATA_DIR` | `./data` for local JSON projections. Relative to the backend working directory. |
| `NEAR_NETWORK` | `testnet`. |
| `NEAR_NODE_URL` | `https://rpc.testnet.near.org` or your chosen testnet RPC. |
| `NEAR_CORE_CONTRACT_ID` | Deployed core account ID. |
| `NEAR_TOKEN_CONTRACT_ID` | Deployed token account ID. |
| `OPERATOR_ACCOUNT_ID` | The account used as `OPERATOR` at deployment. |
| `OPERATOR_PRIVATE_KEY` | That operator account's NEAR key pair. Keep secret. |
| `OPERATOR_API_KEY` | A strong local demo secret; set the same value as `NEXT_PUBLIC_OPERATOR_KEY` in the frontend config. |
| `ORACLE_PRIVATE_KEY` | Base58 Ed25519 seed for the quote oracle. |

Install and start:

```sh
npm install
npm run dev
```

Run from the `backend/` directory. Confirm `http://localhost:4000/health` returns `{ "ok": true }`. On startup, the backend initializes NEAR access and rebuilds its local projections from previously ingested events. After deploying to a new contract, its event history starts empty from the backend's perspective.

Useful commands: `npm test` runs backend unit tests; `npm run rebuild` reprojects cached `flows.events[]`; `npm run reset` clears local JSON demo state and **does not reset on-chain contracts**. Back up `backend/data/` if you need the local history.

## 5. Configure and run the frontend

Create `frontend/.env.local` from `frontend/.env.local.example` and set:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_CORE_CONTRACT=ledgerly-core.testnet
NEXT_PUBLIC_TOKEN_CONTRACT=mock-usdc.testnet
NEXT_PUBLIC_NETWORK=testnet
NEXT_PUBLIC_OPERATOR_KEY=<same-local-demo-value-as-backend-OPERATOR_API_KEY>
```

The frontend's token storage check uses the network's public RPC endpoint by default. It also accepts `NEXT_PUBLIC_NEAR_RPC_URL` if you need a specific RPC endpoint. Restart the Next.js dev server after changing environment variables because these public values are embedded at build time.

Run from `frontend/`:

```sh
npm install
npm run dev
```

Open `http://localhost:3000`, connect the NEAR wallet on testnet, and approve each transaction in the wallet. `NEXT_PUBLIC_OPERATOR_KEY` is shipped to the browser. It is acceptable only for a private/local demo; it is not a secure production operator-authentication mechanism. In production, operator actions need server-side authentication and the operator key must never be exposed to the browser.

## 6. Switch actor wallets during the demo

The top-right wallet control displays the connected account and has a **Disconnect** action. The app currently obtains the first account returned by the connected wallet. To switch actors:

1. Disconnect in Ledgerly.
2. Switch the selected account in the wallet extension/wallet app (or use a separate browser profile with the appropriate wallet account).
3. Connect again and verify the displayed account ID before performing the next role's action.

The app's role tabs do not impersonate an actor, change the wallet, or guarantee access. Use distinct testnet accounts and check the account shown in the header. Operator console requests are an exception: they are authorized by the backend API key and signed server-side with `OPERATOR_PRIVATE_KEY`, not by the connected browser account.

## 7. MVP demonstration flow

A clean narrative can use a **PO-backed invoice** first. Start by creating each actor wallet and making sure demo accounts are configured in the app on testnet.

### A. Investor onboarding

1. Connect the investor wallet; open **Investor → Create capital account**.
2. Submit an initial mUSDC amount and policy. `create_capital_account` asks the mock token to mint the amount to the core contract and records an available capital account for the calling investor.
3. The current backend allocation logic reads its investor projection data. For an MVP, complete investor onboarding through the app and confirm the investor appears in the backend projections before the operator presses fund. Collection events are ingested into projections; if projections are stale, use the backend's rebuild command.

### B. Supplier requests PO financing

1. Switch/connect the supplier wallet and open **Supplier → New purchase order**.
2. Enter the buyer account, face value, requested financing, and procurement payee, then fill in PO document/reference number, goods/services description, quantity, unit, and expected delivery date. The backend normalizes those fields and computes the SHA-256 evidence hash before preparing the contract call; only that hash is written on-chain.
3. The PO appears as `Created`.

### C. Buyer confirms PO

1. Switch/connect the named buyer wallet.
2. Open **Buyer**, find the PO, and confirm it. The contract only accepts confirmation from the buyer recorded on the PO.

### D. Operator verifies and funds PO

1. Open **Operator**. The operator console uses the backend API key and configured backend operator signer.
2. Verify the buyer-confirmed PO, open the opportunity, then fund it. The backend builds allocations from indexed investor balances unless explicit allocations are supplied through the API. Token transfer to the procurement payee requires that payee to be registered and funded by available contract token balance.
3. Confirm the PO becomes `Active`. Record milestones if desired (the contract allows supplier, buyer, or operator to record them while active).

### E. Supplier submits invoice

1. Switch/connect the supplier wallet and create an invoice. For the PO-backed path, use the active PO and the same buyer as debtor. Or select the direct path to skip PO financing; direct invoices require buyer confirmation before operator verification.
2. Submit the invoice with face value, due date, invoice number, issue/delivery dates, goods/services description, quantity, unit, payment terms, and source document reference. The backend computes a domain-separated SHA-256 hash from the normalized details and sends the digest to the contract; the raw details are not stored on-chain by this flow.

### F. Operator verifies and prices

1. Operator verifies the invoice (for a direct invoice, the buyer must confirm it first).
2. Operator records a quote. The backend pricing service calculates the purchase price and signs the quote using `ORACLE_PRIVATE_KEY`.

### G. Supplier accepts and buyer acknowledges assignment

1. Supplier accepts the offer.
2. Buyer/debtor acknowledges the assignment notice.
3. Operator records the assignment.

The supplier acceptance action is a click-through flow: the backend prepares `accept_offer` with the quote and assignment hashes and leaves the optional detached-signature fields null. The supplier submits the transaction from the wallet recorded on the invoice, and the contract checks that signer and that the quote hash matches. This MVP path relies on the supplier's NEAR transaction authorization rather than a separate Ed25519 signature; production policy may require making the detached signature mandatory.

### H. Operator executes acquisition

1. Operator executes acquisition from the Operator console.
2. On the PO-backed path, the quote purchase price plus any supplier top-up must cover PO principal plus its fixed 1% fee. If not, the invoice becomes `AwaitingTopUp` and the operator console reports the shortfall.
3. Supplier connects and uses **Top up shortfall** if necessary; this is a token `ft_transfer_call` to the core and uses `topup:<invoice_id>`. The frontend checks/registers the supplier sender if needed. Operator retries acquisition.
4. On success, PO investors are repaid pro rata, invoice investor capital is deployed, the PO is marked repaid, and the supplier receives any residual. Pre-register the supplier as a token recipient before operator acquisition.

### I. Debtor repays collection

1. Switch/connect the debtor wallet.
2. Open the invoice under **Buyer** and choose **Pay** after acquisition is active.
3. The frontend checks/registers the debtor wallet if needed and submits `ft_transfer_call` with `collection:<invoice_id>`. The debtor must hold enough mUSDC and NEAR for gas and any required storage registration.
4. The core credits collections pro rata to invoice investors. Repeat payment for partial collections; status becomes `Settled` when cumulative collection reaches the invoice face value.

### Direct invoice variant

Skip PO creation, confirmation, and PO funding. Supplier submits an invoice without a PO; buyer confirms it; operator verifies, quotes, and records the assignment after supplier acceptance and buyer acknowledgement; operator acquires it; debtor pays through the same collection flow. Direct acquisition sends the effective purchase price/top-up to the supplier, so the supplier must be registered as a token recipient.

## 8. Roles, signing, and who pays

| Action | Who signs/pays |
| --- | --- |
| Create/confirm PO; submit/confirm invoice; accept offer; acknowledge assignment; debtor collection; supplier top-up | The relevant actor in the browser wallet pays NEAR gas. A token storage deposit is also paid by that wallet if automatic registration is needed. NEP-141 transfer calls attach 1 yoctoNEAR separately. |
| Investor capital account creation | Investor browser wallet signs and pays gas; the contract's mock-token mint registers the core recipient. |
| Verify/open/fund PO; verify/quote/record assignment/acquire invoice | Backend operator account signs and pays gas, triggered through the operator console's backend API. |
| Token storage for recipients of backend/operator transfers | Must be registered beforehand; the `register-storage.sh` helper uses `STORAGE_PAYER` to pay these deposits. |

## 9. Known MVP constraints and pre-demo checklist

- The backend stores projections in local JSON; it is not a production database or multi-instance indexer. Keep the same data directory for the demo.
- Ensure the backend operator key controls the configured operator account and that `ORACLE_PRIVATE_KEY` is set, or pricing will fail.
- The frontend API key is public; do not expose this setup to the public internet.
- Manually register receivers for backend-signed transfers, including procurement payees and suppliers. Frontend auto-registration only covers the connected account for token transfer calls.
- Make sure the debtor has mUSDC for payment. `mock-usdc.mint` is public and intended only for testnet demos; minting also auto-registers the recipient. Never use this token on mainnet or as a real asset.
- The supplier `accept_offer` UI uses on-chain wallet authorization and omits the optional detached signature; require detached signatures in the contract and frontend if production policy needs them.
- The `/supplier/invoices/new` page wraps its `useSearchParams()` form in a Suspense boundary; rerun `npm run build` after frontend changes to check for other build issues.
- Do not use `setup-backend.sh`, `setup-frontend.sh`, or `setup-contracts.sh` to refresh an existing checkout without inspecting them first; these scaffold scripts remove and recreate their respective directories.
- Do not rely on evidence hashes as proof of document validity. The contract stores hashes but does not retrieve or verify the source documents.
