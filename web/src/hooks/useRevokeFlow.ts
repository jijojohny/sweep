"use client";

import { useCallback, useState } from "react";
import { useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { erc20Abi } from "@/lib/abis";
import type { ApprovalRow } from "@/hooks/useApprovals";

export function useRevokeFlow(onDone?: () => void) {
  const { writeContractAsync } = useWriteContract();
  const [busy, setBusy] = useState(false);
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [lastToken, setLastToken] = useState<string | null>(null);

  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });

  const revokeOne = useCallback(
    async (row: ApprovalRow) => {
      setBusy(true);
      setError(null);
      setLastToken(row.symbol);
      try {
        const hash = await writeContractAsync({
          address: row.token,
          abi: erc20Abi,
          functionName: "approve",
          args: [row.spender, 0n],
        });
        setTxHash(hash);
        onDone?.();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Revoke failed");
      } finally {
        setBusy(false);
      }
    },
    [writeContractAsync, onDone],
  );

  return { revokeOne, busy, txHash, error, isSuccess, lastToken };
}
