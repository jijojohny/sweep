"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAccount, useReadContracts } from "wagmi";
import { erc20Abi } from "@/lib/abis";
import { isUnlimited } from "@/lib/utils";
import type { Address } from "viem";

export type ApprovalRow = {
  token: Address;
  spender: Address;
  allowance: bigint;
  symbol: string;
  name: string;
  decimals: number;
  unlimited: boolean;
};

type Pair = { token: Address; spender: Address };

export function useApprovals() {
  const { address, isConnected } = useAccount();
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const scan = useCallback(async () => {
    if (!address) return;
    setScanning(true);
    setScanError(null);
    try {
      const res = await fetch(`/api/approvals?address=${address}`);
      const data = (await res.json()) as {
        approvals?: Pair[];
        error?: string;
      };
      if (data.error && (!data.approvals || data.approvals.length === 0)) {
        setScanError(data.error);
      }
      setPairs(data.approvals || []);
    } catch (e) {
      setScanError(e instanceof Error ? e.message : "Scan failed");
      setPairs([]);
    } finally {
      setScanning(false);
    }
  }, [address]);

  useEffect(() => {
    if (isConnected && address) void scan();
    else setPairs([]);
  }, [isConnected, address, scan, nonce]);

  const metaContracts = useMemo(
    () =>
      pairs.flatMap((p) => [
        {
          address: p.token,
          abi: erc20Abi,
          functionName: "symbol" as const,
        },
        {
          address: p.token,
          abi: erc20Abi,
          functionName: "name" as const,
        },
        {
          address: p.token,
          abi: erc20Abi,
          functionName: "decimals" as const,
        },
        {
          address: p.token,
          abi: erc20Abi,
          functionName: "allowance" as const,
          args: [address!, p.spender] as const,
        },
      ]),
    [pairs, address],
  );

  const { data, isFetching, refetch } = useReadContracts({
    contracts: metaContracts,
    query: { enabled: !!address && pairs.length > 0 },
  });

  const approvals: ApprovalRow[] = useMemo(() => {
    if (!pairs.length) return [];
    const rows: ApprovalRow[] = [];
    for (let i = 0; i < pairs.length; i++) {
      const base = i * 4;
      const symbol =
        data?.[base]?.status === "success"
          ? String(data[base].result)
          : "???";
      const name =
        data?.[base + 1]?.status === "success"
          ? String(data[base + 1].result)
          : "Unknown";
      const decimals =
        data?.[base + 2]?.status === "success"
          ? Number(data[base + 2].result)
          : 18;
      const allowance =
        data?.[base + 3]?.status === "success"
          ? (data[base + 3].result as bigint)
          : 0n;
      if (allowance === 0n) continue;
      rows.push({
        token: pairs[i].token,
        spender: pairs[i].spender,
        allowance,
        symbol,
        name,
        decimals,
        unlimited: isUnlimited(allowance),
      });
    }
    return rows.sort((a, b) => Number(b.unlimited) - Number(a.unlimited));
  }, [pairs, data]);

  return {
    approvals,
    scanning: scanning || isFetching,
    scanError,
    refresh: () => {
      setNonce((n) => n + 1);
      void refetch();
    },
    scan,
  };
}
