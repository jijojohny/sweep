"use client";

import { useCallback, useState } from "react";
import {
  useAccount,
  useWriteContract,
  usePublicClient,
  useReadContract,
  useSignTypedData,
} from "wagmi";
import {
  erc20Abi,
  monSweepAbi,
  monSweepSwapAbi,
  monSweepPermit2Abi,
  permit2Abi,
} from "@/lib/abis";
import { BURN_SINK, isDeployed } from "@/lib/constants";
import { useChainDeployment } from "@/hooks/useChainDeployment";
import type { Address, Hex } from "viem";
import { maxUint160, maxUint48 } from "viem";
import type { DustToken } from "@/hooks/useDustTokens";

export type SweepPhase =
  | "idle"
  | "approving"
  | "signing"
  | "sweeping"
  | "success"
  | "error";

export type SweepMode = "burn" | "swap" | "permit2";

export type SweepOptions = {
  sinkOverride?: Address;
  /** Raw amounts per token address (lowercase). Missing / 0n = full balance. */
  amountsByToken?: Record<string, bigint>;
  mode?: SweepMode;
};

function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : "Sweep failed";
  if (/user rejected|denied|cancelled/i.test(msg)) {
    return "You rejected a wallet prompt. Nothing was swept — try again when ready.";
  }
  return msg;
}

export function useSweepFlow(onDone?: () => void) {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const { signTypedDataAsync } = useSignTypedData();
  const dep = useChainDeployment();

  const [phase, setPhase] = useState<SweepPhase>("idle");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [skippedApproves, setSkippedApproves] = useState(0);
  const [currentSymbol, setCurrentSymbol] = useState<string | null>(null);

  const monSweep = dep.monSweep;
  const monSweepSwap = dep.monSweepSwap;
  const monSweepPermit2 = dep.monSweepPermit2;
  const permit2 = dep.permit2;

  const { data: totalSwept, refetch: refetchCounter } = useReadContract({
    address: monSweep,
    abi: monSweepAbi,
    functionName: "totalTokensSwept",
    query: { enabled: dep.monSweepReady },
  });

  const { data: userSwept, refetch: refetchUser } = useReadContract({
    address: monSweep,
    abi: monSweepAbi,
    functionName: "sweptByUser",
    args: address ? [address] : undefined,
    query: { enabled: dep.monSweepReady && !!address },
  });

  const { data: defaultSink } = useReadContract({
    address: monSweep,
    abi: monSweepAbi,
    functionName: "sink",
    query: { enabled: dep.monSweepReady },
  });

  const { data: contractOwner } = useReadContract({
    address: monSweep,
    abi: monSweepAbi,
    functionName: "owner",
    query: { enabled: dep.monSweepReady },
  });

  const resolveAmount = (t: DustToken, map?: Record<string, bigint>) => {
    const raw = map?.[t.address.toLowerCase()];
    if (raw === undefined || raw === 0n) return t.balance;
    return raw > t.balance ? t.balance : raw;
  };

  const approveSpender = useCallback(
    async (
      tokens: DustToken[],
      spender: Address,
      amountsByToken?: Record<string, bigint>,
    ) => {
      if (!publicClient || !address) throw new Error("RPC client not ready.");
      setPhase("approving");
      setProgress({ done: 0, total: tokens.length });
      let skipped = 0;

      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i];
        const need = resolveAmount(t, amountsByToken);
        setCurrentSymbol(t.symbol);
        const allowance = await publicClient.readContract({
          address: t.address,
          abi: erc20Abi,
          functionName: "allowance",
          args: [address, spender],
        });

        if (allowance >= need) {
          skipped += 1;
          setProgress({ done: i + 1, total: tokens.length });
          continue;
        }

        const approveHash = await writeContractAsync({
          address: t.address,
          abi: erc20Abi,
          functionName: "approve",
          args: [spender, need],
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
    },
    [publicClient, address, writeContractAsync],
  );

  const runClassic = useCallback(
    async (tokens: DustToken[], opts: SweepOptions) => {
      if (!dep.monSweepReady) {
        throw new Error("MonSweep not deployed on this chain.");
      }
      await approveSpender(tokens, monSweep, opts.amountsByToken);

      setPhase("sweeping");
      setCurrentSymbol("sweepAmounts");
      const tokenAddrs = tokens.map((t) => t.address as Address);
      const amounts = tokens.map((t) => {
        const a = opts.amountsByToken?.[t.address.toLowerCase()];
        // 0 = full balance on-chain
        if (a === undefined) return 0n;
        return a;
      });
      const to =
        opts.sinkOverride ||
        (defaultSink as Address | undefined) ||
        BURN_SINK;

      const usePartial = amounts.some((a) => a > 0n);
      const hash = usePartial
        ? await writeContractAsync({
            address: monSweep,
            abi: monSweepAbi,
            functionName: "sweepAmounts",
            args: [tokenAddrs, amounts, to],
          })
        : await writeContractAsync({
            address: monSweep,
            abi: monSweepAbi,
            functionName: "sweepTo",
            args: [tokenAddrs, to],
          });

      if (!publicClient) throw new Error("RPC client not ready.");
      const sweepReceipt = await publicClient.waitForTransactionReceipt({
        hash,
      });
      if (sweepReceipt.status !== "success") {
        throw new Error("Sweep reverted on-chain");
      }
      return hash;
    },
    [
      dep.monSweepReady,
      approveSpender,
      monSweep,
      defaultSink,
      writeContractAsync,
      publicClient,
    ],
  );

  const runSwap = useCallback(
    async (tokens: DustToken[], opts: SweepOptions) => {
      if (!dep.swapReady || !isDeployed(monSweepSwap)) {
        throw new Error(
          "Swap contract not configured — set NEXT_PUBLIC_MON_SWEEP_SWAP_ADDRESS.",
        );
      }
      if (!address) throw new Error("Wallet not connected.");
      await approveSpender(tokens, monSweepSwap, opts.amountsByToken);

      setPhase("sweeping");
      setCurrentSymbol("sweepSwap");
      const tokenAddrs = tokens.map((t) => t.address as Address);
      const amounts = tokens.map((t) => {
        const a = opts.amountsByToken?.[t.address.toLowerCase()];
        if (a === undefined) return 0n;
        return a;
      });

      const hash = await writeContractAsync({
        address: monSweepSwap,
        abi: monSweepSwapAbi,
        functionName: "sweepSwap",
        args: [tokenAddrs, amounts, address, 0n],
      });

      if (!publicClient) throw new Error("RPC client not ready.");
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") {
        throw new Error("sweepSwap() reverted on-chain");
      }
      return hash;
    },
    [
      dep.swapReady,
      monSweepSwap,
      address,
      approveSpender,
      writeContractAsync,
      publicClient,
    ],
  );

  const runPermit2 = useCallback(
    async (tokens: DustToken[], opts: SweepOptions) => {
      if (!dep.permit2Ready || !isDeployed(monSweepPermit2)) {
        throw new Error(
          "Permit2 sweeper not configured — set NEXT_PUBLIC_MON_SWEEP_PERMIT2_ADDRESS.",
        );
      }
      if (!publicClient || !address) throw new Error("RPC client not ready.");

      // One-time ERC-20 approve → Permit2 (reusable across sweeps)
      await approveSpender(tokens, permit2, opts.amountsByToken);

      setPhase("signing");
      setCurrentSymbol("Permit2");

      const details = [];
      const amounts: bigint[] = [];
      const tokenAddrs: Address[] = [];
      const expiration = Number(maxUint48);
      const sigDeadline = BigInt(Math.floor(Date.now() / 1000) + 3600);

      for (const t of tokens) {
        const need = resolveAmount(t, opts.amountsByToken);
        tokenAddrs.push(t.address);
        amounts.push(need);

        let nonce = 0;
        try {
          const allowance = await publicClient.readContract({
            address: permit2,
            abi: permit2Abi,
            functionName: "allowance",
            args: [address, t.address, monSweepPermit2],
          });
          nonce = Number(allowance[2]);
        } catch {
          nonce = 0;
        }

        details.push({
          token: t.address,
          amount: need > maxUint160 ? maxUint160 : need,
          expiration,
          nonce,
        });
      }

      const permitBatch = {
        details,
        spender: monSweepPermit2,
        sigDeadline,
      };

      const signature = (await signTypedDataAsync({
        domain: {
          name: "Permit2",
          chainId: dep.chainId,
          verifyingContract: permit2,
        },
        types: {
          PermitDetails: [
            { name: "token", type: "address" },
            { name: "amount", type: "uint160" },
            { name: "expiration", type: "uint48" },
            { name: "nonce", type: "uint48" },
          ],
          PermitBatch: [
            { name: "details", type: "PermitDetails[]" },
            { name: "spender", type: "address" },
            { name: "sigDeadline", type: "uint256" },
          ],
        },
        primaryType: "PermitBatch",
        message: permitBatch,
      })) as Hex;

      setPhase("sweeping");
      setCurrentSymbol("sweepWithPermit2");
      const to =
        opts.sinkOverride ||
        (defaultSink as Address | undefined) ||
        BURN_SINK;

      const hash = await writeContractAsync({
        address: monSweepPermit2,
        abi: monSweepPermit2Abi,
        functionName: "sweepWithPermit2",
        args: [permitBatch, signature, tokenAddrs, amounts, to],
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") {
        throw new Error("sweepWithPermit2() reverted on-chain");
      }
      return hash;
    },
    [
      dep.permit2Ready,
      dep.chainId,
      monSweepPermit2,
      permit2,
      publicClient,
      address,
      approveSpender,
      signTypedDataAsync,
      writeContractAsync,
      defaultSink,
    ],
  );

  const runSweep = useCallback(
    async (tokens: DustToken[], opts: SweepOptions = {}) => {
      setError(null);
      setTxHash(undefined);
      setSkippedApproves(0);
      setCurrentSymbol(null);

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

      const mode: SweepMode =
        opts.mode ||
        (dep.swapReady ? "burn" : "burn");

      try {
        let hash: `0x${string}`;
        if (mode === "swap") {
          hash = await runSwap(tokens, opts);
        } else if (mode === "permit2") {
          hash = await runPermit2(tokens, opts);
        } else {
          hash = await runClassic(tokens, opts);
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
        setError(friendlyError(e));
      }
    },
    [
      publicClient,
      address,
      dep.swapReady,
      runSwap,
      runPermit2,
      runClassic,
      refetchCounter,
      refetchUser,
      onDone,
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
    isOwner:
      !!address &&
      !!contractOwner &&
      address.toLowerCase() === (contractOwner as string).toLowerCase(),
    owner: contractOwner as Address | undefined,
    monSweepAddress: monSweep,
    swapReady: dep.swapReady,
    permit2Ready: dep.permit2Ready,
    monSweepReady: dep.monSweepReady,
    refetchProof: async () => {
      await refetchCounter();
      await refetchUser();
    },
  };
}
