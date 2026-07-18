"use client";

import { useCallback, useState } from "react";
import {
  useAccount,
  useWriteContract,
  usePublicClient,
  useReadContract,
} from "wagmi";
import { erc20Abi, monSweepAbi } from "@/lib/abis";
import { useChainDeployment } from "@/hooks/useChainDeployment";
import type { Address } from "viem";
import { parseUnits, formatUnits } from "viem";

export function useRescue() {
  const { address } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const dep = useChainDeployment();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { data: owner } = useReadContract({
    address: dep.monSweep,
    abi: monSweepAbi,
    functionName: "owner",
    query: { enabled: dep.monSweepReady },
  });

  const isOwner =
    !!address &&
    !!owner &&
    address.toLowerCase() === (owner as string).toLowerCase();

  const rescue = useCallback(
    async (token: Address, to: Address, amountHuman: string, decimals = 18) => {
      setBusy(true);
      setError(null);
      setTxHash(undefined);
      try {
        if (!dep.monSweepReady) throw new Error("MonSweep not deployed.");
        if (!isOwner) throw new Error("Only the contract owner can rescue.");
        if (!publicClient) throw new Error("RPC not ready.");

        let amount: bigint;
        if (amountHuman.trim() === "" || amountHuman === "max") {
          amount = await publicClient.readContract({
            address: token,
            abi: erc20Abi,
            functionName: "balanceOf",
            args: [dep.monSweep],
          });
        } else {
          amount = parseUnits(amountHuman, decimals);
        }
        if (amount === 0n) throw new Error("Nothing to rescue (zero balance).");

        const hash = await writeContractAsync({
          address: dep.monSweep,
          abi: monSweepAbi,
          functionName: "rescueToken",
          args: [token, to, amount],
        });
        const receipt = await publicClient.waitForTransactionReceipt({ hash });
        if (receipt.status !== "success") throw new Error("Rescue reverted");
        setTxHash(hash);
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Rescue failed";
        if (/user rejected|denied|cancelled/i.test(msg)) {
          setError("You rejected the rescue transaction.");
        } else {
          setError(msg);
        }
      } finally {
        setBusy(false);
      }
    },
    [
      dep.monSweepReady,
      dep.monSweep,
      isOwner,
      publicClient,
      writeContractAsync,
    ],
  );

  const readContractBalance = useCallback(
    async (token: Address) => {
      if (!publicClient || !dep.monSweepReady) return 0n;
      return publicClient.readContract({
        address: token,
        abi: erc20Abi,
        functionName: "balanceOf",
        args: [dep.monSweep],
      });
    },
    [publicClient, dep.monSweepReady, dep.monSweep],
  );

  return {
    rescue,
    readContractBalance,
    formatBalance: (raw: bigint, decimals = 18) => formatUnits(raw, decimals),
    busy,
    error,
    txHash,
    isOwner,
    owner: owner as Address | undefined,
    monSweep: dep.monSweep,
  };
}
