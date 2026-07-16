"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { parseAbiItem, type Address, type Hex } from "viem";
import { MON_SWEEP_ADDRESS } from "@/lib/constants";
import { getLogsChunked } from "@/lib/rpcLogs";

export type ActivityItem = {
  kind: "batch";
  txHash: Hex;
  blockNumber: bigint;
  attempted: bigint;
  succeeded: bigint;
  timestamp?: number;
};

const batchEvent = parseAbiItem(
  "event BatchSwept(address indexed user, uint256 attempted, uint256 succeeded)",
);

const LOG_LOOKBACK = 8_000n;

export function useSweepActivity() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deployed =
    MON_SWEEP_ADDRESS !== "0x0000000000000000000000000000000000000000";

  const refresh = useCallback(async () => {
    if (!address || !publicClient || !deployed) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const latest = await publicClient.getBlockNumber();
      const fromBlock = latest > LOG_LOOKBACK ? latest - LOG_LOOKBACK : 0n;

      const logs = await getLogsChunked(publicClient, {
        address: MON_SWEEP_ADDRESS,
        event: batchEvent,
        args: { user: address as Address },
        fromBlock,
        toBlock: latest,
      });

      const mapped: ActivityItem[] = logs
        .reverse()
        .slice(0, 40)
        .map((log) => {
          const args =
            "args" in log
              ? (log.args as { attempted?: bigint; succeeded?: bigint })
              : {};
          return {
            kind: "batch" as const,
            txHash: log.transactionHash!,
            blockNumber: log.blockNumber ?? 0n,
            attempted: args.attempted ?? 0n,
            succeeded: args.succeeded ?? 0n,
          };
        });

      setItems(mapped);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Activity fetch failed");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [address, publicClient, deployed]);

  useEffect(() => {
    if (isConnected) void refresh();
    else setItems([]);
  }, [isConnected, refresh]);

  return { items, loading, error, refresh, deployed };
}
