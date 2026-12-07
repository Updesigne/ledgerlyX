# Ledgerly

A decentralized trade finance platform on X Layer blockchain that revolutionizes how businesses access working capital, suppliers get paid faster, and investors participate in global trade.

---

## Table of Contents

1. [What is Ledgerly?](#what-is-ledgerly)
2. [The Problem We're Solving](#the-problem-were-solving)
3. [How It Works](#how-it-works)
4. [Architecture Overview](#architecture-overview)
5. [User Roles](#user-roles)
6. [TapeOut Circuit Explained](#tapeout-circuit-explained)
7. [Technology Stack](#technology-stack)
8. [Getting Started Locally](#getting-started-locally)
9. [Deployment](#deployment)
10. [License](#license)

---

## What is Ledgerly?

Ledgerly is a **decentralized trade finance platform** that digitizes and democratizes the traditional trade finance ecosystem. Built on the X Layer blockchain, Ledgerly provides an immutable, transparent, and efficient framework for:

- **Invoice Financing**: Suppliers can unlock working capital instantly against outstanding invoices
- **Supply Chain Transparency**: All transactions are recorded on-chain with verifiable audit trails
- **Investor Participation**: Accredited investors can directly participate in trade finance assets
- **Automated Settlement**: Smart contracts execute payments and asset transfers without intermediaries

The platform leverages zero-knowledge proofs through TapeOut circuits to ensure private yet verifiable calculations for tiered pricing models.

---

## The Problem We're Solving

Traditional trade finance is plagued by inefficiencies that cost businesses billions annually:

### 🏢 Traditional Trade Finance Challenges

| Problem | Impact | Ledgerly Solution |
|---------|--------|-------------------|
| **Lengthy Approval Cycles** | 30-90 days for invoice funding | Instant funding via smart contracts |
| **Opaque Pricing** | Hidden fees and markups | Transparent, algorithmic pricing |
| **Limited Access** | Only large corporations qualify | Permissionless access for qualified participants |
| **Manual Processes** | Paper-based, error-prone | Automated, digital workflows |
| **Geographic Barriers** | Restricted to regional players | Global, borderless platform |

### 💰 The Cost of Inefficiency

- **Small businesses** wait 60+ days for supplier payments
- **Banks** spend $1,000-$5,000 per transaction on processing
- **Investors** lack access to diversified trade finance portfolios
- **Trade ecosystems** lose 5-10% in transaction costs due to intermediation

Ledgerly eliminates these frictions through blockchain automation and transparent pricing.

---

## How It Works

```mermaid
flowchart LR
    subgraph "1. Invoice Creation"
        A[Supplier] -->|Creates Invoice| B[Buyer]
    end
    
    subgraph "2. Financing Request"
        C[Supplier] -->|Requests Funding| D[Smart Contract]
        D -->|Validates| E[TapeOut Pricing]
    end
    
    subgraph "3. Investment"
        F[Investor] -->|Funds Invoice| G[Smart Contract]
    end
    
    subgraph "4. Settlement"
        H[Buyer Pays] --> I[Smart Contract Distributes]
        I --> J[Supplier Receives Payment]
        I --> K[Investor Receives Return]
    end
    
    D --> E
    E --> F
    F --> D
```

### Step-by-Step Process

1. **Invoice Generation**
   - Supplier creates an invoice against a buyer
   - Terms are recorded on the blockchain

2. **Financing Request**
   - Supplier submits financing request to Ledgerly
   - Smart contract validates invoice authenticity

3. **TapeOut Pricing Calculation**
   - TapeOut circuit computes tiered pricing based on:
     - Invoice risk profile
     - Tenure (days to maturity)
     - Market liquidity conditions
     - Investor risk appetite

4. **Investment & Funding**
   - Investors select invoices to fund
   - Funds are transferred instantly via smart contract

5. **Payment & Settlement**
   - Buyer pays upon invoice due date
   - Smart contract automatically distributes:
     - Principal to investor
     - Returns based on agreed terms
     - Fees to operator

---

## Architecture Overview

```mermaid
graph TD
    subgraph "User Interface"
        A[Web Application] --> B[Next.js Frontend]
    end
    
    subgraph "Business Logic Layer"
        B --> C[Express API Server]
        C --> D[viem Client]
    end
    
    subgraph "Blockchain Layer"
        D --> E[LedgerlyCore Contract]
        D --> F[TapeOutTierLogic Contract]
        E --> G[X Layer Blockchain]
        F --> G
    end
    
    subgraph "Pricing Engine"
        G --> H[TapeOut Circuit]
        H --> I[ZK Proof Generator]
    end
    
    subgraph "External Systems"
        J[Wallet Connect] --> A
        K[Token Prices] --> C
    end
```

### Data Flow Diagram

```mermaid
sequenceDiagram
    participant User as User (Supplier/Buyer/Investor)
    participant FE as Frontend
    participant BE as Backend
    participant SC as Smart Contract
    participant TO as TapeOut Circuit
    
    User->>FE: Interact with UI
    FE->>BE: API Request
    BE->>SC: Blockchain Transaction
    SC->>TO: Pricing Query
    TO-->>SC: Pricing Response
    SC-->>BE: Transaction Receipt
    BE-->>FE: API Response
    FE-->>User: Update UI
```

---

## User Roles

Ledgerly defines four distinct roles that participants can fulfill:

### 📦 Supplier

**Responsibilities:**
- Create and submit invoices for financing
- Receive immediate payment upon funding
- Manage invoice status and terms
- Withdraw funds to connected wallet

**Key Actions:**
- Generate invoice with buyer details
- Submit financing request with required documents
- Update shipment/tracking information

### 🛒 Buyer

**Responsibilities:**
- Validate invoice authenticity
- Commit to payment terms
- Release funds upon invoice maturity
- Maintain payment history

**Key Actions:**
- Accept/deny financing offers
- Confirm invoice delivery
- Execute payment transaction

### 💰 Investor

**Responsibilities:**
- Provide liquidity by funding invoices
- Earn interest on trade finance assets
- Manage investment portfolio
- Track returns and risk metrics

**Key Actions:**
- Browse available financing opportunities
- Apply risk filters and tier selection
- Approve/fund specific invoices
- Monitor portfolio performance

### ⚙️ Operator

**Responsibilities:**
- Configure platform parameters
- Maintain system governance
- Collect platform fees
- Oversee compliance and audits

**Key Actions:**
- Update pricing tiers and parameters
- Manage whitelists/blacklists
- Configure fee structures
- Execute governance proposals

---

## TapeOut Circuit Explained

The TapeOut circuit is Ledgerly's proprietary pricing engine that ensures fair, dynamic, and privacy-preserving pricing calculations.

### 📊 TapeOutTierLogic Architecture

```mermaid
graph LR
    A[Invoice Data] --> B[TapeOut Circuit]
    C[Market Conditions] --> B
    D[Risk Parameters] --> B
    B --> E[ZK Pricing Proof]
    E --> F[Smart Contract]
```

### How TapeOut Calculates Pricing

1. **Input Parameters**
   - Invoice amount and currency
   - Tenure (days to maturity)
   - Buyer/Supplier credit scores
   - Historical payment data
   - Market liquidity indicators

2. **Tiered Pricing Model**
   ```
   Rate = Base Rate + Risk Premium + Liquidity Adjustment
   
   Where:
   - Base Rate: Market benchmark
   - Risk Premium: Calculated based on counterparty risk
   - Liquidity Adjustment: Market supply/demand factors
   ```

3. **Privacy Preservation**
   - ZK proofs validate calculations without revealing sensitive data
   - Investors see only the final pricing, not underlying risk inputs
   - Suppliers' credit data remains confidential

### Circuit Workflow

```mermaid
flowchart LR
    A[Collect Invoice Metadata] --> B[Hash Sensitive Data]
    B --> C[Generate ZK Witness]
    C --> D[Execute Circuit Logic]
    D --> E[Generate Proof]
    E --> F[Verify On-Chain]
    F --> G[Apply Calculated Pricing]
```

---

## Technology Stack

### Frontend
- **Framework**: Next.js 14 (App Router)
- **Styling**: Tailwind CSS + Radix UI
- **State**: Zustand (global state), React Query (server state)
- **Wallets**: Web3Modal, wagmi, viem

### Backend
- **Runtime**: Node.js 20+
- **Framework**: Express.js
- **Blockchain**: viem (EVM interactions)
- **Database**: PostgreSQL (for off-chain data)
- **Authentication**: JWT + OAuth 2.0

### Smart Contracts
- **Language**: Solidity ^0.8.24
- **Toolchain**: Foundry (forge, cast, anvil)
- **Standards**: ERC-20 (MockUSDC), ERC-4626 (Tokenized Assets)
- **Deployment**: X Layer (Chain ID: 1952 testnet, 196 mainnet)

### Infrastructure
- **CI/CD**: GitHub Actions
- **Testing**: Hardhat (contracts), Jest (backend)
- **Monitoring**: Sentry, Datadog
- **Storage**: IPFS (decentralized file storage)

---

## Getting Started Locally

### Prerequisites

```yaml
Node.js: ">=18.0.0"
npm/yarn: ">=9.0.0"
Foundry: ">=0.2.0"
Docker: ">=24.0.0" (optional, for database)
X Layer Wallet: MetaMask or similar
Testnet OKB: Request from faucet
```

### 1. Clone & Setup

```bash
git clone https://github.com/ledgerly/ledgerly.git
cd ledgerly

# Set up environment variables
cp .env.example .env
# Configure all .env files in subdirectories
```

### 2. Smart Contracts (Solidity)

```bash
cd contracts/xlayer

# Install dependencies
forge install

# Build contracts
forge build

# Run tests
forge test

# Start local network (optional)
anvil --fork-url https://lsh-testnet.xlayer.tech

# Deploy to testnet
source .env
forge script script/Deploy.s.sol:DeployScript \
  --rpc-url $XLAYER_RPC_URL \
  --private-key $DEPLOYER_PRIVATE_KEY \
  --broadcast \
  --verify
```

### 3. Backend API Server

```bash
cd backend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with deployed contract addresses

# Run development server
npm run dev
# Server available at http://localhost:3001

# Run tests
npm test
```

### 4. Frontend Application

```bash
cd frontend

# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with API base URL

# Run development server
npm run dev
# Application available at http://localhost:3002
```

### 5. Verify Setup

1. Connect your wallet to the frontend
2. Switch to X Layer testnet
3. Fund your wallet with test OKB from faucet
4. Navigate through each role's interface:
   - Supplier: Create invoice
   - Buyer: Validate and accept
   - Investor: Browse and fund
   - Operator: Access admin panel

---

## Deployment

### Testnet Deployment (X Layer)

1. **Obtain Test OKB** from [X Layer Faucet](https://faucet.xlayer.tech/)

2. **Deploy Contracts**:
```bash
cd contracts/xlayer
forge script script/Deploy.s.sol:DeployScript \
  --rpc-url https://lsh-testnet.xlayer.tech \
  --private-key $PRIVATE_KEY \
  --broadcast
```

3. **Update Environment Variables**:
   - Update `backend/.env` with new contract addresses
   - Update `frontend/.env` with API endpoint

4. **Deploy Backend & Frontend**:
```bash
# Backend
cd backend && npm run build && pm2 start ecosystem.config.js

# Frontend
cd frontend && npm run build && npm start
```

### Mainnet Migration

Follow the same process on mainnet RPC endpoint and verify all contract addresses before going live.

---

## Project Structure

```
ledgerly/
├── contracts/
│   └── xlayer/
│       ├── src/
│       │   ├── LedgerlyCore.sol        # Main platform contract
│       │   └── TapeOutTierLogic.sol    # Pricing engine
│       ├── scripts/
│       │   └── tapeout/
│       │       └── README.md           # Circuit documentation
│       ├── test/
│       └── foundry.toml
├── backend/
│   ├── src/
│   │   ├── config.ts
│   │   ├── services/
│   │   │   └── tapeout.ts            # Circuit integration
│   │   └── controllers/
│   ├── tests/
│   └── .env.example
├── frontend/
│   ├── src/app/
│   │   ├── supplier/
│   │   ├── buyer/
│   │   ├── investor/
│   │   └── operator/
│   ├── components/
│   └── .env.example
├── docs/
└── README.md
```

---
 
## Team
 
**Led by [Your Name]** - Software Engineer from Polytechnic Bamenda with a passion for blockchain technology and financial innovation. The vision for Ledgerly stems from firsthand experience with traditional trade finance inefficiencies and a drive to build decentralized solutions that empower small businesses and democratize financial access.
 
---
 
## License

Ledgerly is licensed under the MIT License. See [LICENSE](LICENSE) for details.

---

*Made with 💙 for the future of decentralized trade finance.*