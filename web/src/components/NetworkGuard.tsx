"use client";

import { useAccount, useSwitchChain } from "wagmi";
import { Loader2 } from "lucide-react";
import { supportedChains, isSupportedChainId } from "@/lib/chains";
import type { ReactNode } from "react";

type Props = {
  lock?: boolean;
  children?: ReactNode;
};

export function NetworkGuard({ lock = true, children }: Props) {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending, error, variables } = useSwitchChain();

  const wrong =
    isConnected && chainId !== undefined && !isSupportedChainId(chainId);

  const banner = wrong ? (
    <div
      role="alert"
      className="mb-4 flex flex-col gap-3 border border-[var(--danger)] bg-[var(--danger)]/5 px-3 py-3 animate-slide-up sm:flex-row sm:flex-wrap sm:items-center sm:px-4"
    >
      <span className="tech-label text-[var(--danger)]">
        SYSLOG: [WARN] WRONG_CHAIN
      </span>
      <p className="min-w-0 flex-1 text-sm text-[var(--ink)]">
        Switch to a supported network to continue.
      </p>
      <div className="flex flex-wrap gap-2">
        {supportedChains.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={isPending}
            onClick={() => switchChain({ chainId: c.id })}
            className="tech-label inline-flex flex-1 items-center justify-center gap-2 bg-[var(--leaf)] px-3 py-2.5 text-white transition hover:brightness-110 disabled:opacity-50 sm:flex-none"
          >
            {isPending && variables?.chainId === c.id ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : null}
            {c.name.toUpperCase()} →
          </button>
        ))}
      </div>
      {error && (
        <p className="w-full text-xs text-[var(--danger)]">{error.message}</p>
      )}
    </div>
  ) : null;

  if (!children) return banner;

  return (
    <>
      {banner}
      {lock && wrong ? (
        <div className="relative">
          <div
            className="pointer-events-none select-none opacity-[0.35] blur-[0.5px]"
            aria-hidden
          >
            {children}
          </div>
          <div
            className="absolute inset-0 z-10 flex items-start justify-center px-4 pt-8"
            aria-live="polite"
          >
            <p className="tech-label border border-[var(--leaf)] bg-[var(--paper)] px-4 py-3 text-center text-[var(--ink)] shadow-sm">
              SWITCH NETWORK TO UNLOCK
            </p>
          </div>
        </div>
      ) : (
        children
      )}
    </>
  );
}
