"use client";

import { useAccount, useSwitchChain } from "wagmi";
import { Loader2 } from "lucide-react";
import { monadTestnet } from "@/lib/chains";

export function NetworkGuard() {
  const { isConnected, chainId } = useAccount();
  const { switchChain, isPending, error } = useSwitchChain();

  if (!isConnected || chainId === monadTestnet.id) return null;

  return (
    <div className="mb-0 flex flex-wrap items-center gap-3 border border-[var(--leaf)] bg-[var(--mist)] px-4 py-3 animate-fade-in">
      <span className="tech-label text-[var(--leaf)]">SYSLOG: [WARN] WRONG_CHAIN</span>
      <p className="min-w-0 flex-1 text-sm text-[var(--ink)]">
        Switch to <strong>Monad Testnet</strong> to continue.
      </p>
      <button
        type="button"
        disabled={isPending}
        onClick={() => switchChain({ chainId: monadTestnet.id })}
        className="tech-label inline-flex items-center gap-2 bg-[var(--leaf)] px-3 py-2 text-[var(--broom)] disabled:opacity-50"
      >
        {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        SWITCH →
      </button>
      {error && (
        <p className="w-full text-xs text-[var(--danger)]">{error.message}</p>
      )}
    </div>
  );
}
