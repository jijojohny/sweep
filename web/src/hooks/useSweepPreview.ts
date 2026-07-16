"use client";

import { useCallback, useEffect, useState } from "react";
import {
  useAccount,
  usePublicClient,
  useEstimateGas,
} from "wagmi";
import { encodeFunctionData, formatEther, type Address } from "viem";
import { erc20Abi, monSweepAbi } from "@/lib/abis";
import { MON_SWEEP_ADDRESS } from "@/lib/constants";
import type { DustToken } from "@/hooks/useDustTokens";

export type TokenPreview = {
  address: Address;
  symbol: string;
  ready: boolean;
  reason?: string;
};

export function useSweepPreview(
  tokens: DustToken[],
  sink: Address,
  enabled: boolean,
) {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const [previews, setPreviews] = useState<TokenPreview[]>([]);
  const [checking, setChecking] = useState(false);

  const deployed =
    MON_SWEEP_ADDRESS !== "0x0000000000000000000000000000000000000000";

  const refresh = useCallback(async () => {
    if (!enabled || !address || !publicClient || !tokens.length || !deployed) {
      setPreviews([]);
      return;
    }
    setChecking(true);
    try {
      const results: TokenPreview[] = [];
      for (const t of tokens) {
        try {
          const [balance, allowance] = await Promise.all([
            publicClient.readContract({
              address: t.address,
              abi: erc20Abi,
              functionName: "balanceOf",
              args: [address],
            }),
            publicClient.readContract({
              address: t.address,
              abi: erc20Abi,
              functionName: "allowance",
              args: [address, MON_SWEEP_ADDRESS],
            }),
          ]);
          if (balance === 0n) {
            results.push({
              address: t.address,
              symbol: t.symbol,
              ready: false,
              reason: "zero balance",
            });
          } else if (allowance < balance) {
            results.push({
              address: t.address,
              symbol: t.symbol,
              ready: false,
              reason: "needs approve",
            });
          } else {
            results.push({
              address: t.address,
              symbol: t.symbol,
              ready: true,
            });
          }
        } catch {
          results.push({
            address: t.address,
            symbol: t.symbol,
            ready: false,
            reason: "unreadable",
          });
        }
      }
      setPreviews(results);
    } finally {
      setChecking(false);
    }
  }, [enabled, address, publicClient, tokens, deployed]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const tokenAddrs = tokens.map((t) => t.address as Address);
  const data =
    enabled && tokenAddrs.length > 0 && deployed
      ? encodeFunctionData({
          abi: monSweepAbi,
          functionName: "sweepTo",
          args: [tokenAddrs, sink],
        })
      : undefined;

  const { data: gasUnits, isFetching: estimating } = useEstimateGas({
    to: MON_SWEEP_ADDRESS,
    data,
    account: address,
    query: {
      enabled:
        !!data &&
        !!address &&
        deployed &&
        enabled &&
        previews.some((p) => p.ready),
    },
  });

  const [gasPrice, setGasPrice] = useState<bigint | undefined>();
  useEffect(() => {
    if (!publicClient) return;
    void publicClient.getGasPrice().then(setGasPrice).catch(() => undefined);
  }, [publicClient, gasUnits]);

  const gasCostMon =
    gasUnits !== undefined && gasPrice !== undefined
      ? formatEther(gasUnits * gasPrice)
      : undefined;

  return {
    previews,
    checking,
    refresh,
    gasUnits,
    gasCostMon,
    estimating,
    needsApprove: previews.filter((p) => p.reason === "needs approve").length,
    readyCount: previews.filter((p) => p.ready).length,
  };
}
