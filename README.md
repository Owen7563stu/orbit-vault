# OrbitVault — AI-Guarded Milestone Escrow & Treasury Copilot on Stellar Soroban

Built for **Stellar Hacks: Full Orbit** (DoraHacks, Dec 2026).

## What It Does
**OrbitVault** combines **Stellar Soroban programmable milestone escrows** with an **AI Policy & Risk Verifier Copilot** so DAOs, grant programs, and agentic treasuries can release USDC/XLM/EURC/PYUSD tranches only when deliverable proofs pass deterministic on-chain risk ceilings.

- **Soroban Smart Contract (`contracts/orbit-vault/`)**:
  - `create_vault` — creates a multi-milestone escrow with a configurable `max_risk_score` (0–100) and designated `guardian` (AI policy attester).
  - `deposit` — locks Stellar Asset Contract (SAC) tokens into the escrow contract.
  - `submit_deliverable` — beneficiary submits a 32-byte `proof_hash` (`BytesN<32>`).
  - `attest_policy` — guardian records `risk_score`, `passed`, and `policy_hash` (`BytesN<32>`) on-chain.
  - `release_milestone` — releases tranche funds strictly when `PolicyApproved` and `risk_score <= max_risk_score`.
  - `cancel_and_refund` — refunds all unreleased funds to the depositor and closes the vault.
- **Next.js 15 + Tailwind Dashboard (`web/`)**:
  - Live **Stellar Testnet Horizon & Soroban RPC** telemetry (real-time latest ledger, protocol version, account balance inspector, and one-click Friendbot Testnet XLM funding).
  - **Freighter / Varial Wallet** connect + **Instant Demo Mode** for zero-friction judging.
  - Interactive **Milestone Escrow Builder** & **AI Policy Guard** generating deterministic 32-byte `proof_hash` and `policy_hash` digests.

## Who It Is For
- Ecosystem grant committees (e.g. Stellar Community Fund, hackathon organizers)
- B2B cross-border milestone payments using Stellar stablecoins (USDC, EURC, PYUSD)
- Autonomous AI agents paying contractors or sub-agents with policy guardrails

## Honest Status (What's Live vs. Mocked)
- **Live right now:** Real Stellar Testnet Horizon & Soroban RPC queries, Friendbot funding, Freighter wallet detection, deterministic AI Policy Engine (`vitest` unit-tested), and complete Soroban Rust contract + unit tests.
- **Simulated until Testnet contract ID is configured:** Vault state mutations in the UI run in local interactive mode when `NEXT_PUBLIC_ORBIT_VAULT_CONTRACT_ID` is empty, and bind to your deployed Soroban contract once `scripts/deploy-testnet.sh` is executed.

## How to Run

### 1. Run the Web App (One Command)
```bash
cd web && npm install && npm run dev
```
Open `http://localhost:3000`.

Run unit tests & production build:
```bash
cd web && npm test && npm run build
```

### 2. Build & Deploy Soroban Contract to Stellar Testnet
Requires `rustup` (`wasm32-unknown-unknown`) and `stellar` CLI (`brew install stellar-cli`):
```bash
./scripts/deploy-testnet.sh
```
This runs `cargo test`, builds the release `.wasm`, funds a Testnet deployer via Friendbot, deploys `orbit-vault` to Stellar Testnet, invokes `get_vault_count`, and writes `NEXT_PUBLIC_ORBIT_VAULT_CONTRACT_ID` into `web/.env.local`.

## Environment Variables (`web/.env.example`)
No secrets required:
- `NEXT_PUBLIC_STELLAR_NETWORK=TESTNET`
- `NEXT_PUBLIC_HORIZON_URL=https://horizon-testnet.stellar.org`
- `NEXT_PUBLIC_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org`
- `NEXT_PUBLIC_ORBIT_VAULT_CONTRACT_ID=` *(populated by `scripts/deploy-testnet.sh`)*

## Stellar Testnet Verification
- **Contract ID:** `<fill after running ./scripts/deploy-testnet.sh>`
- **Sample Tx Hash:** `<fill after running ./scripts/deploy-testnet.sh>`

## Live Deployment (Verified on Stellar Testnet & Vercel)

- **Live Demo URL:** https://web-eosin-five-66.vercel.app
- **Stellar Testnet Contract ID:** `CC5YSVJC7ROB5FW6VP77SDO4IJQAW46NMWQZETZAUFBZIQW3QVITOW6I`
- **Contract Explorer:** https://lab.stellar.org/r/testnet/contract/CC5YSVJC7ROB5FW6VP77SDO4IJQAW46NMWQZETZAUFBZIQW3QVITOW6I
- **WASM Upload TX:** https://stellar.expert/explorer/testnet/tx/1b1de4916a2336748949b983547c59a62728d85a741cbab7d380acbb27d08a70
- **Contract Deploy TX:** https://stellar.expert/explorer/testnet/tx/cf6479df73f63ec322d81aa20305f1fd84c0a0f8fdee171250f6479517eb9c20
- **Optimized WASM SHA-256:** `f5e2fd0d7f462c24d30c3390512d592c4f0eb29f641156986ee0595054bccaca` (`11,159` bytes)
