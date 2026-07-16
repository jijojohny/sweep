"use client";

import { useCallback, useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import { parseAbiItem, getAddress, type Address } from "viem";
import { monSweepAbi } from "@/lib/abis";
import { MON_SWEEP_ADDRESS } from "@/lib/constants";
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
  const [rows, setRows] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalOnChain, setTotalOnChain] = useState<bigint | undefined>();

  const deployed =
    MON_SWEEP_ADDRESS !== "0x0000000000000000000000000000000000000000";

  const refresh = useCallback(async () => {
    if (!publicClient || !deployed) {
      setRows([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const total = await publicClient.readContract({
        address: MON_SWEEP_ADDRESS,
        abi: monSweepAbi,
        functionName: "totalTokensSwept",
      });
      setTotalOnChain(total as bigint);

      const latest = await publicClient.getBlockNumber();
      const fromBlock = latest > LOG_LOOKBACK ? latest - LOG_LOOKBACK : 0n;
      const logs = await getLogsChunked(publicClient, {
        address: MON_SWEEP_ADDRESS,
        event: batchEvent,
        fromBlock,
        toBlock: latest,
      });

      const tally = new Map<string, bigint>();
      for (const log of logs) {
        if (!("args" in log)) continue;
        const args = log.args as {
          user?: Address;
          succeeded?: bigint;
        };
        if (!args.user || !args.succeeded) continue;
        const key = args.user.toLowerCase();
        tally.set(key, (tally.get(key) || 0n) + args.succeeded);
      }

      const users = [...tally.keys()];
      const enriched: LeaderboardRow[] = [];
      for (const key of users) {
        const user = getAddress(key);
        try {
          const swept = (await publicClient.readContract({
            address: MON_SWEEP_ADDRESS,
            abi: monSweepAbi,
            functionName: "sweptByUser",
            args: [user],
          })) as bigint;
          if (swept > 0n) enriched.push({ user, swept });
        } catch {
          const fallback = tally.get(key) || 0n;
          if (fallback > 0n) enriched.push({ user, swept: fallback });
        }
      }

      enriched.sort((a, b) => (a.swept > b.swept ? -1 : a.swept < b.swept ? 1 : 0));
      setRows(enriched.slice(0, 15));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Leaderboard failed");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [publicClient, deployed]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    rows,
    loading,
    error,
    refresh,
    deployed,
    totalOnChain,
    label: (addr: Address) => shortAddr(addr),
  };
}
