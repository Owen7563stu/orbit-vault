# OrbitVault: AI-Guarded Milestone Escrow on Stellar Soroban

Built for Stellar Hacks: Full Orbit (DoraHacks, Dec 2026).

OrbitVault pairs a Soroban milestone escrow contract with a deterministic policy verifier so DAOs, grant programs, and agent treasuries only release USDC, XLM, EURC, or PYUSD tranches when deliverable proofs stay below an on-chain risk ceiling.

## Live Deployment (Verified on Stellar Testnet and Vercel)

- Live Demo: https://web-eosin-five-66.vercel.app
- GitHub Repository: https://github.com/Owen7563stu/orbit-vault
- Stellar Testnet Contract ID: `CC5YSVJC7ROB5FW6VP77SDO4IJQAW46NMWQZETZAUFBZIQW3QVITOW6I`
- Contract Explorer: https://lab.stellar.org/r/testnet/contract/CC5YSVJC7ROB5FW6VP77SDO4IJQAW46NMWQZETZAUFBZIQW3QVITOW6I
- WASM Upload TX: https://stellar.expert/explorer/testnet/tx/1b1de4916a2336748949b983547c59a62728d85a741cbab7d380acbb27d08a70
- Contract Deploy TX: https://stellar.expert/explorer/testnet/tx/cf6479df73f63ec322d81aa20305f1fd84c0a0f8fdee171250f6479517eb9c20
- Optimized WASM SHA-256: `f5e2fd0d7f462c24d30c3390512d592c4f0eb29f641156986ee0595054bccaca` (`11,159` bytes)

## Architecture

### Soroban Smart Contract (`contracts/orbit-vault/`)

- `create_vault`: initializes a multi-milestone escrow with a `max_risk_score` ceiling (0 to 100) and a designated `guardian` policy attester.
- `deposit`: locks Stellar Asset Contract (SAC) tokens into the vault.
- `submit_deliverable`: lets the beneficiary record a 32-byte `proof_hash` (`BytesN<32>`).
- `attest_policy`: lets the guardian write `risk_score`, `passed`, and `policy_hash` (`BytesN<32>`) on-chain.
- `release_milestone`: releases tranche funds only when `PolicyApproved` is set and `risk_score <= max_risk_score`.
- `cancel_and_refund`: refunds all unreleased tranches to the depositor and closes the vault.

### Web Dashboard (`web/`, Next.js 15 + Tailwind)

- Queries live Stellar Testnet Horizon and Soroban RPC for latest ledger, protocol version, account balances, and one-click Friendbot XLM funding.
- Connects to Freighter or Varial wallets, plus includes an instant Demo Mode so judges can test the full workflow without installing a wallet extension.
- Runs the deterministic policy verifier (`web/src/lib/policy-engine.ts`) to hash deliverable artifacts into 32-byte `proof_hash` and `policy_hash` digests before attestation.

## Target Use Cases

- Grant committees (such as Stellar Community Fund or hackathon treasuries) releasing milestone tranches only after deliverable checks pass.
- Cross-border B2B contractor milestones settled in Stellar stablecoins (USDC, EURC, PYUSD).
- Autonomous agents paying sub-agents under hard on-chain spending and risk caps.

## What Is Live vs. Simulated

- Live right now: deployed Soroban contract on Stellar Testnet (`CC5YSVJC7ROB5FW6VP77SDO4IJQAW46NMWQZETZAUFBZIQW3QVITOW6I`), real Testnet Horizon and Soroban RPC telemetry, Friendbot funding, Freighter wallet detection, deterministic policy engine (`vitest` 6/6 passing), and Rust contract tests (`cargo test` 2/2 passing).
- Local interactive fallback: if `NEXT_PUBLIC_ORBIT_VAULT_CONTRACT_ID` is omitted in local dev, UI vault mutations run in local demo state so reviewers can click through the lifecycle with zero setup.

## Running Locally

### 1. Start the Web App

```bash
cd web && npm install && npm run dev
```

Open `http://localhost:3000`.

Run unit tests and production build:

```bash
cd web && npm test && npm run build
```

### 2. Test and Redeploy the Soroban Contract

Requires `rustup` (`wasm32-unknown-unknown` / `wasm32v1-none`) and `stellar` CLI (`brew install stellar-cli`):

```bash
./scripts/deploy-testnet.sh
```

The script runs `cargo test`, compiles the release `.wasm`, funds a Testnet deployer via Friendbot, deploys `orbit-vault`, calls `get_vault_count`, and writes `NEXT_PUBLIC_ORBIT_VAULT_CONTRACT_ID` into `web/.env.local`.

## Environment Variables (`web/.env.example`)

No private keys are required for the web frontend:

- `NEXT_PUBLIC_STELLAR_NETWORK=TESTNET`
- `NEXT_PUBLIC_HORIZON_URL=https://horizon-testnet.stellar.org`
- `NEXT_PUBLIC_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org`
- `NEXT_PUBLIC_ORBIT_VAULT_CONTRACT_ID=CC5YSVJC7ROB5FW6VP77SDO4IJQAW46NMWQZETZAUFBZIQW3QVITOW6I`
