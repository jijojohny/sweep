"use client";

import { useEffect, useId, useRef } from "react";
import { formatTokenAmount, shortAddr } from "@/lib/utils";
import type { DustToken } from "@/hooks/useDustTokens";
import type { Address } from "viem";
import { BURN_SINK } from "@/lib/constants";
import type { SweepMode } from "@/hooks/useSweepFlow";
import { AlertTriangle, Loader2, X } from "lucide-react";

type Props = {
  open: boolean;
  tokens: DustToken[];
  amountLabels?: Record<string, string>;
  sink: Address;
  mode: SweepMode;
  gasCostMon?: string;
  gasLoading?: boolean;
  needsApprove: number;
  monBalance?: string;
  lowGas: boolean;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmSweepModal({
  open,
  tokens,
  amountLabels,
  sink,
  mode,
  gasCostMon,
  gasLoading,
  needsApprove,
  monBalance,
  lowGas,
  busy,
  onCancel,
  onConfirm,
}: Props) {
  const titleId = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => confirmRef.current?.focus(), 50);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  const nonDust = tokens.filter((t) => !t.dust);
  const isBurn = sink.toLowerCase() === BURN_SINK.toLowerCase();
  const signatures =
    mode === "permit2" ? needsApprove + 2 : needsApprove + 1;

  const modeLabel =
    mode === "swap"
      ? "Swap → native (fallback burn if no route)"
      : mode === "permit2"
        ? "Permit2 batch (signature + one sweep)"
        : isBurn
          ? "Burn / dead address"
          : `Custom sink ${shortAddr(sink, 8, 6)}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 backdrop-blur-[2px] sm:items-center animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onCancel();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto border border-[var(--leaf)] bg-[var(--paper)] shadow-[0_24px_80px_rgba(10,10,10,0.18)] animate-slide-up">
        <div className="flex items-start justify-between border-b border-[var(--leaf)] px-4 py-3">
          <div>
            <p className="tech-label text-[var(--leaf)]">CONFIRM_SWEEP</p>
            <h2
              id={titleId}
              className="font-display text-xl font-extrabold tracking-tight"
            >
              Review before signing
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="p-1.5 text-[var(--mute)] transition-colors hover:bg-[var(--mist)] hover:text-[var(--ink)] disabled:opacity-40"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <p className="text-sm leading-relaxed text-[var(--mute)]">
            Process{" "}
            <strong className="text-[var(--ink)]">{tokens.length}</strong>{" "}
            token{tokens.length === 1 ? "" : "s"} via{" "}
            <strong className="text-[var(--ink)]">{modeLabel}</strong>.
          </p>

          {nonDust.length > 0 && (
            <div
              role="alert"
              className="flex gap-2 border border-[var(--danger)] bg-[var(--danger)]/5 px-3 py-2.5 text-sm text-[var(--danger)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {nonDust.length} selected look larger than dust (
                {nonDust.map((t) => t.symbol).join(", ")}). Double-check.
              </span>
            </div>
          )}

          {lowGas && (
            <div
              role="alert"
              className="flex gap-2 border border-[var(--danger)] bg-[var(--danger)]/5 px-3 py-2.5 text-sm text-[var(--danger)]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Low native balance
                {monBalance ? ` (${monBalance})` : ""}. You may need more gas for
                ~{signatures} confirmation{signatures === 1 ? "" : "s"}.
              </span>
            </div>
          )}

          <ul className="max-h-40 space-y-0.5 overflow-y-auto border border-[var(--leaf)] bg-[var(--mist)] p-1.5">
            {tokens.map((t) => {
              const label = amountLabels?.[t.address.toLowerCase()];
              return (
                <li
                  key={t.address}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 text-sm"
                >
                  <span className="font-medium">
                    {t.symbol}
                    {!t.dust && (
                      <span className="tech-label ml-2 text-[var(--danger)]">
                        not dust
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[var(--mute)]">
                    {label
                      ? `${label} / ${formatTokenAmount(t.balance, t.decimals)}`
                      : formatTokenAmount(t.balance, t.decimals)}
                  </span>
                </li>
              );
            })}
          </ul>

          <dl className="grid grid-cols-2 gap-3 border border-[var(--leaf)]/30 bg-[var(--paper)] p-3 font-mono text-[11px] text-[var(--mute)]">
            <div>
              <dt className="tech-label">Wallet prompts</dt>
              <dd className="mt-1 text-sm text-[var(--ink)]">~{signatures}</dd>
            </div>
            <div>
              <dt className="tech-label">Est. gas</dt>
              <dd className="mt-1 text-sm text-[var(--ink)]">
                {gasLoading ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3 w-3 animate-spin" /> …
                  </span>
                ) : gasCostMon ? (
                  `~${Number(gasCostMon).toPrecision(3)}`
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="tech-label">Your balance</dt>
              <dd className="mt-1 text-sm text-[var(--ink)]">
                {monBalance ?? "—"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex gap-2 border-t border-[var(--leaf)] p-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="tech-label flex-1 border border-[var(--leaf)] px-3 py-3.5 text-[var(--ink)] transition-colors hover:bg-[var(--mist)] disabled:opacity-40"
          >
            CANCEL
          </button>
          <button
            ref={confirmRef}
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="tech-label flex flex-1 items-center justify-center gap-2 bg-[var(--leaf)] px-3 py-3.5 text-white transition hover:brightness-110 active:scale-[0.99] disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            CONFIRM →
          </button>
        </div>
      </div>
    </div>
  );
}
