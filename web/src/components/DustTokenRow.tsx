"use client";

import { Check, Copy, ExternalLink } from "lucide-react";
import { formatTokenAmount, shortAddr, cn } from "@/lib/utils";
import type { DustToken } from "@/hooks/useDustTokens";

type Props = {
  token: DustToken;
  selected: boolean;
  amountValue: string;
  copied: boolean;
  explorerUrl: string;
  onToggle: () => void;
  onAmountChange: (value: string) => void;
  onCopy: () => void;
};

/** Accessible dust row — stacks cleanly on narrow screens. */
export function DustTokenRow({
  token: t,
  selected,
  amountValue,
  copied,
  explorerUrl,
  onToggle,
  onAmountChange,
  onCopy,
}: Props) {
  const key = t.address.toLowerCase();

  return (
    <li
      className={cn(
        "border-b border-[var(--mist)] last:border-b-0 transition-colors",
        selected && "bg-[var(--leaf)]/[0.06]",
      )}
    >
      <div
        className={cn(
          "flex w-full flex-col gap-2 border-l-2 px-3 py-2.5 sm:flex-row sm:items-center sm:gap-3",
          selected ? "border-l-[var(--leaf)]" : "border-l-transparent",
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            type="button"
            role="checkbox"
            aria-checked={selected}
            aria-label={`${selected ? "Deselect" : "Select"} ${t.symbol}`}
            onClick={onToggle}
            className={cn(
              "flex h-5 w-5 shrink-0 items-center justify-center border transition-colors",
              selected
                ? "border-[var(--leaf)] bg-[var(--leaf)] text-white"
                : "border-[var(--mute)] hover:border-[var(--leaf)]",
            )}
          >
            {selected && <Check className="h-3 w-3 animate-check-pop" />}
          </button>

          <button
            type="button"
            onClick={onToggle}
            className="min-w-0 flex-1 text-left"
          >
            <span className="flex flex-wrap items-baseline gap-2">
              <span className="font-medium tracking-tight">{t.symbol}</span>
              {t.dust && (
                <span className="tech-label bg-[var(--mist)] px-1.5 py-0.5 text-[var(--leaf)]">
                  dust
                </span>
              )}
            </span>
            <span className="mt-0.5 block truncate font-mono text-[11px] text-[var(--mute)]">
              {shortAddr(t.address)} · {t.name}
            </span>
          </button>

          <span className="shrink-0 font-mono text-sm tabular-nums tracking-tight sm:hidden">
            {formatTokenAmount(t.balance, t.decimals)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 pl-8 sm:justify-end sm:pl-0">
          <div className="flex flex-col items-start gap-1 sm:items-end">
            <span className="hidden font-mono text-sm tabular-nums tracking-tight sm:inline">
              {formatTokenAmount(t.balance, t.decimals)}
            </span>
            {selected && (
              <>
                <label className="sr-only" htmlFor={`amt-${key}`}>
                  Partial amount for {t.symbol}
                </label>
                <input
                  id={`amt-${key}`}
                  type="text"
                  inputMode="decimal"
                  placeholder="full"
                  value={amountValue}
                  onChange={(e) => onAmountChange(e.target.value)}
                  className="w-full max-w-[7rem] border border-[var(--leaf)]/50 bg-[var(--paper)] px-1.5 py-1 font-mono text-[10px] tabular-nums outline-none placeholder:text-[var(--mute)]/60 focus:border-[var(--leaf)] focus:bg-[var(--mist)] sm:w-[4.5rem] sm:py-0.5"
                  title="Partial amount — leave blank for full balance"
                />
              </>
            )}
          </div>

          <div className="flex shrink-0 gap-0.5">
            <button
              type="button"
              onClick={onCopy}
              className="rounded-sm p-2 text-[var(--mute)] transition-colors hover:bg-[var(--mist)] hover:text-[var(--ink)] sm:p-1.5"
              aria-label={`Copy ${t.symbol} address`}
              title="Copy address"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--leaf)] animate-check-pop" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
            <a
              href={explorerUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-sm p-2 text-[var(--mute)] transition-colors hover:bg-[var(--mist)] hover:text-[var(--leaf)] sm:p-1.5"
              aria-label={`View ${t.symbol} on explorer`}
              title="Explorer"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </li>
  );
}
