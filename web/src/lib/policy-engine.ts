export interface PolicyEvaluationInput {
  milestoneTitle: string;
  trancheAmount: number;
  vaultTotalAmount: number;
  maxRiskScore: number;
  deliverableUri: string;
  proofSummary: string;
  beneficiaryAddress: string;
}

export interface PolicyCheckItem {
  id: string;
  label: string;
  passed: boolean;
  riskDelta: number;
  detail: string;
}

export interface PolicyAttestationResult {
  riskScore: number;
  passed: boolean;
  verdict: "APPROVED" | "BLOCKED";
  policyHashHex: string;
  proofHashHex: string;
  checks: PolicyCheckItem[];
  evaluatedAt: string;
}

export function deterministicHexDigest(input: string): string {
  // Deterministic 64-char hex digest (32 bytes for Soroban BytesN<32>)
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  let h3 = 0x9e3779b9 ^ input.length;
  let h4 = 0x85ebca6b ^ input.length;

  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ ch, 2246822519);
    h4 = Math.imul(h4 ^ ch, 3266489917);
  }

  const parts = [h1, h2, h3, h4, h1 ^ h3, h2 ^ h4, h1 ^ h2, h3 ^ h4];
  return parts.map((n) => (n >>> 0).toString(16).padStart(8, "0")).join("");
}

export function evaluateMilestonePolicy(
  input: PolicyEvaluationInput
): PolicyAttestationResult {
  const checks: PolicyCheckItem[] = [];
  let riskScore = 5; // base protocol risk

  // 1. Deliverable URI & verifiable artifact check
  const uri = input.deliverableUri.trim();
  const hasVerifiableUri =
    /^https:\/\/(github\.com|gitlab\.com|ipfs\.io|arweave\.net|stellar\.expert|vercel\.app)\//i.test(
      uri
    ) || /^ipfs:\/\/[a-zA-Z0-9]+/.test(uri);

  if (hasVerifiableUri) {
    checks.push({
      id: "artifact-uri",
      label: "Verifiable Artifact Origin",
      passed: true,
      riskDelta: 0,
      detail: "Deliverable points to an immutable or verifiable host (GitHub/IPFS/Stellar).",
    });
  } else {
    riskScore += 30;
    checks.push({
      id: "artifact-uri",
      label: "Verifiable Artifact Origin",
      passed: false,
      riskDelta: 30,
      detail: "URI is missing or not from a trusted artifact host (+30 risk).",
    });
  }

  // 2. Proof substance check
  const summaryLen = input.proofSummary.trim().length;
  if (summaryLen >= 24) {
    checks.push({
      id: "proof-substance",
      label: "Deliverable Evidence Depth",
      passed: true,
      riskDelta: 0,
      detail: `Evidence note contains ${summaryLen} chars of verifiable context.`,
    });
  } else {
    riskScore += 25;
    checks.push({
      id: "proof-substance",
      label: "Deliverable Evidence Depth",
      passed: false,
      riskDelta: 25,
      detail: "Evidence summary is too brief (<24 chars) to audit (+25 risk).",
    });
  }

  // 3. Treasury tranche concentration check
  const ratio =
    input.vaultTotalAmount > 0 ? input.trancheAmount / input.vaultTotalAmount : 1;
  if (ratio <= 0.65) {
    checks.push({
      id: "tranche-cap",
      label: "Single-Tranche Concentration Cap",
      passed: true,
      riskDelta: 5,
      detail: `Tranche is ${(ratio * 100).toFixed(1)}% of vault TVL (within 65% ceiling).`,
    });
    riskScore += 5;
  } else {
    riskScore += 25;
    checks.push({
      id: "tranche-cap",
      label: "Single-Tranche Concentration Cap",
      passed: false,
      riskDelta: 25,
      detail: `Tranche is ${(ratio * 100).toFixed(1)}% of vault TVL (>65% concentration, +25 risk).`,
    });
  }

  // 4. Beneficiary Stellar G-address format check
  const validAddr = /^G[A-Z2-7]{55}$/.test(input.beneficiaryAddress.trim());
  if (validAddr) {
    checks.push({
      id: "beneficiary-key",
      label: "Stellar G-Address Integrity",
      passed: true,
      riskDelta: 0,
      detail: "Beneficiary address matches valid StrKey Ed25519 format.",
    });
  } else {
    riskScore += 35;
    checks.push({
      id: "beneficiary-key",
      label: "Stellar G-Address Integrity",
      passed: false,
      riskDelta: 35,
      detail: "Beneficiary address is not a valid 56-char Stellar G-address (+35 risk).",
    });
  }

  riskScore = Math.min(100, riskScore);
  const passed = riskScore <= input.maxRiskScore;

  const proofHashHex = deterministicHexDigest(
    `${input.milestoneTitle}|${uri}|${input.proofSummary.trim()}`
  );
  const policyHashHex = deterministicHexDigest(
    `${proofHashHex}|${riskScore}|${passed}|${input.maxRiskScore}`
  );

  return {
    riskScore,
    passed,
    verdict: passed ? "APPROVED" : "BLOCKED",
    policyHashHex,
    proofHashHex,
    checks,
    evaluatedAt: new Date().toISOString(),
  };
}
