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

/** Accessible dust row — no nested buttons. */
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
          "flex w-full items-center gap-3 border-l-2 px-3 py-2.5",
          selected ? "border-l-[var(--leaf)]" : "border-l-transparent",
        )}
      >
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
          <span className="flex items-baseline gap-2">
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

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="font-mono text-sm tabular-nums tracking-tight">
            {formatTokenAmount(t.balance, t.decimals)}
          </span>
          {selected && (
            <label className="sr-only" htmlFor={`amt-${key}`}>
              Partial amount for {t.symbol}
            </label>
          )}
          {selected && (
            <input
              id={`amt-${key}`}
              type="text"
              inputMode="decimal"
              placeholder="full"
              value={amountValue}
              onChange={(e) => onAmountChange(e.target.value)}
              className="w-[4.5rem] border border-[var(--leaf)]/50 bg-[var(--paper)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums outline-none placeholder:text-[var(--mute)]/60 focus:border-[var(--leaf)] focus:bg-[var(--mist)]"
              title="Partial amount — leave blank for full balance"
            />
          )}
        </div>

        <div className="flex shrink-0 gap-0.5">
          <button
            type="button"
            onClick={onCopy}
            className="rounded-sm p-1.5 text-[var(--mute)] transition-colors hover:bg-[var(--mist)] hover:text-[var(--ink)]"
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
            className="rounded-sm p-1.5 text-[var(--mute)] transition-colors hover:bg-[var(--mist)] hover:text-[var(--leaf)]"
            aria-label={`View ${t.symbol} on explorer`}
            title="Explorer"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </li>
  );
}
