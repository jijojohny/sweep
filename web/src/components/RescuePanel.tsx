"use client";

import { useState } from "react";
import { isAddress, getAddress, type Address } from "viem";
import { Loader2 } from "lucide-react";
import { useRescue } from "@/hooks/useRescue";
import { useAccount } from "wagmi";
import { explorerTxUrl } from "@/lib/chains";
import { useChainDeployment } from "@/hooks/useChainDeployment";

export function RescuePanel() {
  const { address } = useAccount();
  const dep = useChainDeployment();
  const rescue = useRescue();
  const [token, setToken] = useState("");
  const [to, setTo] = useState(address || "");
  const [amount, setAmount] = useState("max");

  if (!rescue.isOwner) return null;

  return (
    <div className="border border-[var(--leaf)] bg-[var(--mist)] p-3">
      <p className="mb-2 tech-label text-[var(--leaf)]">OWNER_RESCUE</p>
      <p className="mb-3 text-xs text-[var(--mute)]">
        Recover tokens stuck on MonSweep ({dep.monSweep.slice(0, 10)}…).
      </p>
      <div className="space-y-2">
        <input
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Token address"
          className="w-full border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 font-mono text-xs outline-none"
        />
        <input
          value={to}
          onChange={(e) => setTo(e.target.value)}
          placeholder="Recipient"
          className="w-full border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 font-mono text-xs outline-none"
        />
        <input
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount (or max)"
          className="w-full border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 font-mono text-xs outline-none"
        />
        <button
          type="button"
          disabled={
            rescue.busy || !isAddress(token) || !isAddress(to || "")
          }
          onClick={() =>
            void rescue.rescue(
              getAddress(token) as Address,
              getAddress(to) as Address,
              amount,
            )
          }
          className="tech-label flex w-full items-center justify-center gap-2 bg-[var(--leaf)] px-3 py-2 text-white disabled:opacity-40"
        >
          {rescue.busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          RESCUE →
        </button>
        {rescue.error && (
          <p className="text-xs text-[var(--danger)]">{rescue.error}</p>
        )}
        {rescue.txHash && (
          <a
            href={explorerTxUrl(dep.chainId, rescue.txHash)}
            target="_blank"
            rel="noreferrer"
            className="tech-label text-[var(--leaf)] underline"
          >
            View rescue tx
          </a>
        )}
      </div>
    </div>
  );
}
