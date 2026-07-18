"use client";

import { useCallback, useEffect, useState } from "react";
import { useAccount, usePublicClient } from "wagmi";
import { encodeFunctionData, formatEther, type Address } from "viem";
import { erc20Abi, monSweepAbi, monSweepSwapAbi } from "@/lib/abis";
import { useChainDeployment } from "@/hooks/useChainDeployment";
import type { DustToken } from "@/hooks/useDustTokens";
import type { SweepMode } from "@/hooks/useSweepFlow";

export type TokenPreview = {
  address: Address;
  symbol: string;
  ready: boolean;
  reason?: string;
};

const APPROVE_GAS_FALLBACK = 55_000n;
const SWEEP_GAS_FALLBACK = 120_000n;

export function useSweepPreview(
  tokens: DustToken[],
  sink: Address,
  enabled: boolean,
  mode: SweepMode = "burn",
  amountsByToken?: Record<string, bigint>,
) {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const dep = useChainDeployment();
  const [previews, setPreviews] = useState<TokenPreview[]>([]);
  const [checking, setChecking] = useState(false);
  const [approveGasEstimate, setApproveGasEstimate] = useState<bigint>(0n);

  const spender =
    mode === "swap"
      ? dep.monSweepSwap
      : mode === "permit2"
        ? dep.permit2
        : dep.monSweep;

  const deployed =
    mode === "swap"
      ? dep.swapReady
      : mode === "permit2"
        ? dep.permit2Ready
        : dep.monSweepReady;

  const resolveNeed = useCallback(
    (t: DustToken) => {
      const a = amountsByToken?.[t.address.toLowerCase()];
      if (a === undefined || a === 0n) return t.balance;
      return a > t.balance ? t.balance : a;
    },
    [amountsByToken],
  );

  const refresh = useCallback(async () => {
    if (!enabled || !address || !publicClient || !tokens.length || !deployed) {
      setPreviews([]);
      setApproveGasEstimate(0n);
      return;
    }
    setChecking(true);
    try {
      const results: TokenPreview[] = [];
      let needs = 0;
      for (const t of tokens) {
        const need = resolveNeed(t);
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
              args: [address, spender],
            }),
          ]);
          if (balance === 0n) {
            results.push({
              address: t.address,
              symbol: t.symbol,
              ready: false,
              reason: "zero balance",
            });
          } else if (allowance < need) {
            needs += 1;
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
      setApproveGasEstimate(BigInt(needs) * APPROVE_GAS_FALLBACK);
    } finally {
      setChecking(false);
    }
  }, [enabled, address, publicClient, tokens, deployed, spender, resolveNeed]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const tokenAddrs = tokens.map((t) => t.address as Address);
  const amounts = tokens.map((t) => {
    const a = amountsByToken?.[t.address.toLowerCase()];
    return a === undefined ? 0n : a;
  });

  let data: `0x${string}` | undefined;
  let to: Address | undefined;
  if (enabled && tokenAddrs.length > 0 && deployed && address) {
    if (mode === "swap") {
      to = dep.monSweepSwap;
      data = encodeFunctionData({
        abi: monSweepSwapAbi,
        functionName: "sweepSwap",
        args: [tokenAddrs, amounts, address, 0n],
      });
    } else {
      to = dep.monSweep;
      const usePartial = amounts.some((a) => a > 0n);
      data = usePartial
        ? encodeFunctionData({
            abi: monSweepAbi,
            functionName: "sweepAmounts",
            args: [tokenAddrs, amounts, sink],
          })
        : encodeFunctionData({
            abi: monSweepAbi,
            functionName: "sweepTo",
            args: [tokenAddrs, sink],
          });
    }
  }

  const [sweepGasUnits, setSweepGasUnits] = useState<bigint | undefined>();
  const [estimating, setEstimating] = useState(false);

  useEffect(() => {
    if (!data || !to || !address || !publicClient || !enabled) {
      setSweepGasUnits(undefined);
      return;
    }
    let cancelled = false;
    setEstimating(true);
    void publicClient
      .estimateGas({
        to,
        data,
        account: address,
      })
      .then((g) => {
        if (!cancelled) setSweepGasUnits(g);
      })
      .catch(() => {
        if (!cancelled) {
          setSweepGasUnits(
            SWEEP_GAS_FALLBACK * BigInt(Math.max(tokens.length, 1)),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setEstimating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [data, to, address, publicClient, enabled, tokens.length]);

  const [gasPrice, setGasPrice] = useState<bigint | undefined>();
  useEffect(() => {
    if (!publicClient) return;
    void publicClient.getGasPrice().then(setGasPrice).catch(() => undefined);
  }, [publicClient, sweepGasUnits]);

  const totalGasUnits =
    (sweepGasUnits ?? 0n) +
    approveGasEstimate +
    (mode === "permit2" ? 80_000n : 0n);

  const gasCostMon =
    totalGasUnits > 0n && gasPrice !== undefined
      ? formatEther(totalGasUnits * gasPrice)
      : undefined;

  const needsApprove = previews.filter((p) => p.reason === "needs approve")
    .length;

  return {
    previews,
    checking,
    refresh,
    gasUnits: totalGasUnits > 0n ? totalGasUnits : undefined,
    gasCostMon,
    estimating: estimating || checking,
    needsApprove,
    readyCount: previews.filter((p) => p.ready).length,
    gasLoading: checking || estimating,
  };
}
