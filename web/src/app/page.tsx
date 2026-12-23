"use client";

import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Wallet,
  Radio,
  Plus,
  CheckCircle2,
  XCircle,
  ArrowUpRight,
  RefreshCw,
  Sparkles,
  Lock,
  Unlock,
  Search,
  Coins,
} from "lucide-react";
import {
  fetchStellarNetworkStatus,
  fetchHorizonAccount,
  fundWithFriendbot,
  ORBIT_VAULT_CONTRACT_ID,
  StellarNetworkStatus,
  HorizonAccountSummary,
} from "@/lib/stellar";
import {
  evaluateMilestonePolicy,
  PolicyAttestationResult,
} from "@/lib/policy-engine";
import {
  connectFreighterWallet,
  connectDemoWallet,
  DEMO_BENEFICIARY_KEY,
  WalletState,
} from "@/lib/wallet";

type MilestoneState = "Pending" | "ProofSubmitted" | "PolicyApproved" | "PolicyBlocked" | "Released";

interface MilestoneItem {
  id: number;
  title: string;
  amount: number;
  status: MilestoneState;
  deliverableUri: string;
  proofSummary: string;
  attestation?: PolicyAttestationResult;
}

interface EscrowVault {
  id: number;
  name: string;
  asset: "USDC" | "XLM" | "EURC" | "PYUSD";
  beneficiary: string;
  maxRiskScore: number;
  funded: boolean;
  milestones: MilestoneItem[];
}

const INITIAL_VAULT: EscrowVault = {
  id: 1,
  name: "Stellar Q4 Agentic Treasury Grant",
  asset: "USDC",
  beneficiary: DEMO_BENEFICIARY_KEY,
  maxRiskScore: 35,
  funded: true,
  milestones: [
    {
      id: 0,
      title: "M1: Soroban Escrow Contract & Unit Tests",
      amount: 4000,
      status: "Pending",
      deliverableUri: "https://github.com/orbitvault/contracts/commit/8f4c12a",
      proofSummary:
        "Published Soroban SDK 22 milestone escrow contract with 100% passing unit tests and risk-score gate.",
    },
    {
      id: 1,
      title: "M2: Testnet Deployment & AI Policy Copilot",
      amount: 6000,
      status: "Pending",
      deliverableUri: "https://stellar.expert/explorer/testnet",
      proofSummary:
        "Live Next.js 15 dashboard connected to Horizon & Soroban Testnet RPC with cryptographic policy attestations.",
    },
  ],
};

export default function OrbitVaultPage() {
  const [wallet, setWallet] = useState<WalletState>({
    connected: false,
    mode: null,
    publicKey: null,
    network: "TESTNET",
  });
  const [walletError, setWalletError] = useState<string | null>(null);

  const [netStatus, setNetStatus] = useState<StellarNetworkStatus | null>(null);
  const [netLoading, setNetLoading] = useState(false);

  const [vaults, setVaults] = useState<EscrowVault[]>([INITIAL_VAULT]);
  const [activeVaultId, setActiveVaultId] = useState<number>(1);

  // New vault form
  const [newVaultName, setNewVaultName] = useState("");
  const [newAsset, setNewAsset] = useState<"USDC" | "XLM" | "EURC" | "PYUSD">("USDC");
  const [newBeneficiary, setNewBeneficiary] = useState(DEMO_BENEFICIARY_KEY);
  const [newMaxRisk, setNewMaxRisk] = useState(35);
  const [newM1Amount, setNewM1Amount] = useState(2500);
  const [newM2Amount, setNewM2Amount] = useState(2500);

  // Horizon inspector
  const [inspectKey, setInspectKey] = useState(DEMO_BENEFICIARY_KEY);
  const [inspectResult, setInspectResult] = useState<HorizonAccountSummary | null>(null);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [friendbotMsg, setFriendbotMsg] = useState<string | null>(null);

  const activeVault = vaults.find((v) => v.id === activeVaultId) || vaults[0];
  const totalVaultAmount = activeVault.milestones.reduce((s, m) => s + m.amount, 0);
  const releasedAmount = activeVault.milestones
    .filter((m) => m.status === "Released")
    .reduce((s, m) => s + m.amount, 0);

  const refreshNetwork = async () => {
    setNetLoading(true);
    try {
      const status = await fetchStellarNetworkStatus();
      setNetStatus(status);
    } finally {
      setNetLoading(false);
    }
  };

  useEffect(() => {
    refreshNetwork();
  }, []);

  const handleConnectFreighter = async () => {
    setWalletError(null);
    try {
      const state = await connectFreighterWallet();
      setWallet(state);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Failed to connect Freighter.");
    }
  };

  const handleConnectDemo = () => {
    setWalletError(null);
    setWallet(connectDemoWallet());
  };

  const handleCreateVault = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVaultName.trim()) return;
    const nextId = Math.max(...vaults.map((v) => v.id)) + 1;
    const created: EscrowVault = {
      id: nextId,
      name: newVaultName.trim(),
      asset: newAsset,
      beneficiary: newBeneficiary.trim() || DEMO_BENEFICIARY_KEY,
      maxRiskScore: newMaxRisk,
      funded: false,
      milestones: [
        {
          id: 0,
          title: "M1: Core Delivery & Verification",
          amount: Number(newM1Amount) || 1000,
          status: "Pending",
          deliverableUri: "https://github.com/orbitvault/deliverable/pull/1",
          proofSummary: "Initial milestone deliverable submitted for AI policy verification.",
        },
        {
          id: 1,
          title: "M2: Production Handover",
          amount: Number(newM2Amount) || 1000,
          status: "Pending",
          deliverableUri: "https://github.com/orbitvault/deliverable/releases/tag/v1.0",
          proofSummary: "Final production release and audit verification package.",
        },
      ],
    };
    setVaults((prev) => [created, ...prev]);
    setActiveVaultId(nextId);
    setNewVaultName("");
  };

  const updateVault = (vaultId: number, updater: (v: EscrowVault) => EscrowVault) => {
    setVaults((prev) => prev.map((v) => (v.id === vaultId ? updater(v) : v)));
  };

  const handleFundVault = () => {
    updateVault(activeVault.id, (v) => ({ ...v, funded: true }));
  };

  const handleUpdateMilestoneField = (
    milestoneId: number,
    field: "deliverableUri" | "proofSummary",
    value: string
  ) => {
    updateVault(activeVault.id, (v) => ({
      ...v,
      milestones: v.milestones.map((m) =>
        m.id === milestoneId ? { ...m, [field]: value } : m
      ),
    }));
  };

  const handleRunPolicyGuard = (milestone: MilestoneItem) => {
    const attestation = evaluateMilestonePolicy({
      milestoneTitle: milestone.title,
      trancheAmount: milestone.amount,
      vaultTotalAmount: totalVaultAmount,
      maxRiskScore: activeVault.maxRiskScore,
      deliverableUri: milestone.deliverableUri,
      proofSummary: milestone.proofSummary,
      beneficiaryAddress: activeVault.beneficiary,
    });

    updateVault(activeVault.id, (v) => ({
      ...v,
      milestones: v.milestones.map((m) =>
        m.id === milestone.id
          ? {
              ...m,
              attestation,
              status: attestation.passed ? "PolicyApproved" : "PolicyBlocked",
            }
          : m
      ),
    }));
  };

  const handleReleaseMilestone = (milestoneId: number) => {
    updateVault(activeVault.id, (v) => ({
      ...v,
      milestones: v.milestones.map((m) =>
        m.id === milestoneId && m.status === "PolicyApproved"
          ? { ...m, status: "Released" }
          : m
      ),
    }));
  };

  const handleInspectAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setInspectError(null);
    setFriendbotMsg(null);
    setInspectLoading(true);
    try {
      const data = await fetchHorizonAccount(inspectKey);
      setInspectResult(data);
    } catch (err) {
      setInspectResult(null);
      setInspectError(err instanceof Error ? err.message : "Lookup failed.");
    } finally {
      setInspectLoading(false);
    }
  };

  const handleFriendbot = async () => {
    setFriendbotMsg("Requesting 10,000 Testnet XLM from Friendbot...");
    const res = await fundWithFriendbot(inspectKey);
    setFriendbotMsg(res.message);
    if (res.ok) {
      const data = await fetchHorizonAccount(inspectKey).catch(() => null);
      if (data) {
        setInspectResult(data);
        setInspectError(null);
      }
    }
  };

  return (
    <div className="min-h-screen bg-orbit-bg text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-orbit-border bg-orbit-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/15 ring-1 ring-sky-400/30">
              <ShieldCheck className="h-6 w-6 text-sky-400" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                OrbitVault
              </h1>
              <p className="text-xs text-slate-400">
                AI-Guarded Milestone Escrow &amp; Treasury Copilot · Stellar Soroban
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {wallet.connected ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                <Wallet className="h-3.5 w-3.5" />
                <span className="font-mono">
                  {wallet.publicKey?.slice(0, 6)}…{wallet.publicKey?.slice(-6)}
                </span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] uppercase">
                  {wallet.mode}
                </span>
              </div>
            ) : (
              <>
                <button
                  onClick={handleConnectFreighter}
                  className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-medium text-slate-950 transition hover:bg-sky-400"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  Connect Freighter
                </button>
                <button
                  onClick={handleConnectDemo}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-sky-500/50 hover:text-white"
                >
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  Instant Demo Mode
                </button>
              </>
            )}
          </div>
        </div>
        {walletError && (
          <div className="border-t border-amber-500/30 bg-amber-500/10 px-6 py-2 text-xs text-amber-200">
            {walletError}
          </div>
        )}
      </header>

      {/* Live Stellar Testnet Telemetry Bar */}
      <div className="border-b border-orbit-border bg-orbit-surface/60">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-2.5 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <Radio
                className={`h-3.5 w-3.5 ${
                  netStatus?.sorobanHealthy ? "text-emerald-400" : "text-amber-400"
                }`}
              />
              Soroban Testnet RPC:{" "}
              <strong className="text-white">
                {netStatus?.sorobanHealthy ? "Online" : "Checking…"}
              </strong>
            </span>
            <span>
              Latest Ledger:{" "}
              <strong className="font-mono text-sky-300">
                {netStatus?.latestLedger ? `#${netStatus.latestLedger.toLocaleString()}` : "—"}
              </strong>
            </span>
            <span>
              Protocol:{" "}
              <strong className="font-mono text-white">
                {netStatus?.protocolVersion ? `v${netStatus.protocolVersion}` : "—"}
              </strong>
            </span>
            <span>
              Contract:{" "}
              <strong className="font-mono text-slate-200">
                {ORBIT_VAULT_CONTRACT_ID
                  ? `${ORBIT_VAULT_CONTRACT_ID.slice(0, 8)}…${ORBIT_VAULT_CONTRACT_ID.slice(-6)}`
                  : "Local Sim (Deploy via scripts/deploy-testnet.sh)"}
              </strong>
            </span>
          </div>
          <button
            onClick={refreshNetwork}
            disabled={netLoading}
            className="inline-flex items-center gap-1.5 text-sky-400 hover:text-sky-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${netLoading ? "animate-spin" : ""}`} />
            Refresh RPC
          </button>
        </div>
      </div>

      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-12">
        {/* Left Column: Vault List + Builder */}
        <section className="space-y-6 lg:col-span-4">
          {/* Vault Selector */}
          <div className="rounded-2xl border border-orbit-border bg-orbit-surface p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">Active Escrow Vaults</h2>
            <div className="space-y-2">
              {vaults.map((v) => {
                const tvl = v.milestones.reduce((s, m) => s + m.amount, 0);
                const selected = v.id === activeVault.id;
                return (
                  <button
                    key={v.id}
                    onClick={() => setActiveVaultId(v.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      selected
                        ? "border-sky-500/60 bg-sky-500/10"
                        : "border-orbit-border bg-slate-950/50 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-white">{v.name}</span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-sky-300">
                        {tvl.toLocaleString()} {v.asset}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Max Risk ≤ {v.maxRiskScore}/100</span>
                      <span>{v.funded ? "Funded" : "Unfunded"}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Create Vault Form */}
          <form
            onSubmit={handleCreateVault}
            className="rounded-2xl border border-orbit-border bg-orbit-surface p-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <Plus className="h-4 w-4 text-sky-400" />
              <h2 className="text-sm font-semibold text-white">Create Milestone Vault</h2>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-400">Vault Name</label>
                <input
                  value={newVaultName}
                  onChange={(e) => setNewVaultName(e.target.value)}
                  placeholder="e.g. RWA Oracle Integration Grant"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Stellar Asset</label>
                  <select
                    value={newAsset}
                    onChange={(e) =>
                      setNewAsset(e.target.value as "USDC" | "XLM" | "EURC" | "PYUSD")
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-sky-500"
                  >
                    <option value="USDC">USDC</option>
                    <option value="XLM">XLM</option>
                    <option value="EURC">EURC</option>
                    <option value="PYUSD">PYUSD</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Max AI Risk (0-100)</label>
                  <input
                    type="number"
                    min={10}
                    max={90}
                    value={newMaxRisk}
                    onChange={(e) => setNewMaxRisk(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-slate-400">Beneficiary G-Address</label>
                <input
                  value={newBeneficiary}
                  onChange={(e) => setNewBeneficiary(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-200 outline-none focus:border-sky-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-400">Milestone 1 Amount</label>
                  <input
                    type="number"
                    min={1}
                    value={newM1Amount}
                    onChange={(e) => setNewM1Amount(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-sky-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-400">Milestone 2 Amount</label>
                  <input
                    type="number"
                    min={1}
                    value={newM2Amount}
                    onChange={(e) => setNewM2Amount(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-sky-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full rounded-lg bg-sky-500 py-2 font-medium text-slate-950 transition hover:bg-sky-400"
              >
                Create Programmable Vault
              </button>
            </div>
          </form>

          {/* Live Horizon Testnet Account Inspector */}
          <div className="rounded-2xl border border-orbit-border bg-orbit-surface p-5">
            <div className="mb-3 flex items-center gap-2">
              <Search className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-white">
                Live Testnet Account Inspector
              </h2>
            </div>
            <form onSubmit={handleInspectAccount} className="space-y-2.5 text-xs">
              <input
                value={inspectKey}
                onChange={(e) => setInspectKey(e.target.value)}
                placeholder="Enter Stellar Testnet G-address..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-200 outline-none focus:border-emerald-500"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={inspectLoading}
                  className="flex-1 rounded-lg bg-emerald-500/20 py-2 font-medium text-emerald-300 ring-1 ring-emerald-500/40 hover:bg-emerald-500/30"
                >
                  {inspectLoading ? "Querying Horizon…" : "Query Horizon Testnet"}
                </button>
                <button
                  type="button"
                  onClick={handleFriendbot}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200 hover:border-amber-400/50"
                >
                  <Coins className="h-3.5 w-3.5 text-amber-400" />
                  Friendbot
                </button>
              </div>
            </form>

            {friendbotMsg && (
              <p className="mt-2.5 rounded-lg bg-amber-500/10 p-2 text-[11px] text-amber-200">
                {friendbotMsg}
              </p>
            )}
            {inspectError && (
              <p className="mt-2.5 rounded-lg bg-rose-500/10 p-2 text-[11px] text-rose-300">
                {inspectError}
              </p>
            )}
            {inspectResult && (
              <div className="mt-3 space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">XLM Balance</span>
                  <span className="font-mono font-semibold text-emerald-300">
                    {inspectResult.xlmBalance} XLM
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Sequence</span>
                  <span className="font-mono text-slate-200">{inspectResult.sequence}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Recent Txs</span>
                  <span className="font-mono text-slate-200">{inspectResult.recentTxCount}</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Active Vault & AI Policy Guard */}
        <section className="space-y-6 lg:col-span-8">
          {/* Vault Overview Card */}
          <div className="rounded-2xl border border-orbit-border bg-orbit-surface p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
                    Vault #{activeVault.id}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      activeVault.funded
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-amber-500/15 text-amber-300"
                    }`}
                  >
                    {activeVault.funded ? "Escrow Funded" : "Awaiting Deposit"}
                  </span>
                </div>
                <h2 className="mt-2 text-xl font-semibold text-white">{activeVault.name}</h2>
                <p className="mt-1 font-mono text-xs text-slate-400">
                  Beneficiary: {activeVault.beneficiary}
                </p>
              </div>

              {!activeVault.funded && (
                <button
                  onClick={handleFundVault}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                >
                  <Lock className="h-4 w-4" />
                  Deposit {totalVaultAmount.toLocaleString()} {activeVault.asset}
                </button>
              )}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <p className="text-xs text-slate-400">Total Escrowed</p>
                <p className="mt-1 font-mono text-lg font-semibold text-white">
                  {totalVaultAmount.toLocaleString()} {activeVault.asset}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <p className="text-xs text-slate-400">Released to Beneficiary</p>
                <p className="mt-1 font-mono text-lg font-semibold text-emerald-400">
                  {releasedAmount.toLocaleString()} {activeVault.asset}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-4">
                <p className="text-xs text-slate-400">AI Risk Ceiling</p>
                <p className="mt-1 font-mono text-lg font-semibold text-sky-400">
                  ≤ {activeVault.maxRiskScore} / 100
                </p>
              </div>
            </div>
          </div>

          {/* Milestones & AI Policy Guard */}
          <div className="space-y-4">
            {activeVault.milestones.map((m) => (
              <div
                key={m.id}
                className="rounded-2xl border border-orbit-border bg-orbit-surface p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-white">{m.title}</h3>
                    <p className="font-mono text-xs text-sky-300">
                      Tranche: {m.amount.toLocaleString()} {activeVault.asset}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                      m.status === "Released"
                        ? "bg-emerald-500/20 text-emerald-300"
                        : m.status === "PolicyApproved"
                        ? "bg-sky-500/20 text-sky-300"
                        : m.status === "PolicyBlocked"
                        ? "bg-rose-500/20 text-rose-300"
                        : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {m.status === "PolicyBlocked" ? (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {m.status}
                  </span>
                </div>

                {/* Deliverable Inputs */}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Deliverable Proof URI (GitHub / IPFS / Stellar Expert)
                    </label>
                    <input
                      value={m.deliverableUri}
                      disabled={m.status === "Released"}
                      onChange={(e) =>
                        handleUpdateMilestoneField(m.id, "deliverableUri", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-sky-500 disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-400">
                      Deliverable Evidence Summary
                    </label>
                    <input
                      value={m.proofSummary}
                      disabled={m.status === "Released"}
                      onChange={(e) =>
                        handleUpdateMilestoneField(m.id, "proofSummary", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-sky-500 disabled:opacity-60"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => handleRunPolicyGuard(m)}
                    disabled={!activeVault.funded || m.status === "Released"}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-500/20 px-4 py-2 text-xs font-medium text-indigo-200 ring-1 ring-indigo-400/40 transition hover:bg-indigo-500/30 disabled:opacity-40"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Run AI Policy Guard &amp; Attest
                  </button>

                  <button
                    onClick={() => handleReleaseMilestone(m.id)}
                    disabled={m.status !== "PolicyApproved"}
                    className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                  >
                    <Unlock className="h-4 w-4" />
                    Release {m.amount.toLocaleString()} {activeVault.asset}
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* AI Policy Attestation Receipt */}
                {m.attestation && (
                  <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950/80 p-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                      <span className="font-semibold text-white">
                        AI Policy Attestation Receipt
                      </span>
                      <span
                        className={`font-mono font-semibold ${
                          m.attestation.passed ? "text-emerald-400" : "text-rose-400"
                        }`}
                      >
                        Risk Score: {m.attestation.riskScore}/100 ({m.attestation.verdict})
                      </span>
                    </div>

                    <div className="mt-3 space-y-2">
                      {m.attestation.checks.map((c) => (
                        <div key={c.id} className="flex items-start gap-2">
                          {c.passed ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                          )}
                          <div>
                            <span className="font-medium text-slate-200">{c.label}: </span>
                            <span className="text-slate-400">{c.detail}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-1 border-t border-slate-800 pt-2.5 font-mono text-[10px] text-slate-400">
                      <div>proof_hash (BytesN&lt;32&gt;): 0x{m.attestation.proofHashHex}</div>
                      <div>policy_hash (BytesN&lt;32&gt;): 0x{m.attestation.policyHashHex}</div>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
