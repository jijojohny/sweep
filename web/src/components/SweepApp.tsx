"use client";

import { useEffect, useMemo, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { isAddress, getAddress, type Address } from "viem";
import {
  Check,
  History,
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
import { useSweepActivity } from "@/hooks/useSweepActivity";
import { formatTokenAmount, shortAddr, cn } from "@/lib/utils";
import {
  BURN_SINK,
  EXPLORER_TX,
  MON_SWEEP_ADDRESS,
} from "@/lib/constants";

type Tab = "dust" | "approvals" | "activity";
type SinkMode = "burn" | "custom";

export function SweepApp() {
  const { isConnected, address } = useAccount();
  const [tab, setTab] = useState<Tab>("dust");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [revokeSelected, setRevokeSelected] = useState<Set<string>>(
    new Set(),
  );
  const [manualInput, setManualInput] = useState("");
  const [booted, setBooted] = useState(false);
  const [dustThreshold, setDustThreshold] = useState(1);
  const [sinkMode, setSinkMode] = useState<SinkMode>("burn");
  const [customSink, setCustomSink] = useState("");

  const dust = useDustTokens(dustThreshold);
  const approvals = useApprovals();
  const activity = useSweepActivity();

  const sweep = useSweepFlow(() => {
    dust.refresh();
    activity.refresh();
  });
  const revoke = useRevokeFlow(() => {
    approvals.refresh();
  });

  useEffect(() => {
    setBooted(true);
  }, []);

  useEffect(() => {
    const next = new Set<string>();
    for (const t of dust.tokens) {
      if (t.dust) next.add(t.address.toLowerCase());
    }
    setSelected(next);
  }, [dust.tokens]);

  const selectedTokens = useMemo(
    () =>
      dust.tokens.filter((t) => selected.has(t.address.toLowerCase())),
    [dust.tokens, selected],
  );

  const selectedApprovals = useMemo(
    () =>
      approvals.approvals.filter((r) =>
        revokeSelected.has(`${r.token}:${r.spender}`.toLowerCase()),
      ),
    [approvals.approvals, revokeSelected],
  );

  const resolvedSink: Address = useMemo(() => {
    if (sinkMode === "custom" && isAddress(customSink)) {
      return getAddress(customSink);
    }
    return (sweep.defaultSink as Address) || BURN_SINK;
  }, [sinkMode, customSink, sweep.defaultSink]);

  const allClean =
    isConnected &&
    !dust.scanning &&
    !approvals.scanning &&
    dust.tokens.length === 0 &&
    approvals.approvals.length === 0 &&
    !dust.scanError;

  const toggle = (addr: string) => {
    setSelected((prev) => {
      const n = new Set(prev);
      const key = addr.toLowerCase();
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  };

  const toggleRevoke = (token: string, spender: string) => {
    const key = `${token}:${spender}`.toLowerCase();
    setRevokeSelected((prev) => {
      const n = new Set(prev);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
  };

  const selectAll = () => {
    setSelected(new Set(dust.tokens.map((t) => t.address.toLowerCase())));
  };
  const clearSel = () => setSelected(new Set());

  const selectAllRevoke = () => {
    setRevokeSelected(
      new Set(
        approvals.approvals.map(
          (r) => `${r.token}:${r.spender}`.toLowerCase(),
        ),
      ),
    );
  };
  const clearRevoke = () => setRevokeSelected(new Set());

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
              Batch sweep to burn or a custom sink. Revoke many approvals.
              On-chain activity, not fake toasts.
            </p>
            <ConnectButton />
          </section>
        ) : allClean && tab !== "activity" ? (
          <section className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-center animate-fade-in">
            <Sparkles className="h-10 w-10 text-[var(--leaf)]" />
            <p className="font-display text-2xl font-bold">
              Your wallet is spotless ✨
            </p>
            <p className="text-sm text-[var(--mute)]">
              No dust balances or active approvals found.
            </p>
            <div className="mt-2 flex gap-3 text-sm">
              <button
                type="button"
                onClick={() => {
                  dust.refresh();
                  approvals.refresh();
                }}
                className="inline-flex items-center gap-2 text-[var(--leaf)] underline-offset-4 hover:underline"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Rescan
              </button>
              <button
                type="button"
                onClick={() => setTab("activity")}
                className="inline-flex items-center gap-2 text-[var(--mute)] underline-offset-4 hover:underline"
              >
                <History className="h-3.5 w-3.5" /> Activity
              </button>
            </div>
          </section>
        ) : (
          <>
            <div className="mb-4 flex gap-1 rounded-xl bg-[var(--mist)] p-1 animate-fade-in-delay">
              {(
                [
                  ["dust", "Dust"],
                  ["approvals", "Approvals"],
                  ["activity", "Activity"],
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
                  {id === "activity" && activity.items.length > 0 && (
                    <span className="ml-1.5 opacity-70">
                      {activity.items.length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            {tab === "dust" && (
              <section className="flex flex-1 flex-col animate-slide-up">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-sm text-[var(--mute)]">
                      Select junk → approve each → one{" "}
                      <code className="font-mono text-xs">sweepTo()</code>
                    </p>
                    <label className="mt-2 flex items-center gap-2 text-xs text-[var(--mute)]">
                      Dust under
                      <input
                        type="range"
                        min={0.01}
                        max={10}
                        step={0.01}
                        value={dustThreshold}
                        onChange={(e) =>
                          setDustThreshold(Number(e.target.value))
                        }
                        className="w-28 accent-[var(--leaf)]"
                      />
                      <span className="font-mono text-[var(--ink)]">
                        {dustThreshold} token
                      </span>
                    </label>
                  </div>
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

                <ul className="mb-4 max-h-[36vh] space-y-1 overflow-y-auto rounded-xl border border-[var(--mist)] bg-white/60 p-2 backdrop-blur-sm">
                  {dust.scanning && dust.tokens.length === 0 && (
                    <li className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-[var(--mute)]">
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

                <div className="mb-3 flex gap-2">
                  <input
                    value={manualInput}
                    onChange={(e) => setManualInput(e.target.value)}
                    placeholder="Paste ERC-20 address to add"
                    className="min-w-0 flex-1 rounded-lg border border-[var(--mist)] bg-white/80 px-3 py-2 font-mono text-xs outline-none ring-[var(--leaf)] focus:ring-2"
                  />
                  <button
                    type="button"
                    onClick={() => void addManual()}
                    className="rounded-lg bg-[var(--mist)] px-3 py-2 text-sm font-medium transition-colors hover:bg-[var(--leaf)] hover:text-white"
                  >
                    Add
                  </button>
                </div>

                <div className="mb-4 rounded-xl border border-[var(--mist)] bg-white/50 p-3">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wide text-[var(--mute)]">
                    Destination
                  </p>
                  <div className="mb-2 flex gap-2">
                    {(
                      [
                        ["burn", "Burn / dead"],
                        ["custom", "Custom sink"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSinkMode(id)}
                        className={cn(
                          "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                          sinkMode === id
                            ? "bg-[var(--leaf)] text-[var(--broom)]"
                            : "bg-[var(--mist)] text-[var(--mute)] hover:text-[var(--ink)]",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  {sinkMode === "burn" ? (
                    <p className="font-mono text-[11px] text-[var(--mute)]">
                      {shortAddr(resolvedSink, 10, 8)}
                    </p>
                  ) : (
                    <input
                      value={customSink}
                      onChange={(e) => setCustomSink(e.target.value)}
                      placeholder="0x… treasury or burn address"
                      className="w-full rounded-lg border border-[var(--mist)] bg-white px-3 py-2 font-mono text-xs outline-none ring-[var(--leaf)] focus:ring-2"
                    />
                  )}
                </div>

                <div className="mt-auto space-y-2 border-t border-[var(--mist)] pt-4">
                  {(sweep.phase === "approving" ||
                    sweep.phase === "sweeping") && (
                    <p className="flex items-center gap-2 text-sm text-[var(--mute)]">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {sweep.phase === "approving"
                        ? `Approving ${sweep.progress.done}/${sweep.progress.total}…`
                        : "Sending sweepTo()…"}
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
                          activity.refresh();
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
                      sweep.phase === "sweeping" ||
                      (sinkMode === "custom" && !isAddress(customSink))
                    }
                    onClick={() =>
                      void sweep.runSweep(selectedTokens, resolvedSink)
                    }
                    className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--leaf)] px-4 py-3.5 font-display text-base font-bold text-[var(--broom)] transition enabled:hover:brightness-110 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <SweepMark className="h-6 w-6 transition group-hover:-rotate-6" />
                    Sweep {selectedTokens.length || ""} token
                    {selectedTokens.length === 1 ? "" : "s"}
                  </button>
                </div>
              </section>
            )}

            {tab === "approvals" && (
              <section className="flex flex-1 flex-col animate-slide-up">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-[var(--mute)]">
                    Select risky allowances → revoke in a batch
                  </p>
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={selectAllRevoke}
                      className="text-[var(--leaf)] hover:underline"
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      onClick={clearRevoke}
                      className="text-[var(--mute)] hover:underline"
                    >
                      Clear
                    </button>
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
                </div>

                {approvals.scanError && (
                  <p className="mb-2 text-xs text-[var(--danger)]">
                    {approvals.scanError}
                  </p>
                )}

                <ul className="mb-4 max-h-[46vh] space-y-1 overflow-y-auto rounded-xl border border-[var(--mist)] bg-white/60 p-2">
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
                  {approvals.approvals.map((row) => {
                    const key =
                      `${row.token}:${row.spender}`.toLowerCase();
                    const on = revokeSelected.has(key);
                    return (
                      <li key={key}>
                        <button
                          type="button"
                          onClick={() =>
                            toggleRevoke(row.token, row.spender)
                          }
                          className={cn(
                            "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                            on
                              ? "bg-[var(--broom)]/30"
                              : "hover:bg-[var(--mist)]/60",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-5 w-5 shrink-0 items-center justify-center rounded border-2",
                              on
                                ? "border-[var(--leaf)] bg-[var(--leaf)] text-white"
                                : "border-[var(--mist)]",
                            )}
                          >
                            {on && <Check className="h-3 w-3" />}
                          </span>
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
                              <span className="font-medium">
                                {row.symbol}
                              </span>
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
                            onClick={(e) => {
                              e.stopPropagation();
                              void revoke.revokeOne(row);
                            }}
                            className="shrink-0 rounded-lg border border-[var(--mist)] bg-white px-3 py-1.5 text-xs font-medium transition hover:border-[var(--danger)] hover:text-[var(--danger)] disabled:opacity-50"
                          >
                            Revoke
                          </button>
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {revoke.error && (
                  <p className="mb-2 text-sm text-[var(--danger)]">
                    {revoke.error}
                  </p>
                )}
                {revoke.busy && (
                  <p className="mb-2 flex items-center gap-2 text-sm text-[var(--mute)]">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Revoking {revoke.progress.done}/{revoke.progress.total}
                    {revoke.lastToken ? ` · ${revoke.lastToken}` : ""}
                  </p>
                )}
                {revoke.isSuccess && revoke.txHash && !revoke.busy && (
                  <p className="mb-2 text-sm text-[var(--leaf)]">
                    Revoke confirmed.{" "}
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

                <button
                  type="button"
                  disabled={
                    selectedApprovals.length === 0 || revoke.busy
                  }
                  onClick={() =>
                    void revoke.revokeMany(selectedApprovals)
                  }
                  className="mt-auto flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--ink)] px-4 py-3.5 font-display text-base font-bold text-[var(--broom)] transition enabled:hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ShieldOff className="h-5 w-5" />
                  Revoke {selectedApprovals.length || ""} selected
                </button>
              </section>
            )}

            {tab === "activity" && (
              <section className="flex flex-1 flex-col animate-slide-up">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm text-[var(--mute)]">
                    On-chain{" "}
                    <code className="font-mono text-xs">BatchSwept</code>{" "}
                    events for your wallet
                  </p>
                  <button
                    type="button"
                    onClick={() => activity.refresh()}
                    className="text-[var(--mute)] hover:text-[var(--ink)]"
                  >
                    <RefreshCw
                      className={cn(
                        "h-3.5 w-3.5",
                        activity.loading && "animate-spin",
                      )}
                    />
                  </button>
                </div>

                {!activity.deployed && (
                  <p className="text-sm text-[var(--danger)]">
                    Set NEXT_PUBLIC_MON_SWEEP_ADDRESS to load activity.
                  </p>
                )}

                {activity.error && (
                  <p className="mb-2 text-xs text-[var(--danger)]">
                    {activity.error}
                  </p>
                )}

                <ul className="space-y-1 rounded-xl border border-[var(--mist)] bg-white/60 p-2">
                  {activity.loading && activity.items.length === 0 && (
                    <li className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-[var(--mute)]">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                    </li>
                  )}
                  {!activity.loading && activity.items.length === 0 && (
                    <li className="px-3 py-10 text-center text-sm text-[var(--mute)]">
                      No sweeps yet — your first batch will show up here.
                    </li>
                  )}
                  {activity.items.map((item) => (
                    <li
                      key={item.txHash}
                      className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-[var(--mist)]/50"
                    >
                      <History className="h-4 w-4 shrink-0 text-[var(--leaf)]" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          Swept {item.succeeded.toString()} /{" "}
                          {item.attempted.toString()} tokens
                        </p>
                        <p className="font-mono text-[11px] text-[var(--mute)]">
                          block {item.blockNumber.toString()}
                        </p>
                      </div>
                      <a
                        href={`${EXPLORER_TX}${item.txHash}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[var(--leaf)] underline underline-offset-2"
                      >
                        Tx
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}

        <footer className="mt-8 text-center text-[11px] text-[var(--mute)]">
          Batch dust → sink · batch revoke · verified via{" "}
          <code className="font-mono">totalTokensSwept</code>
        </footer>
      </div>
    </div>
  );
}
