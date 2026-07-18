"use client";

import { useCallback, useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import { parseAbiItem, getAddress, type Address } from "viem";
import { monSweepAbi } from "@/lib/abis";
import { useChainDeployment } from "@/hooks/useChainDeployment";
import { getLogsChunked } from "@/lib/rpcLogs";
import { shortAddr } from "@/lib/utils";

export type LeaderboardRow = {
  user: Address;
  swept: bigint;
};

const batchEvent = parseAbiItem(
  "event BatchSwept(address indexed user, uint256 attempted, uint256 succeeded)",
);

const LOG_LOOKBACK = 12_000n;

export function useLeaderboard() {
  const publicClient = usePublicClient();
  const dep = useChainDeployment();
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalOnChain, setTotalOnChain] = useState<bigint | undefined>();

  const refresh = useCallback(async () => {
    if (!publicClient || !dep.monSweepReady) {
      setRows([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const total = await publicClient.readContract({
        address: dep.monSweep,
        abi: monSweepAbi,
        functionName: "totalTokensSwept",
      });
      setTotalOnChain(total as bigint);

      const latest = await publicClient.getBlockNumber();
      const fromBlock = latest > LOG_LOOKBACK ? latest - LOG_LOOKBACK : 0n;
      const logs = await getLogsChunked(publicClient, {
        address: dep.monSweep,
        event: batchEvent,
        fromBlock,
        toBlock: latest,
      });

      const users = new Set<string>();
      for (const log of logs) {
        if (!("args" in log)) continue;
        const user = (log.args as { user?: Address }).user;
        if (user) users.add(getAddress(user));
      }

      const enriched: LeaderboardRow[] = [];
      for (const user of users) {
        const swept = (await publicClient.readContract({
          address: dep.monSweep,
          abi: monSweepAbi,
          functionName: "sweptByUser",
          args: [user as Address],
        })) as bigint;
        if (swept > 0n) enriched.push({ user: user as Address, swept });
      }

      enriched.sort((a, b) => (a.swept === b.swept ? 0 : a.swept > b.swept ? -1 : 1));
      setRows(enriched.slice(0, 15));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Leaderboard fetch failed");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [publicClient, dep.monSweepReady, dep.monSweep]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    rows,
    loading,
    error,
    refresh,
    deployed: dep.monSweepReady,
    totalOnChain,
    label: (addr: Address) => shortAddr(addr),
  };
}
