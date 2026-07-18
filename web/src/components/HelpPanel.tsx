"use client";

import { useEffect } from "react";
import { HelpCircle, X } from "lucide-react";

type Props = {
  open: boolean;
  onClose: () => void;
};

export function HelpPanel({ open, onClose }: Props) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-[2px] sm:items-center animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[var(--leaf)] bg-[var(--paper)] shadow-[0_24px_80px_rgba(10,10,10,0.18)] animate-slide-up"
      >
        <div className="flex items-center justify-between border-b border-[var(--leaf)] px-4 py-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-[var(--leaf)]" />
            <h2 id="help-title" className="font-display text-lg font-bold">
              How Sweep works
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[var(--mute)] transition-colors hover:bg-[var(--mist)] hover:text-[var(--ink)]"
            aria-label="Close help"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 p-5 text-sm leading-relaxed text-[var(--mute)]">
          <section>
            <h3 className="tech-label mb-1 text-[var(--leaf)]">1. Dust</h3>
            <p>
              Tiny leftover token balances from airdrops, tests, and failed
              swaps. Select them, then Sweep sends them in{" "}
              <strong className="text-[var(--ink)]">one batch</strong> to a burn
              address (or your custom sink).
            </p>
          </section>
          <section>
            <h3 className="tech-label mb-1 text-[var(--leaf)]">2. Approvals</h3>
            <p>
              Old <code className="font-mono text-xs">approve</code> permissions
              let apps spend your tokens. Unlimited ones are riskiest. Revoke
              sets allowance to zero.
            </p>
          </section>
          <section>
            <h3 className="tech-label mb-1 text-[var(--leaf)]">3. Signatures</h3>
            <p>
              ERC-20 rules require one approve per token, then one{" "}
              <code className="font-mono text-xs">sweepTo()</code>. Sweep never
              asks for your private key.
            </p>
          </section>
          <section>
            <h3 className="tech-label mb-1 text-[var(--leaf)]">4. Proof</h3>
            <p>
              Success only after the on-chain tx confirms. The counter and
              Activity tab update from the blockchain — not a fake toast.
            </p>
          </section>
          <section>
            <h3 className="tech-label mb-1 text-[var(--leaf)]">
              Indexer warning?
            </h3>
            <p>
              Means the explorer API couldn&apos;t list all tokens. Paste an
              address with <strong className="text-[var(--ink)]">Add</strong>,
              or set <code className="font-mono text-xs">ETHERSCAN_API_KEY</code>
              . Demo tokens still load from on-chain balances.
            </p>
          </section>
        </div>

        <div className="border-t border-[var(--leaf)] p-4">
          <button
            type="button"
            onClick={onClose}
            className="tech-label w-full bg-[var(--leaf)] px-3 py-3 text-white"
          >
            GOT IT →
          </button>
        </div>
      </div>
    </div>
  );
}
