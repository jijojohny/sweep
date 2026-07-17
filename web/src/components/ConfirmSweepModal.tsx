"use client";

import { formatTokenAmount, shortAddr } from "@/lib/utils";
import type { DustToken } from "@/hooks/useDustTokens";
import type { Address } from "viem";
import { BURN_SINK } from "@/lib/constants";
import { AlertTriangle, Loader2, X } from "lucide-react";

type Props = {
  open: boolean;
  tokens: DustToken[];
  sink: Address;
  gasCostMon?: string;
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
  sink,
  gasCostMon,
  needsApprove,
  monBalance,
  lowGas,
  busy,
  onCancel,
  onConfirm,
}: Props) {
  if (!open) return null;

  const nonDust = tokens.filter((t) => !t.dust);
  const isBurn = sink.toLowerCase() === BURN_SINK.toLowerCase();
  const signatures = needsApprove + 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-sweep-title"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto border border-[var(--leaf)] bg-[var(--paper)] shadow-xl animate-slide-up">
        <div className="flex items-start justify-between border-b border-[var(--leaf)] px-4 py-3">
          <div>
            <p className="tech-label text-[var(--leaf)]">CONFIRM_SWEEP</p>
            <h2
              id="confirm-sweep-title"
              className="font-display text-xl font-extrabold tracking-tight"
            >
              Review before signing
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1 text-[var(--mute)] hover:text-[var(--ink)]"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <p className="text-sm text-[var(--mute)]">
            You will send{" "}
            <strong className="text-[var(--ink)]">{tokens.length}</strong>{" "}
            token{tokens.length === 1 ? "" : "s"} to{" "}
            {isBurn ? (
              <strong className="text-[var(--ink)]">burn / dead address</strong>
            ) : (
              <strong className="font-mono text-[var(--ink)]">
                {shortAddr(sink, 8, 6)}
              </strong>
            )}
            . This cannot be undone.
          </p>

          {nonDust.length > 0 && (
            <div className="flex gap-2 border border-[var(--danger)] bg-[var(--danger)]/5 px-3 py-2 text-sm text-[var(--danger)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {nonDust.length} selected token
                {nonDust.length === 1 ? "" : "s"} look larger than dust (
                {nonDust.map((t) => t.symbol).join(", ")}). Double-check before
                continuing.
              </span>
            </div>
          )}

          {lowGas && (
            <div className="flex gap-2 border border-[var(--danger)] bg-[var(--danger)]/5 px-3 py-2 text-sm text-[var(--danger)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Low MON balance
                {monBalance ? ` (${monBalance} MON)` : ""}. You may not have
                enough gas for {signatures} wallet confirmation
                {signatures === 1 ? "" : "s"}.
              </span>
            </div>
          )}

          <ul className="max-h-40 space-y-1 overflow-y-auto border border-[var(--leaf)] bg-[var(--mist)] p-2">
            {tokens.map((t) => (
              <li
                key={t.address}
                className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm"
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
                  {formatTokenAmount(t.balance, t.decimals)}
                </span>
              </li>
            ))}
          </ul>

          <dl className="grid grid-cols-2 gap-2 font-mono text-[11px] text-[var(--mute)]">
            <div>
              <dt className="tech-label">Wallet prompts</dt>
              <dd className="mt-0.5 text-[var(--ink)]">
                ~{signatures} ({needsApprove} approve + 1 sweep)
              </dd>
            </div>
            <div>
              <dt className="tech-label">Est. sweep gas</dt>
              <dd className="mt-0.5 text-[var(--ink)]">
                {gasCostMon
                  ? `~${Number(gasCostMon).toPrecision(3)} MON`
                  : "—"}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="tech-label">Your MON</dt>
              <dd className="mt-0.5 text-[var(--ink)]">
                {monBalance ?? "—"} MON
              </dd>
            </div>
          </dl>
        </div>

        <div className="flex gap-2 border-t border-[var(--leaf)] p-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="tech-label flex-1 border border-[var(--leaf)] px-3 py-3 text-[var(--ink)] hover:bg-[var(--mist)] disabled:opacity-40"
          >
            CANCEL
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className="tech-label flex flex-1 items-center justify-center gap-2 bg-[var(--leaf)] px-3 py-3 text-white hover:brightness-110 disabled:opacity-40"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            CONFIRM →
          </button>
        </div>
      </div>
    </div>
  );
}
