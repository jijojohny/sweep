"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { parseAbiItem, type Address, type Hex } from "viem";
import { useChainDeployment } from "@/hooks/useChainDeployment";
import { getLogsChunked } from "@/lib/rpcLogs";
import { shortAddr, formatTokenAmount } from "@/lib/utils";
import { erc20Abi } from "@/lib/abis";

export type ActivityItem = {
  kind: "batch";
  txHash: Hex;
  blockNumber: bigint;
  attempted: bigint;
  succeeded: bigint;
  tokens: {
    token: Address;
    amount: bigint;
    decimals: number;
    symbol?: string;
  }[];
};

const batchEvent = parseAbiItem(
  "event BatchSwept(address indexed user, uint256 attempted, uint256 succeeded)",
);

const tokenEvent = parseAbiItem(
  "event TokenSwept(address indexed user, address indexed token, uint256 amount, address indexed sink)",
);

const LOG_LOOKBACK = 12_000n;

export function useSweepActivity() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const dep = useChainDeployment();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!address || !publicClient || !dep.monSweepReady) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const latest = await publicClient.getBlockNumber();
      const fromBlock = latest > LOG_LOOKBACK ? latest - LOG_LOOKBACK : 0n;

      const [batchLogs, tokenLogs] = await Promise.all([
        getLogsChunked(publicClient, {
          address: dep.monSweep,
          event: batchEvent,
          args: { user: address as Address },
          fromBlock,
          toBlock: latest,
        }),
        getLogsChunked(publicClient, {
          address: dep.monSweep,
          event: tokenEvent,
          args: { user: address as Address },
          fromBlock,
          toBlock: latest,
        }),
      ]);

      const tokensByTx = new Map<
        string,
        { token: Address; amount: bigint }[]
      >();
      for (const log of tokenLogs) {
        if (!log.transactionHash || !("args" in log)) continue;
        const args = log.args as {
          token?: Address;
          amount?: bigint;
        };
        if (!args.token || args.amount === undefined) continue;
        const key = log.transactionHash.toLowerCase();
        const list = tokensByTx.get(key) || [];
        list.push({ token: args.token, amount: args.amount });
        tokensByTx.set(key, list);
      }

      const uniqueTokens = new Set<string>();
      for (const list of tokensByTx.values()) {
        for (const t of list) uniqueTokens.add(t.token.toLowerCase());
      }

      const meta = new Map<string, { decimals: number; symbol: string }>();
      await Promise.all(
        [...uniqueTokens].map(async (addr) => {
          try {
            const [decimals, symbol] = await Promise.all([
              publicClient.readContract({
                address: addr as Address,
                abi: erc20Abi,
                functionName: "decimals",
              }),
              publicClient.readContract({
                address: addr as Address,
                abi: erc20Abi,
                functionName: "symbol",
              }),
            ]);
            meta.set(addr, {
              decimals: Number(decimals),
              symbol: String(symbol),
            });
          } catch {
            meta.set(addr, { decimals: 18, symbol: shortAddr(addr) });
          }
        }),
      );

      const mapped: ActivityItem[] = batchLogs
        .reverse()
        .slice(0, 40)
        .map((log) => {
          const args =
            "args" in log
              ? (log.args as { attempted?: bigint; succeeded?: bigint })
              : {};
          const tx = log.transactionHash!;
          const rawTokens = tokensByTx.get(tx.toLowerCase()) || [];
          return {
            kind: "batch" as const,
            txHash: tx,
            blockNumber: log.blockNumber ?? 0n,
            attempted: args.attempted ?? 0n,
            succeeded: args.succeeded ?? 0n,
            tokens: rawTokens.map((t) => {
              const m = meta.get(t.token.toLowerCase());
              return {
                token: t.token,
                amount: t.amount,
                decimals: m?.decimals ?? 18,
                symbol: m?.symbol,
              };
            }),
          };
        });

      setItems(mapped);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Activity fetch failed");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [address, publicClient, dep.monSweepReady, dep.monSweep]);

  useEffect(() => {
    if (isConnected) void refresh();
    else setItems([]);
  }, [isConnected, refresh]);

  return {
    items,
    loading,
    error,
    refresh,
    deployed: dep.monSweepReady,
    formatAmount: (amount: bigint, decimals: number) =>
      formatTokenAmount(amount, decimals),
    labelToken: (addr: Address) => shortAddr(addr),
  };
}
