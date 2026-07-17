"use client";

import { useAccount, useBalance } from "wagmi";
import { formatEther } from "viem";

/** Native MON balance + simple low-gas heuristic for multi-tx sweeps. */
export function useMonBalance(expectedTxs = 2) {
  const { address, isConnected } = useAccount();
  const { data, isLoading, refetch } = useBalance({
    address,
    query: { enabled: isConnected && !!address },
  });

  const raw = data?.value ?? 0n;
  const formatted =
    data !== undefined
      ? Number(formatEther(raw)).toLocaleString(undefined, {
          maximumFractionDigits: 4,
        })
      : undefined;

  // ~0.02 MON per tx buffer on testnet (generous)
  const minNeeded = BigInt(expectedTxs) * 20_000_000_000_000_000n; // 0.02e18
  const lowGas = isConnected && data !== undefined && raw < minNeeded;

  return {
    raw,
    formatted,
    symbol: data?.symbol || "MON",
    isLoading,
    lowGas,
    refetch,
  };
}
