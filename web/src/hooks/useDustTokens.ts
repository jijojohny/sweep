"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  useAccount,
  useReadContracts,
  usePublicClient,
} from "wagmi";
import { erc20Abi } from "@/lib/abis";
import { isLikelyDust } from "@/lib/utils";
import type { Address } from "viem";

export type DustToken = {
  address: Address;
  name: string;
  symbol: string;
  decimals: number;
  balance: bigint;
  dust: boolean;
};

type Discovered = {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
};

export function useDustTokens(thresholdWhole = 1) {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const [discovered, setDiscovered] = useState<Discovered[]>([]);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState<Discovered[]>([]);
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  const scan = useCallback(async () => {
    if (!address) return;
    setScanning(true);
    setScanError(null);
    try {
      const res = await fetch(`/api/tokens?address=${address}`);
      const data = (await res.json()) as {
        tokens?: Discovered[];
        error?: string;
        warning?: string;
        source?: string;
      };
      if (data.warning) {
        setScanError(data.warning);
      } else if (data.error && (!data.tokens || data.tokens.length === 0)) {
        setScanError(data.error);
      } else {
        setScanError(null);
      }
      setDiscovered(data.tokens || []);
    } catch (e) {
      setScanError(e instanceof Error ? e.message : "Scan failed");
      setDiscovered([]);
    } finally {
      setScanning(false);
    }
  }, [address]);

  useEffect(() => {
    if (isConnected && address) {
      void scan();
    } else {
      setDiscovered([]);
      setManual([]);
    }
  }, [isConnected, address, scan, nonce]);

  const addManualToken = useCallback(
    async (tokenAddress: Address) => {
      if (!publicClient) return;
      try {
        const [name, symbol, decimals] = await Promise.all([
          publicClient.readContract({
            address: tokenAddress,
            abi: erc20Abi,
            functionName: "name",
          }),
          publicClient.readContract({
            address: tokenAddress,
            abi: erc20Abi,
            functionName: "symbol",
          }),
          publicClient.readContract({
            address: tokenAddress,
            abi: erc20Abi,
            functionName: "decimals",
          }),
        ]);
        setManual((prev) => {
          if (prev.some((t) => t.address.toLowerCase() === tokenAddress.toLowerCase())) {
            return prev;
          }
          return [
            ...prev,
            {
              address: tokenAddress,
              name: String(name),
              symbol: String(symbol),
              decimals: Number(decimals),
            },
          ];
        });
      } catch {
        setScanError("Could not read that token — check the address.");
      }
    },
    [publicClient],
  );

  const merged = useMemo(() => {
    const map = new Map<string, Discovered>();
    for (const t of [...discovered, ...manual]) {
      map.set(t.address.toLowerCase(), t);
    }
    return [...map.values()];
  }, [discovered, manual]);

  const contracts = useMemo(
    () =>
      address
        ? merged.map((t) => ({
            address: t.address as Address,
            abi: erc20Abi,
            functionName: "balanceOf" as const,
            args: [address] as const,
          }))
        : [],
    [merged, address],
  );

  const { data: balances, isFetching, refetch } = useReadContracts({
    contracts,
    query: { enabled: contracts.length > 0 },
  });

  const tokens: DustToken[] = useMemo(() => {
    return merged
      .map((t, i) => {
        const bal =
          balances?.[i]?.status === "success"
            ? (balances[i].result as bigint)
            : 0n;
        return {
          address: t.address as Address,
          name: t.name,
          symbol: t.symbol,
          decimals: t.decimals,
          balance: bal,
          dust: isLikelyDust(bal, t.decimals, thresholdWhole),
        };
      })
      .filter((t) => t.balance > 0n)
      .sort((a, b) => Number(b.dust) - Number(a.dust));
  }, [merged, balances, thresholdWhole]);

  return {
    tokens,
    scanning: scanning || isFetching,
    scanError,
    refresh: () => {
      refresh();
      void refetch();
    },
    scan,
    addManualToken,
  };
}
