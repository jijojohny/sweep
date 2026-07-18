import type { Address } from "viem";
import { PERMIT2_ADDRESS, type SupportedChainId } from "@/lib/chains";

const ZERO =
  "0x0000000000000000000000000000000000000000" as Address;

function envAddr(key: string): Address | undefined {
  const v = process.env[key];
  if (!v || !/^0x[a-fA-F0-9]{40}$/.test(v)) return undefined;
  return v as Address;
}

/**
 * Per-chain deployment map.
 * Prefer NEXT_PUBLIC_MON_SWEEP_ADDRESS_<chainId>, then global NEXT_PUBLIC_MON_SWEEP_ADDRESS for Monad.
 */
const DEFAULTS: Partial<
  Record<
    SupportedChainId,
    {
      monSweep: Address;
      monSweepSwap?: Address;
      monSweepPermit2?: Address;
      dexRouter?: Address;
      permit2: Address;
    }
  >
> = {
  10143: {
    monSweep: (envAddr("NEXT_PUBLIC_MON_SWEEP_ADDRESS_10143") ||
      envAddr("NEXT_PUBLIC_MON_SWEEP_ADDRESS") ||
      ZERO) as Address,
    monSweepSwap: envAddr("NEXT_PUBLIC_MON_SWEEP_SWAP_ADDRESS_10143") ||
      envAddr("NEXT_PUBLIC_MON_SWEEP_SWAP_ADDRESS"),
    monSweepPermit2:
      envAddr("NEXT_PUBLIC_MON_SWEEP_PERMIT2_ADDRESS_10143") ||
      envAddr("NEXT_PUBLIC_MON_SWEEP_PERMIT2_ADDRESS"),
    dexRouter: envAddr("NEXT_PUBLIC_DEX_ROUTER_10143") ||
      envAddr("NEXT_PUBLIC_DEX_ROUTER"),
    permit2: envAddr("NEXT_PUBLIC_PERMIT2_ADDRESS") || PERMIT2_ADDRESS,
  },
  11155111: {
    monSweep: envAddr("NEXT_PUBLIC_MON_SWEEP_ADDRESS_11155111") || ZERO,
    monSweepSwap: envAddr("NEXT_PUBLIC_MON_SWEEP_SWAP_ADDRESS_11155111"),
    monSweepPermit2: envAddr(
      "NEXT_PUBLIC_MON_SWEEP_PERMIT2_ADDRESS_11155111",
    ),
    dexRouter: envAddr("NEXT_PUBLIC_DEX_ROUTER_11155111"),
    permit2: envAddr("NEXT_PUBLIC_PERMIT2_ADDRESS") || PERMIT2_ADDRESS,
  },
};

export type ChainDeployment = {
  monSweep: Address;
  monSweepSwap: Address;
  monSweepPermit2: Address;
  dexRouter: Address;
  permit2: Address;
};

export function getDeployment(chainId: number): ChainDeployment {
  const d = DEFAULTS[chainId as SupportedChainId];
  return {
    monSweep: d?.monSweep || ZERO,
    monSweepSwap: d?.monSweepSwap || ZERO,
    monSweepPermit2: d?.monSweepPermit2 || ZERO,
    dexRouter: d?.dexRouter || ZERO,
    permit2: d?.permit2 || PERMIT2_ADDRESS,
  };
}

export function isDeployed(addr: Address): boolean {
  return addr !== ZERO;
}

/** @deprecated prefer getDeployment(chainId).monSweep */
export const MON_SWEEP_ADDRESS = getDeployment(10143).monSweep;

export const BURN_SINK =
  "0x000000000000000000000000000000000000dEaD" as const;

/** Legacy explorers (Monad). Prefer explorerTxUrl/explorerAddrUrl from chains. */
export const EXPLORER_TX = "https://testnet.monadvision.com/tx/";
export const EXPLORER_ADDR = "https://testnet.monadvision.com/address/";

export const DUST_RAW_THRESHOLD = 10n ** 18n;
