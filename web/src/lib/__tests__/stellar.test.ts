import { describe, it, expect } from "vitest";
import { isValidStellarPublicKey, isValidSorobanContractId } from "../stellar";
import { DEMO_DEPOSITOR_KEY, DEMO_BENEFICIARY_KEY } from "../wallet";

describe("Stellar StrKey validators", () => {
  it("accepts valid Stellar G-addresses", () => {
    expect(isValidStellarPublicKey(DEMO_DEPOSITOR_KEY)).toBe(true);
    expect(isValidStellarPublicKey(DEMO_BENEFICIARY_KEY)).toBe(true);
  });

  it("rejects malformed Stellar G-addresses", () => {
    expect(isValidStellarPublicKey("G123")).toBe(false);
    expect(isValidStellarPublicKey("C" + "A".repeat(55))).toBe(false);
  });

  it("validates Soroban C-contract IDs", () => {
    expect(isValidSorobanContractId("C" + "A".repeat(55))).toBe(true);
    expect(isValidSorobanContractId(DEMO_DEPOSITOR_KEY)).toBe(false);
  });
});
