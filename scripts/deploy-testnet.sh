#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONTRACT_DIR="$ROOT_DIR/contracts/orbit-vault"
WASM_PATH="$CONTRACT_DIR/target/wasm32v1-none/release/orbit_vault.wasm"
if [ ! -f "$WASM_PATH" ] && [ -f "$CONTRACT_DIR/target/wasm32-unknown-unknown/release/orbit_vault.wasm" ]; then
  WASM_PATH="$CONTRACT_DIR/target/wasm32-unknown-unknown/release/orbit_vault.wasm"
fi
IDENTITY_NAME="${STELLAR_IDENTITY:-orbitvault-deployer}"

command -v cargo >/dev/null 2>&1 || { echo "Missing cargo. Install Rust via: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"; exit 1; }
command -v stellar >/dev/null 2>&1 || { echo "Missing stellar CLI. Install via: brew install stellar-cli"; exit 1; }

echo "==> 1. Ensuring wasm32-unknown-unknown target"
rustup target add wasm32-unknown-unknown >/dev/null 2>&1 || true

echo "==> 2. Running Soroban unit tests"
(cd "$CONTRACT_DIR" && cargo test)

echo "==> 3. Building release WASM"
(cd "$CONTRACT_DIR" && stellar contract build)

echo "==> 4. Ensuring Testnet deployer identity ($IDENTITY_NAME) & funding via Friendbot"
stellar keys generate "$IDENTITY_NAME" --network testnet --fund 2>/dev/null || true

echo "==> 5. Deploying OrbitVault to Stellar Testnet"
CONTRACT_ID=$(stellar contract deploy \
  --wasm "$WASM_PATH" \
  --source "$IDENTITY_NAME" \
  --network testnet)

echo "==> Deployed Contract ID: $CONTRACT_ID"

echo "==> 6. Smoke testing get_vault_count on Testnet"
stellar contract invoke \
  --id "$CONTRACT_ID" \
  --source "$IDENTITY_NAME" \
  --network testnet \
  -- get_vault_count

echo "NEXT_PUBLIC_ORBIT_VAULT_CONTRACT_ID=$CONTRACT_ID" > "$ROOT_DIR/web/.env.local"
echo "NEXT_PUBLIC_STELLAR_NETWORK=TESTNET" >> "$ROOT_DIR/web/.env.local"
echo "NEXT_PUBLIC_HORIZON_URL=https://horizon-testnet.stellar.org" >> "$ROOT_DIR/web/.env.local"
echo "NEXT_PUBLIC_SOROBAN_RPC_URL=https://soroban-testnet.stellar.org" >> "$ROOT_DIR/web/.env.local"

echo "==> Done! Contract ID saved to web/.env.local"
