"use client";

import { useCallback, useState } from "react";
import { useWriteContract, usePublicClient } from "wagmi";
import { erc20Abi } from "@/lib/abis";
import type { ApprovalRow } from "@/hooks/useApprovals";

function friendlyRevokeError(e: unknown, fallback: string): string {
  const msg = e instanceof Error ? e.message : fallback;
  if (/user rejected|denied|cancelled/i.test(msg)) {
    return "You rejected a wallet prompt. No allowances were changed.";
  }
  return msg;
}

export function useRevokeFlow(onDone?: () => void) {
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [lastToken, setLastToken] = useState<string | null>(null);

  const revokeOne = useCallback(
    async (row: ApprovalRow) => {
      setBusy(true);
      setError(null);
      setLastToken(row.symbol);
      setProgress({ done: 0, total: 1 });
      try {
        const hash = await writeContractAsync({
          address: row.token,
          abi: erc20Abi,
          functionName: "approve",
          args: [row.spender, 0n],
        });
        if (publicClient) {
          const receipt = await publicClient.waitForTransactionReceipt({
            hash,
          });
          if (receipt.status !== "success") {
            throw new Error("Revoke tx reverted");
          }
        }
        setTxHash(hash);
        setProgress({ done: 1, total: 1 });
        onDone?.();
      } catch (e) {
        setError(friendlyRevokeError(e, "Revoke failed"));
      } finally {
        setBusy(false);
      }
    },
    [writeContractAsync, publicClient, onDone],
  );

  const revokeMany = useCallback(
    async (rows: ApprovalRow[]) => {
      if (!rows.length) return;
      setBusy(true);
      setError(null);
      setProgress({ done: 0, total: rows.length });
      try {
        let last: `0x${string}` | undefined;
        for (let i = 0; i < rows.length; i++) {
          const row = rows[i];
          setLastToken(row.symbol);
          const hash = await writeContractAsync({
            address: row.token,
            abi: erc20Abi,
            functionName: "approve",
            args: [row.spender, 0n],
          });
          if (publicClient) {
            const receipt = await publicClient.waitForTransactionReceipt({
              hash,
            });
            if (receipt.status !== "success") {
              throw new Error(`Revoke failed for ${row.symbol}`);
            }
          }
          last = hash;
          setProgress({ done: i + 1, total: rows.length });
        }
        setTxHash(last);
        onDone?.();
      } catch (e) {
        setError(friendlyRevokeError(e, "Batch revoke failed"));
      } finally {
        setBusy(false);
      }
    },
    [writeContractAsync, publicClient, onDone],
  );

  return {
    revokeOne,
    revokeMany,
    busy,
    progress,
    txHash,
    error,
    lastToken,
    isSuccess: !!txHash && !busy && !error,
  };
}
