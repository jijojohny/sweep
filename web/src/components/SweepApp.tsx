"use client";

import { useEffect, useMemo, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { isAddress, getAddress } from "viem";
import {
  Check,
  Loader2,
  RefreshCw,
  ShieldOff,
  Sparkles,
} from "lucide-react";
import { SweepMark } from "@/components/SweepMark";
import { useDustTokens } from "@/hooks/useDustTokens";
import { useApprovals } from "@/hooks/useApprovals";
import { useSweepFlow } from "@/hooks/useSweepFlow";
import { useRevokeFlow } from "@/hooks/useRevokeFlow";
import {
  formatTokenAmount,
  shortAddr,
  cn,
} from "@/lib/utils";
import {
  EXPLORER_TX,
  MON_SWEEP_ADDRESS,
} from "@/lib/constants";

type Tab = "dust" | "approvals";

export function SweepApp() {
  const { isConnected, address } = useAccount();
  const [tab, setTab] = useState<Tab>("dust");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [manualInput, setManualInput] = useState("");
  const [booted, setBooted] = useState(false);

  const dust = useDustTokens();
  const approvals = useApprovals();

  const sweep = useSweepFlow(() => {
    dust.refresh();
  });
  const revoke = useRevokeFlow(() => {
    approvals.refresh();
  });

  useEffect(() => {
    setBooted(true);
  }, []);

  // Pre-select dust-like balances when token list changes
  useEffect(() => {
    const next = new Set<string>();
    for (const t of dust.tokens) {
      if (t.dust) next.add(t.address.toLowerCase());
    }
    setSelected(next);
  }, [dust.tokens]);

  const selectedTokens = useMemo(
    () =>
      dust.tokens.filter((t) =>
        selected.has(t.address.toLowerCase()),
      ),
    [dust.tokens, selected],
  );

  const allClean =
    isConnected &&
    !dust.scanning &&
    !approvals.scanning &&
    dust.tokens.length === 0 &&
    approvals.approvals.length === 0;

  const toggle = (addr: string) => {
    setSelected((prev) => {
      const n = new Set(prev);
      const key = addr.toLowerCase();
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  };

  const selectAll = () => {
    setSelected(new Set(dust.tokens.map((t) => t.address.toLowerCase())));
  };

  const clearSel = () => setSelected(new Set());

  const addManual = async () => {
    if (!isAddress(manualInput)) return;
    await dust.addManualToken(getAddress(manualInput));
    setManualInput("");
  };

  if (!booted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--paper)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--leaf)]" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--paper)] text-[var(--ink)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_#DCEBD8_0%,_transparent_55%),radial-gradient(ellipse_at_bottom_left,_#C6E53A22_0%,_transparent_45%)]" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.035]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%2314221A' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E\")",
        }}
      />

      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-6 sm:px-6 sm:py-8">
        <header className="mb-6 flex items-center justify-between gap-4 animate-fade-in">
          <div className="flex items-center gap-3">
            <SweepMark className="h-11 w-11 shrink-0 animate-pop" />
            <div>
              <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Sweep
              </h1>
              <p className="text-sm text-[var(--mute)]">
                Dust &amp; approvals · Monad Testnet
              </p>
            </div>
          </div>
          <ConnectButton showBalance={false} chainStatus="icon" />
        </header>

        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-[var(--mute)] animate-fade-in-delay">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--mist)] px-3 py-1 font-mono text-xs text-[var(--ink)]">
            on-chain swept{" "}
            <strong className="font-semibold">
              {sweep.totalSwept !== undefined
                ? sweep.totalSwept.toString()
                : "—"}
            </strong>
          </span>
          {address && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--mist)] px-3 py-1 font-mono text-xs text-[var(--ink)]">
              yours{" "}
              <strong className="font-semibold">
                {sweep.userSwept !== undefined
                  ? sweep.userSwept.toString()
                  : "0"}
              </strong>
            </span>
          )}
          {MON_SWEEP_ADDRESS ===
            "0x0000000000000000000000000000000000000000" && (
            <span className="text-xs text-[var(--danger)]">
              Deploy MonSweep &amp; set NEXT_PUBLIC_MON_SWEEP_ADDRESS
            </span>
          )}
        </div>

        {!isConnected ? (
          <section className="flex flex-1 flex-col items-center justify-center gap-4 py-20 text-center animate-fade-in">
            <SweepMark className="h-12 w-12" />
            <p className="max-w-sm font-display text-xl font-bold">
              Connect to scan dust and stale approvals
            </p>
            <p className="max-w-xs text-sm text-[var(--mute)]">
              One batch sweep. Real on-chain counter. No fake toasts.
            </p>
            <ConnectButton />
          </section>
        ) : allClean ? (
          <section className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-center animate-fade-in">
            <Sparkles className="h-10 w-10 text-[var(--leaf)]" />
            <p className="font-display text-2xl font-bold">
              Your wallet is spotless ✨
            </p>
            <p className="text-sm text-[var(--mute)]">
              No dust balances or active approvals found.
            </p>
            <button
              type="button"
              onClick={() => {
                dust.refresh();
                approvals.refresh();
              }}
              className="mt-2 inline-flex items-center gap-2 text-sm text-[var(--leaf)] underline-offset-4 hover:underline"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Rescan
            </button>
          </section>
        ) : (
          <>
            <div className="mb-4 flex gap-1 rounded-xl bg-[var(--mist)] p-1 animate-fade-in-delay">
              {(
                [
                  ["dust", "Dust"],
                  ["approvals", "Approvals"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={cn(
                    "flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    tab === id
                      ? "bg-[var(--ink)] text-[var(--broom)] shadow-sm"
                      : "text-[var(--mute)] hover:text-[var(--ink)]",
                  )}
                >
                  {label}
                  {id === "dust" && dust.tokens.length > 0 && (
                    <span className="ml-1.5 opacity-70">
                      {dust.tokens.length}
                    </span>
                  )}
                  {id === "approvals" &&
                    approvals.approvals.length > 0 && (
                      <span className="ml-1.5 opacity-70">
                        {approvals.approvals.length}
                      </span>
                    )}
                </button>
              ))}
            </div>

            {tab === "dust" ? (
              <section className="flex flex-1 flex-col animate-slide-up">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-[var(--mute)]">
                    Select junk → approve each → one{" "}
                    <code className="font-mono text-xs">sweep()</code>
                  </p>
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={selectAll}
                      className="text-[var(--leaf)] hover:underline"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={clearSel}
                      className="text-[var(--mute)] hover:underline"
                    >
                      Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => dust.refresh()}
                      className="inline-flex items-center gap-1 text-[var(--mute)] hover:text-[var(--ink)]"
                    >
                      <RefreshCw
                        className={cn(
                          "h-3 w-3",
                          dust.scanning && "animate-spin",
                        )}
                      />
                    </button>
                  </div>
                </div>

                {dust.scanError && (
                  <p className="mb-2 text-xs text-[var(--danger)]">
                    {dust.scanError}
                  </p>
                )}

                <ul className="mb-4 max-h-[42vh] space-y-1 overflow-y-auto rounded-xl border border-[var(--mist)] bg-white/60 p-2 backdrop-blur-sm">
                  {dust.scanning && dust.tokens.length === 0 && (
                    <li className="flex items-center gap-2 px-3 py-8 justify-center text-sm text-[var(--mute)]">
                      <Loader2 className="h-4 w-4 animate-spin" /> Scanning
                      wallet…
                    </li>
                  )}
                  {!dust.scanning && dust.tokens.length === 0 && (
                    <li className="px-3 py-8 text-center text-sm text-[var(--mute)]">
                      No ERC-20 balances found. Add a token address below.
                    </li>
                  )}
                  {dust.tokens.map((t) => {
                    const key = t.address.toLowerCase();
                    const on = selected.has(key);
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          onClick={() => toggle(t.address)}
                          className={cn(
                            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                            on
                              ? "bg-[var(--broom)]/35"
                              : "hover:bg-[var(--mist)]/80",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors",
                              on
                                ? "border-[var(--leaf)] bg-[var(--leaf)] text-white"
                                : "border-[var(--mist)]",
                            )}
                          >
                            {on && <Check className="h-3 w-3" />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline gap-2">
                              <span className="font-medium">{t.symbol}</span>
                              {t.dust && (
                                <span className="rounded bg-[var(--leaf)]/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--leaf)]">
                                  dust
                                </span>
                              )}
                            </span>
                            <span className="block truncate font-mono text-[11px] text-[var(--mute)]">
                              {shortAddr(t.address)} · {t.name}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-sm tabular-nums">
                            {formatTokenAmount(t.balance, t.decimals)}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                <div className="mb-4 flex gap-2">
                  <input
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Paste ERC-20 address to add"
                    className="min-w-0 flex-1 rounded-lg border border-[var(--mist)] bg-white/80 px-3 py-2 font-mono text-xs outline-none ring-[var(--leaf)] focus:ring-2"
                  />
                  <button
                    type="button"
                    onClick={() => void addManual()}
                    className="rounded-lg bg-[var(--mist)] px-3 py-2 text-sm font-medium hover:bg-[var(--leaf)] hover:text-white transition-colors"
                  >
                    Add
                  </button>
                </div>

                <div className="mt-auto space-y-2 border-t border-[var(--mist)] pt-4">
                  {(sweep.phase === "approving" ||
                    sweep.phase === "sweeping") && (
                    <p className="flex items-center gap-2 text-sm text-[var(--mute)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {sweep.phase === "approving"
                        ? `Approving ${sweep.progress.done}/${sweep.progress.total}…`
                        : "Sending sweep()…"}
                    </p>
                  )}
                  {sweep.phase === "success" && sweep.txHash && (
                    <p className="flex flex-wrap items-center gap-2 text-sm text-[var(--leaf)]">
                      <Check className="h-4 w-4" />
                      Sweep confirmed.
                      <a
                        href={`${EXPLORER_TX}${sweep.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="underline underline-offset-2"
                      >
                        View tx
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          sweep.reset();
                          dust.refresh();
                          void sweep.refetchProof();
                        }}
                        className="text-[var(--mute)] underline"
                      >
                        Done
                      </button>
                    </p>
                  )}
                  {sweep.phase === "error" && sweep.error && (
                    <p className="text-sm text-[var(--danger)]">
                      {sweep.error}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={
                      selectedTokens.length === 0 ||
                      sweep.phase === "approving" ||
                      sweep.phase === "sweeping"
                    }
                    onClick={() => void sweep.runSweep(selectedTokens)}
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--leaf)] px-4 py-3.5 font-display text-base font-bold text-[var(--broom)] transition enabled:hover:brightness-110 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <SweepMark className="h-6 w-6 transition group-hover:-rotate-6" />
                    Sweep {selectedTokens.length || ""} token
                    {selectedTokens.length === 1 ? "" : "s"}
                  </button>
                </div>
              </section>
            ) : (
              <section className="flex flex-1 flex-col animate-slide-up">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm text-[var(--mute)]">
                    Revoke risky or stale allowances
                  </p>
                  <button
                    type="button"
                    onClick={() => approvals.refresh()}
                    className="text-[var(--mute)] hover:text-[var(--ink)]"
                  >
                    <RefreshCw
                      className={cn(
                        "h-3.5 w-3.5",
                        approvals.scanning && "animate-spin",
                      )}
                    />
                  </button>
                </div>

                {approvals.scanError && (
                  <p className="mb-2 text-xs text-[var(--danger)]">
                    {approvals.scanError}
                  </p>
                )}

                <ul className="mb-4 max-h-[50vh] space-y-1 overflow-y-auto rounded-xl border border-[var(--mist)] bg-white/60 p-2">
                  {approvals.scanning &&
                    approvals.approvals.length === 0 && (
                      <li className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-[var(--mute)]">
                        <Loader2 className="h-4 w-4 animate-spin" />{" "}
                        Scanning approvals…
                      </li>
                    )}
                  {!approvals.scanning &&
                    approvals.approvals.length === 0 && (
                      <li className="px-3 py-8 text-center text-sm text-[var(--mute)]">
                        No active approvals in the recent window.
                      </li>
                    )}
                  {approvals.approvals.map((row) => (
                    <li
                      key={`${row.token}-${row.spender}`}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-[var(--mist)]/60"
                    >
                      <ShieldOff
                        className={cn(
                          "h-4 w-4 shrink-0",
                          row.unlimited
                            ? "text-[var(--danger)]"
                            : "text-[var(--mute)]",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <span className="font-medium">{row.symbol}</span>
                          {row.unlimited && (
                            <span className="rounded bg-[var(--danger)]/10 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[var(--danger)]">
                              unlimited
                            </span>
                          )}
                        </div>
                        <p className="truncate font-mono text-[11px] text-[var(--mute)]">
                          spender {shortAddr(row.spender)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={revoke.busy}
                        onClick={() => void revoke.revokeOne(row)}
                        className="shrink-0 rounded-lg border border-[var(--mist)] bg-white px-3 py-1.5 text-xs font-medium transition hover:border-[var(--danger)] hover:text-[var(--danger)] disabled:opacity-50"
                      >
                        Revoke
                      </button>
                    </li>
                  ))}
                </ul>

                {revoke.error && (
                  <p className="text-sm text-[var(--danger)]">{revoke.error}</p>
                )}
                {revoke.isSuccess && revoke.txHash && (
                  <p className="text-sm text-[var(--leaf)]">
                    Revoked {revoke.lastToken}.{" "}
                    <a
                      href={`${EXPLORER_TX}${revoke.txHash}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline"
                    >
                      View tx
                    </a>
                  </p>
                )}
              </section>
            )}
          </>
        )}

        <footer className="mt-8 text-center text-[11px] text-[var(--mute)]">
          Batch dust → sink · approve(0) revokes · verified via{" "}
          <code className="font-mono">totalTokensSwept</code>
        </footer>
      </div>
    </div>
  );
}
