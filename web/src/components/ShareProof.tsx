"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { shortAddr } from "@/lib/utils";
import { explorerTxUrl, explorerAddrUrl } from "@/lib/chains";
import { useChainDeployment } from "@/hooks/useChainDeployment";
import { getChain } from "@/lib/chains";

type Props = {
  txHash?: `0x${string}`;
  tokenCount: number;
  userSwept?: bigint;
  totalSwept?: bigint;
  onDone?: () => void;
};

export function ShareProof({
  txHash,
  tokenCount,
  userSwept,
  totalSwept,
  onDone,
}: Props) {
  const [copied, setCopied] = useState(false);
  const dep = useChainDeployment();
  const chainName = getChain(dep.chainId)?.name || `chain ${dep.chainId}`;

  const proof = [
    `SWEEP CLEANUP PROOF — ${chainName.toUpperCase()}`,
    `BATCH: ${tokenCount} TOKEN${tokenCount === 1 ? "" : "S"}`,
    userSwept !== undefined ? `LIFETIME: ${userSwept.toString()}` : null,
    totalSwept !== undefined ? `GLOBAL: ${totalSwept.toString()}` : null,
    txHash ? `TX: ${explorerTxUrl(dep.chainId, txHash)}` : null,
    `CONTRACT: ${explorerAddrUrl(dep.chainId, dep.monSweep)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(proof);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3 border border-[var(--leaf)] bg-[var(--mist)] p-4 animate-fade-in">
      <div className="flex items-center gap-2">
        <Share2 className="h-4 w-4 text-[var(--leaf)]" />
        <p className="tech-label text-[var(--leaf)]">CLEANUP_PROOF</p>
      </div>
      <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] text-[var(--ink)]">
        {proof}
      </pre>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void copy()}
          className="tech-label inline-flex items-center gap-2 border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 text-[var(--ink)] hover:bg-[var(--leaf)] hover:text-white"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
          {copied ? "COPIED" : "COPY PROOF"}
        </button>
        {txHash && (
          <a
            href={explorerTxUrl(dep.chainId, txHash)}
            target="_blank"
            rel="noreferrer"
            className="tech-label inline-flex items-center border border-[var(--leaf)] px-3 py-2 text-[var(--leaf)] underline-offset-2 hover:underline"
          >
            VIEW TX · {shortAddr(txHash, 6, 4)}
          </a>
        )}
        {onDone && (
          <button
            type="button"
            onClick={onDone}
            className="tech-label ml-auto px-3 py-2 text-[var(--mute)] hover:text-[var(--ink)]"
          >
            DONE
          </button>
        )}
      </div>
    </div>
  );
}
