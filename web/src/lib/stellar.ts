export const HORIZON_TESTNET_URL =
  process.env.NEXT_PUBLIC_HORIZON_URL || "https://horizon-testnet.stellar.org";

export const SOROBAN_RPC_TESTNET_URL =
  process.env.NEXT_PUBLIC_SOROBAN_RPC_URL || "https://soroban-testnet.stellar.org";

export const ORBIT_VAULT_CONTRACT_ID =
  process.env.NEXT_PUBLIC_ORBIT_VAULT_CONTRACT_ID || "";

export interface StellarNetworkStatus {
  horizonHealthy: boolean;
  sorobanHealthy: boolean;
  latestLedger: number | null;
  protocolVersion: number | null;
  networkPassphrase: string;
  checkedAt: string;
}

export interface HorizonAccountSummary {
  accountId: string;
  xlmBalance: string;
  otherBalances: Array<{ assetCode: string; balance: string }>;
  sequence: string;
  recentTxCount: number;
}

export function isValidStellarPublicKey(key: string): boolean {
  return /^G[A-Z2-7]{55}$/.test(key.trim());
}

export function isValidSorobanContractId(id: string): boolean {
  return /^C[A-Z2-7]{55}$/.test(id.trim());
}

export async function fetchStellarNetworkStatus(): Promise<StellarNetworkStatus> {
  let latestLedger: number | null = null;
  let protocolVersion: number | null = null;
  let sorobanHealthy = false;
  let horizonHealthy = false;

  const [sorobanRes, horizonRes] = await Promise.allSettled([
    fetch(SOROBAN_RPC_TESTNET_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getLatestLedger",
      }),
    }),
    fetch(`${HORIZON_TESTNET_URL}/ledgers?order=desc&limit=1`),
  ]);

  if (sorobanRes.status === "fulfilled" && sorobanRes.value.ok) {
    const data = await sorobanRes.value.json();
    if (data?.result?.sequence) {
      sorobanHealthy = true;
      latestLedger = Number(data.result.sequence);
      protocolVersion = Number(data.result.protocolVersion || 0) || null;
    }
  }

  if (horizonRes.status === "fulfilled" && horizonRes.value.ok) {
    const data = await horizonRes.value.json();
    const record = data?._embedded?.records?.[0];
    if (record?.sequence) {
      horizonHealthy = true;
      if (!latestLedger) latestLedger = Number(record.sequence);
      if (!protocolVersion && record.protocol_version) {
        protocolVersion = Number(record.protocol_version);
      }
    }
  }

  return {
    horizonHealthy,
    sorobanHealthy,
    latestLedger,
    protocolVersion,
    networkPassphrase: "Test SDF Network ; September 2015",
    checkedAt: new Date().toISOString(),
  };
}

export async function fetchHorizonAccount(
  publicKey: string
): Promise<HorizonAccountSummary> {
  const trimmed = publicKey.trim();
  if (!isValidStellarPublicKey(trimmed)) {
    throw new Error("Invalid Stellar public key (must start with G and be 56 chars).");
  }

  const [accRes, txRes] = await Promise.all([
    fetch(`${HORIZON_TESTNET_URL}/accounts/${trimmed}`),
    fetch(`${HORIZON_TESTNET_URL}/accounts/${trimmed}/transactions?order=desc&limit=5`),
  ]);

  if (!accRes.ok) {
    if (accRes.status === 404) {
      throw new Error("Account not funded on Stellar Testnet yet. Use Friendbot to fund it.");
    }
    throw new Error(`Horizon returned HTTP ${accRes.status}`);
  }

  const acc = await accRes.json();
  const balances: Array<{ asset_type: string; asset_code?: string; balance: string }> =
    acc.balances || [];

  const native = balances.find((b) => b.asset_type === "native");
  const otherBalances = balances
    .filter((b) => b.asset_type !== "native")
    .map((b) => ({
      assetCode: b.asset_code || "ASSET",
      balance: b.balance,
    }));

  let recentTxCount = 0;
  if (txRes.ok) {
    const txData = await txRes.json();
    recentTxCount = txData?._embedded?.records?.length || 0;
  }

  return {
    accountId: acc.account_id,
    xlmBalance: native ? Number(native.balance).toFixed(2) : "0.00",
    otherBalances,
    sequence: String(acc.sequence || "0"),
    recentTxCount,
  };
}

export async function fundWithFriendbot(publicKey: string): Promise<{ hash?: string; ok: boolean; message: string }> {
  const trimmed = publicKey.trim();
  if (!isValidStellarPublicKey(trimmed)) {
    return { ok: false, message: "Invalid Stellar public key." };
  }
  const res = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(trimmed)}`);
  if (!res.ok) {
    const text = await res.text();
    return { ok: false, message: `Friendbot error (${res.status}): ${text.slice(0, 120)}` };
  }
  const data = await res.json();
  return {
    ok: true,
    hash: data.hash,
    message: "Funded 10,000 Testnet XLM via Friendbot.",
  };
}
