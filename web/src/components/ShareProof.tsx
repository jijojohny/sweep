"use client";

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { EXPLORER_TX, MON_SWEEP_ADDRESS, EXPLORER_ADDR } from "@/lib/constants";
import { shortAddr } from "@/lib/utils";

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

  const proof = [
    `SWEEP CLEANUP PROOF — MONAD TESTNET`,
    `BATCH: ${tokenCount} TOKEN${tokenCount === 1 ? "" : "S"}`,
    userSwept !== undefined ? `LIFETIME: ${userSwept.toString()}` : null,
    totalSwept !== undefined ? `GLOBAL: ${totalSwept.toString()}` : null,
    txHash ? `TX: ${EXPLORER_TX}${txHash}` : null,
    `CONTRACT: ${EXPLORER_ADDR}${MON_SWEEP_ADDRESS}`,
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

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Sweep cleanup proof", text: proof });
        return;
      } catch {
        // fall through
      }
    }
    await copy();
  };

  return (
    <div className="space-y-3 border border-[var(--leaf)] bg-[var(--mist)] p-4 animate-slide-up">
      <div className="flex items-start gap-3">
        <Check className="mt-0.5 h-5 w-5 shrink-0 text-[var(--leaf)]" strokeWidth={2} />
        <div className="min-w-0 flex-1">
          <p className="tech-label text-[var(--leaf)]">STATUS: CONFIRMED</p>
          <p className="mt-1 font-display text-lg font-bold tracking-tight">
            Sweep complete
          </p>
          <p className="text-sm text-[var(--mute)]">
            {tokenCount} token{tokenCount === 1 ? "" : "s"} cleared · counter live
          </p>
          {txHash && (
            <a
              href={`${EXPLORER_TX}${txHash}`}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block font-mono text-xs text-[var(--leaf)] underline underline-offset-2"
            >
              {shortAddr(txHash, 10, 8)}
            </a>
          )}
        </div>
      </div>

      <pre className="overflow-x-auto border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 font-mono text-[11px] leading-relaxed text-[var(--ink)]">
        {proof}
      </pre>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void copy()}
          className="tech-label inline-flex items-center gap-2 border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 text-[var(--ink)] hover:bg-[var(--leaf)] hover:text-[var(--broom)]"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "COPIED" : "COPY PROOF"}
        </button>
        <button
          type="button"
          onClick={() => void share()}
          className="tech-label inline-flex items-center gap-2 border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 text-[var(--ink)] hover:bg-[var(--leaf)] hover:text-[var(--broom)]"
        >
          <Share2 className="h-3.5 w-3.5" />
          SHARE
        </button>
        {onDone && (
          <button
            type="button"
            onClick={onDone}
            className="tech-label ml-auto text-[var(--mute)] underline underline-offset-2"
          >
            DONE
          </button>
        )}
      </div>
    </div>
  );
}
