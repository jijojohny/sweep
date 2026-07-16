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

      if (!deployed) {
        setPhase("error");
        setError(
          "MonSweep not deployed — set NEXT_PUBLIC_MON_SWEEP_ADDRESS.",
        );
        return;
      }
      if (!publicClient) {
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

        for (let i = 0; i < tokens.length; i++) {
          const t = tokens[i];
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

        setPhase("sweeping");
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
        await refetchCounter();
        await refetchUser();
        setPhase("success");
        onDone?.();
      } catch (e) {
        setPhase("error");
        setError(e instanceof Error ? e.message : "Sweep failed");
      }
    },
    [
      deployed,
      publicClient,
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
  }, []);

  return {
    runSweep,
    reset,
    phase,
    progress,
    txHash,
    error,
    defaultSink: (defaultSink as Address | undefined) || BURN_SINK,
    totalSwept: totalSwept as bigint | undefined,
    userSwept: userSwept as bigint | undefined,
    refetchProof: async () => {
      await refetchCounter();
      await refetchUser();
    },
  };
}
