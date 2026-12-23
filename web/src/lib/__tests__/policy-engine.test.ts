import { describe, it, expect } from "vitest";
import { evaluateMilestonePolicy, deterministicHexDigest } from "../policy-engine";
import { DEMO_BENEFICIARY_KEY } from "../wallet";

describe("AI Policy & Risk Verifier Engine", () => {
  it("approves a well-evidenced milestone within risk ceiling", () => {
    const res = evaluateMilestonePolicy({
      milestoneTitle: "Soroban Contract Audit & Testnet Deploy",
      trancheAmount: 4000,
      vaultTotalAmount: 10000,
      maxRiskScore: 35,
      deliverableUri: "https://github.com/orbitvault/contracts/commit/abc1234",
      proofSummary: "Deployed audited Soroban WASM to Testnet with 100% unit test pass.",
      beneficiaryAddress: DEMO_BENEFICIARY_KEY,
    });

    expect(res.passed).toBe(true);
    expect(res.verdict).toBe("APPROVED");
    expect(res.riskScore).toBeLessThanOrEqual(35);
    expect(res.proofHashHex).toHaveLength(64);
    expect(res.policyHashHex).toHaveLength(64);
  });

  it("blocks a high-risk milestone with untrusted URI and excessive concentration", () => {
    const res = evaluateMilestonePolicy({
      milestoneTitle: "Unverified Payout",
      trancheAmount: 9500,
      vaultTotalAmount: 10000,
      maxRiskScore: 30,
      deliverableUri: "http://random-site.xyz/file",
      proofSummary: "done",
      beneficiaryAddress: "INVALID_ADDRESS",
    });

    expect(res.passed).toBe(false);
    expect(res.verdict).toBe("BLOCKED");
    expect(res.riskScore).toBeGreaterThan(30);
  });

  it("produces deterministic 32-byte hex digests", () => {
    const a = deterministicHexDigest("orbit-vault-proof");
    const b = deterministicHexDigest("orbit-vault-proof");
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
  });
});
