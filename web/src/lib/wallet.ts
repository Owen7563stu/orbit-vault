export interface WalletState {
  connected: boolean;
  mode: "freighter" | "demo" | null;
  publicKey: string | null;
  network: string;
}

// Well-known valid Stellar Testnet G-address format for instant Demo Mode
export const DEMO_DEPOSITOR_KEY =
  "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
export const DEMO_BENEFICIARY_KEY =
  "GBVFTZL5HIPT4PFQVTZVIWR77V7LWYCXU4CLYWWHHOEXB64XPG5LDMTU";

interface FreighterWindow extends Window {
  freighterApi?: {
    isConnected?: () => Promise<boolean>;
    getPublicKey?: () => Promise<string>;
    requestAccess?: () => Promise<string>;
    getNetwork?: () => Promise<string>;
  };
}

export async function connectFreighterWallet(): Promise<WalletState> {
  if (typeof window === "undefined") {
    throw new Error("Wallet connection is only available in the browser.");
  }

  const w = window as FreighterWindow;
  if (!w.freighterApi) {
    throw new Error(
      "Freighter / Varial wallet extension not detected. Use Demo Mode or install Freighter."
    );
  }

  let publicKey = "";
  if (w.freighterApi.requestAccess) {
    publicKey = await w.freighterApi.requestAccess();
  } else if (w.freighterApi.getPublicKey) {
    publicKey = await w.freighterApi.getPublicKey();
  }

  if (!publicKey) {
    throw new Error("Wallet did not return a public key.");
  }

  const network = w.freighterApi.getNetwork
    ? await w.freighterApi.getNetwork()
    : "TESTNET";

  return {
    connected: true,
    mode: "freighter",
    publicKey,
    network,
  };
}

export function connectDemoWallet(): WalletState {
  return {
    connected: true,
    mode: "demo",
    publicKey: DEMO_DEPOSITOR_KEY,
    network: "TESTNET",
  };
}
