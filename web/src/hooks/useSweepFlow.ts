"use client";

import { useCallback, useState } from "react";
import {
  useAccount,
  useWriteContract,
  usePublicClient,
  useReadContract,
} from "wagmi";
import { erc20Abi, monSweepAbi } from "@/lib/abis";
import { BURN_SINK, MON_SWEEP_ADDRESS } from "@/lib/constants";
import type { Address } from "viem";
import type { DustToken } from "@/hooks/useDustTokens";

export type SweepPhase =
  | "idle"
  | "approving"
  | "sweeping"
  | "success"
  | "error";

export function useSweepFlow(onDone?: () => void) {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [phase, setPhase] = useState<SweepPhase>("idle");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [skippedApproves, setSkippedApproves] = useState(0);
  const [currentSymbol, setCurrentSymbol] = useState<string | null>(null);

  const deployed =
    MON_SWEEP_ADDRESS !== "0x0000000000000000000000000000000000000000";

  const { data: totalSwept, refetch: refetchCounter } = useReadContract({
    address: MON_SWEEP_ADDRESS,
    abi: monSweepAbi,
    functionName: "totalTokensSwept",
    query: { enabled: deployed },
  });

  const { data: userSwept, refetch: refetchUser } = useReadContract({
    address: MON_SWEEP_ADDRESS,
    abi: monSweepAbi,
    functionName: "sweptByUser",
    args: address ? [address] : undefined,
    query: { enabled: deployed && !!address },
  });

  const { data: defaultSink } = useReadContract({
    address: MON_SWEEP_ADDRESS,
    abi: monSweepAbi,
    functionName: "sink",
    query: { enabled: deployed },
  });

  const runSweep = useCallback(
    async (tokens: DustToken[], sinkOverride?: Address) => {
      setError(null);
      setTxHash(undefined);
      setSkippedApproves(0);
      setCurrentSymbol(null);

      if (!deployed) {
        setPhase("error");
        setError(
          "MonSweep not deployed — set NEXT_PUBLIC_MON_SWEEP_ADDRESS.",
        );
        return;
      }
      if (!publicClient || !address) {
        setPhase("error");
        setError("RPC client not ready.");
        return;
      }
      if (!tokens.length) {
        setPhase("error");
        setError("Select at least one token.");
        return;
      }

      try {
        setPhase("approving");
        setProgress({ done: 0, total: tokens.length });
        let skipped = 0;

        for (let i = 0; i < tokens.length; i++) {
          const t = tokens[i];
          setCurrentSymbol(t.symbol);
          const allowance = await publicClient.readContract({
            address: t.address,
            abi: erc20Abi,
            functionName: "allowance",
            args: [address, MON_SWEEP_ADDRESS],
          });

          if (allowance >= t.balance) {
            skipped += 1;
            setProgress({ done: i + 1, total: tokens.length });
            continue;
          }

          const approveHash = await writeContractAsync({
            address: t.address,
            abi: erc20Abi,
            functionName: "approve",
            args: [MON_SWEEP_ADDRESS, t.balance],
          });
          const receipt = await publicClient.waitForTransactionReceipt({
            hash: approveHash,
          });
          if (receipt.status !== "success") {
            throw new Error(`Approve failed for ${t.symbol}`);
          }
          setProgress({ done: i + 1, total: tokens.length });
        }
        setSkippedApproves(skipped);
        setCurrentSymbol(null);

        setPhase("sweeping");
        setCurrentSymbol("sweepTo");
        const tokenAddrs = tokens.map((t) => t.address as Address);
        const to =
          sinkOverride ||
          (defaultSink as Address | undefined) ||
          BURN_SINK;

        const hash = await writeContractAsync({
          address: MON_SWEEP_ADDRESS,
          abi: monSweepAbi,
          functionName: "sweepTo",
          args: [tokenAddrs, to],
        });

        const sweepReceipt = await publicClient.waitForTransactionReceipt({
          hash,
        });
        if (sweepReceipt.status !== "success") {
          throw new Error("sweepTo() reverted on-chain");
        }

        setTxHash(hash);
        setCurrentSymbol(null);
        await refetchCounter();
        await refetchUser();
        setPhase("success");
        onDone?.();
      } catch (e) {
        setPhase("error");
        setCurrentSymbol(null);
        const msg = e instanceof Error ? e.message : "Sweep failed";
        if (/user rejected|denied|cancelled/i.test(msg)) {
          setError("You rejected a wallet prompt. Nothing was swept — try again when ready.");
        } else {
          setError(msg);
        }
      }
    },
    [
      deployed,
      publicClient,
      address,
      writeContractAsync,
      refetchCounter,
      refetchUser,
      onDone,
      defaultSink,
    ],
  );

  const reset = useCallback(() => {
    setPhase("idle");
    setError(null);
    setTxHash(undefined);
    setProgress({ done: 0, total: 0 });
    setSkippedApproves(0);
    setCurrentSymbol(null);
  }, []);

  return {
    runSweep,
    reset,
    phase,
    progress,
    txHash,
    error,
    skippedApproves,
    currentSymbol,
    defaultSink: (defaultSink as Address | undefined) || BURN_SINK,
    totalSwept: totalSwept as bigint | undefined,
    userSwept: userSwept as bigint | undefined,
    refetchProof: async () => {
      await refetchCounter();
      await refetchUser();
    },
  };
}
