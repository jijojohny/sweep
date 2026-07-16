"use client";

import { useEffect, useMemo, useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { isAddress, getAddress, type Address } from "viem";
import {
  Check,
  History,
  Loader2,
  Lock,
  RefreshCw,
  ShieldOff,
  Sparkles,
  Trophy,
} from "lucide-react";
import { SweepMark } from "@/components/SweepMark";
import { NetworkGuard } from "@/components/NetworkGuard";
import { ShareProof } from "@/components/ShareProof";
import { useDustTokens } from "@/hooks/useDustTokens";
import { useApprovals } from "@/hooks/useApprovals";
import { useSweepFlow } from "@/hooks/useSweepFlow";
import { useRevokeFlow } from "@/hooks/useRevokeFlow";
import { useSweepActivity } from "@/hooks/useSweepActivity";
import { useLeaderboard } from "@/hooks/useLeaderboard";
import { useSweepPreview } from "@/hooks/useSweepPreview";
import { formatTokenAmount, shortAddr, cn } from "@/lib/utils";
import {
  BURN_SINK,
  EXPLORER_TX,
  EXPLORER_ADDR,
  MON_SWEEP_ADDRESS,
} from "@/lib/constants";

type Tab = "dust" | "approvals" | "activity" | "board";
type SinkMode = "burn" | "custom";

const TABS = [
  ["dust", "DUST"],
  ["approvals", "APPROVALS"],
  ["activity", "ACTIVITY"],
  ["board", "BOARD"],
] as const;

const TICKER =
  "SWEEP DUST // REVOKE RISK // ON-CHAIN PROOF // MONAD TESTNET // BATCH SWEEPTO // SPOTLESS WALLET // ";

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
  const [dustOnly, setDustOnly] = useState(false);
  const [lastBatchCount, setLastBatchCount] = useState(0);

  const dust = useDustTokens(dustThreshold);
  const approvals = useApprovals();
  const activity = useSweepActivity();
  const board = useLeaderboard();

  const sweep = useSweepFlow(() => {
    dust.refresh();
    activity.refresh();
    board.refresh();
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

  const visibleTokens = useMemo(
    () => (dustOnly ? dust.tokens.filter((t) => t.dust) : dust.tokens),
    [dust.tokens, dustOnly],
  );

  const selectedTokens = useMemo(
    () =>
      visibleTokens.filter((t) => selected.has(t.address.toLowerCase())),
    [visibleTokens, selected],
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

  const preview = useSweepPreview(
    selectedTokens,
    resolvedSink,
    isConnected && tab === "dust" && selectedTokens.length > 0,
  );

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
    setSelected(
      new Set(visibleTokens.map((t) => t.address.toLowerCase())),
    );
  };
  const clearSel = () => setSelected(new Set());
  const selectDustOnly = () => {
    setSelected(
      new Set(
        dust.tokens.filter((t) => t.dust).map((t) => t.address.toLowerCase()),
      ),
    );
  };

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

  const globalSwept =
    sweep.totalSwept !== undefined ? Number(sweep.totalSwept) : 0;
  const userSweptNum =
    sweep.userSwept !== undefined ? Number(sweep.userSwept) : 0;
  const sparkMax = Math.max(globalSwept, userSweptNum, 1);

  if (!booted) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--paper)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--leaf)]" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--paper)] text-[var(--ink)]">
      {/* Top bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--leaf)] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <SweepMark className="h-7 w-7 shrink-0" />
            <span className="font-display text-xl font-extrabold tracking-tight">
              SWEEP
            </span>
          </div>
          {isConnected && (
            <nav className="hidden items-center sm:flex">
              {TABS.map(([id, label], i) => (
                <span key={id} className="flex items-center">
                  {i > 0 && (
                    <span className="tech-label px-1 text-[var(--mute)]" aria-hidden>
                      |
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setTab(id)}
                    className={cn(
                      "tech-label px-2 py-1 transition-colors",
                      tab === id
                        ? "bg-[var(--leaf)] text-white"
                        : "text-[var(--mute)] hover:text-[var(--ink)]",
                    )}
                  >
                    {label}
                    {id === "dust" && dust.tokens.length > 0
                      ? ` ${dust.tokens.length}`
                      : ""}
                    {id === "approvals" && approvals.approvals.length > 0
                      ? ` ${approvals.approvals.length}`
                      : ""}
                    {id === "activity" && activity.items.length > 0
                      ? ` ${activity.items.length}`
                      : ""}
                    {id === "board" && board.rows.length > 0
                      ? ` ${board.rows.length}`
                      : ""}
                  </button>
                </span>
              ))}
            </nav>
          )}
        </div>
        <div className="[&_button]:rounded-none">
          <ConnectButton showBalance={false} chainStatus="icon" />
        </div>
      </header>

      {/* Main + rail */}
      <div className="flex flex-1 flex-col lg:flex-row">
        {/* Left content */}
        <main className="flex min-w-0 flex-1 flex-col border-b border-[var(--leaf)] px-4 py-6 sm:px-6 lg:border-b-0 lg:border-r">
          <NetworkGuard />

          {!isConnected ? (
            <section className="flex flex-1 flex-col justify-center gap-4 py-16 animate-fade-in">
              <p className="tech-label text-[var(--leaf)]">
                SYSLOG: [OK] SWEEP_MONAD_TESTNET
              </p>
              <h1 className="font-display text-5xl font-extrabold tracking-tight sm:text-6xl">
                SWEEP
              </h1>
              <p className="max-w-md text-sm text-[var(--mute)]">
                Batch dust to a sink. Revoke stale approvals. On-chain proof —
                not fake toasts.
              </p>
              <div className="mt-2 [&_button]:rounded-none">
                <ConnectButton />
              </div>
            </section>
          ) : allClean && tab !== "activity" && tab !== "board" ? (
            <section className="flex flex-1 flex-col items-start justify-center gap-3 py-20 animate-fade-in">
              <p className="tech-label text-[var(--leaf)]">
                SYSLOG: [OK] WALLET_CLEAN
              </p>
              <Sparkles className="h-8 w-8 text-[var(--leaf)]" />
              <p className="font-display text-3xl font-extrabold">
                Your wallet is spotless ✨
              </p>
              <p className="text-sm text-[var(--mute)]">
                No dust balances or active approvals found.
              </p>
              <div className="mt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    dust.refresh();
                    approvals.refresh();
                  }}
                  className="tech-label inline-flex items-center gap-2 border border-[var(--leaf)] px-3 py-2 text-[var(--ink)] hover:bg-[var(--mist)]"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> RESCAN
                </button>
                <button
                  type="button"
                  onClick={() => setTab("board")}
                  className="tech-label inline-flex items-center gap-2 text-[var(--mute)] underline-offset-4 hover:underline"
                >
                  <Trophy className="h-3.5 w-3.5" /> BOARD
                </button>
              </div>
            </section>
          ) : (
            <>
              {/* Mobile tabs */}
              <div className="mb-4 flex border border-[var(--leaf)] sm:hidden">
                {TABS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    className={cn(
                      "tech-label flex-1 px-1 py-2.5 text-center",
                      tab === id
                        ? "bg-[var(--leaf)] text-white"
                        : "bg-[var(--paper)] text-[var(--mute)]",
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <p className="mb-4 tech-label text-[var(--leaf)]">
                SYSLOG: [OK] SWEEP_MONAD_TESTNET
              </p>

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
                    <div className="flex flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setDustOnly((v) => !v)}
                        className={cn(
                          "tech-label border border-[var(--leaf)] px-2 py-1",
                          dustOnly
                            ? "bg-[var(--leaf)] text-white"
                            : "text-[var(--mute)] hover:bg-[var(--mist)]",
                        )}
                      >
                        Dust only
                      </button>
                      <button
                        type="button"
                        onClick={selectDustOnly}
                        className="tech-label text-[var(--leaf)] hover:underline"
                      >
                        Select dust
                      </button>
                      <button
                        type="button"
                        onClick={selectAll}
                        className="tech-label text-[var(--leaf)] hover:underline"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={clearSel}
                        className="tech-label text-[var(--mute)] hover:underline"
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

                  <ul className="mb-4 max-h-[36vh] space-y-0 overflow-y-auto border border-[var(--leaf)] bg-[var(--paper)]">
                    {dust.scanning && dust.tokens.length === 0 && (
                      <li className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-[var(--mute)]">
                        <Loader2 className="h-4 w-4 animate-spin" /> Scanning
                        wallet…
                      </li>
                    )}
                    {!dust.scanning && visibleTokens.length === 0 && (
                      <li className="px-3 py-8 text-center text-sm text-[var(--mute)]">
                        {dustOnly
                          ? "No dust under this threshold — raise the slider or turn off Dust only."
                          : "No ERC-20 balances found. Add a token address below."}
                      </li>
                    )}
                    {visibleTokens.map((t) => {
                      const key = t.address.toLowerCase();
                      const on = selected.has(key);
                      return (
                        <li key={key} className="border-b border-[var(--mist)] last:border-b-0">
                          <button
                            type="button"
                            onClick={() => toggle(t.address)}
                            className={cn(
                              "flex w-full items-center gap-3 border-l-2 px-3 py-2.5 text-left transition-colors",
                              on
                                ? "border-l-[var(--leaf)] bg-[var(--leaf)]/10"
                                : "border-l-transparent hover:bg-[var(--mist)]",
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center border transition-colors",
                                on
                                  ? "border-[var(--leaf)] bg-[var(--leaf)] text-white"
                                  : "border-[var(--mute)]",
                              )}
                            >
                              {on && <Check className="h-3 w-3" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-baseline gap-2">
                                <span className="font-medium">{t.symbol}</span>
                                {t.dust && (
                                  <span className="tech-label bg-[var(--mist)] px-1.5 py-0.5 text-[var(--leaf)]">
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
                      className="min-w-0 flex-1 border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 font-mono text-xs outline-none focus:bg-[var(--mist)]"
                    />
                    <button
                      type="button"
                      onClick={() => void addManual()}
                      className="tech-label border border-[var(--leaf)] bg-[var(--mist)] px-3 py-2 text-[var(--ink)] transition-colors hover:bg-[var(--leaf)] hover:text-white"
                    >
                      ADD
                    </button>
                  </div>

                  <div className="mb-4 border border-[var(--leaf)] bg-[var(--mist)] p-3">
                    <p className="mb-2 tech-label text-[var(--leaf)]">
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
                            "tech-label border border-[var(--leaf)] px-3 py-1.5 transition-colors",
                            sinkMode === id
                              ? "bg-[var(--leaf)] text-white"
                              : "bg-[var(--paper)] text-[var(--mute)] hover:text-[var(--ink)]",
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
                        className="w-full border border-[var(--leaf)] bg-[var(--paper)] px-3 py-2 font-mono text-xs outline-none focus:bg-white"
                      />
                    )}
                  </div>

                  <div className="mt-auto space-y-2 border-t border-[var(--leaf)] pt-4">
                    {selectedTokens.length > 0 &&
                      sweep.phase === "idle" && (
                        <p className="text-xs text-[var(--mute)]">
                          {preview.checking || preview.estimating ? (
                            <span className="inline-flex items-center gap-1">
                              <Loader2 className="h-3 w-3 animate-spin" />{" "}
                              Estimating…
                            </span>
                          ) : (
                            <>
                              {preview.needsApprove > 0
                                ? `${preview.needsApprove} approve(s) then `
                                : ""}
                              1 sweepTo
                              {preview.gasCostMon
                                ? ` · ~${Number(preview.gasCostMon).toPrecision(3)} MON gas (sweep tx)`
                                : ""}
                            </>
                          )}
                        </p>
                      )}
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
                      <ShareProof
                        txHash={sweep.txHash}
                        tokenCount={lastBatchCount || selectedTokens.length}
                        userSwept={sweep.userSwept}
                        totalSwept={sweep.totalSwept}
                        onDone={() => {
                          sweep.reset();
                          dust.refresh();
                          void sweep.refetchProof();
                          activity.refresh();
                          board.refresh();
                        }}
                      />
                    )}
                    {sweep.phase === "error" && sweep.error && (
                      <p className="text-sm text-[var(--danger)]">
                        {sweep.error}
                      </p>
                    )}
                    {sweep.phase !== "success" && (
                      <button
                        type="button"
                        disabled={
                          selectedTokens.length === 0 ||
                          sweep.phase === "approving" ||
                          sweep.phase === "sweeping" ||
                          (sinkMode === "custom" && !isAddress(customSink))
                        }
                        onClick={() => {
                          setLastBatchCount(selectedTokens.length);
                          void sweep.runSweep(selectedTokens, resolvedSink);
                        }}
                        className="tech-label flex w-full items-center justify-center gap-2 bg-[var(--leaf)] px-4 py-3.5 text-white transition enabled:hover:brightness-110 enabled:active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        SWEEP {selectedTokens.length || ""} TOKEN
                        {selectedTokens.length === 1 ? "" : "S"} →
                      </button>
                    )}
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
                        className="tech-label text-[var(--leaf)] hover:underline"
                      >
                        Select all
                      </button>
                      <button
                        type="button"
                        onClick={clearRevoke}
                        className="tech-label text-[var(--mute)] hover:underline"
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

                  <ul className="mb-4 max-h-[46vh] space-y-0 overflow-y-auto border border-[var(--leaf)] bg-[var(--paper)]">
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
                        <li key={key} className="border-b border-[var(--mist)] last:border-b-0">
                          <button
                            type="button"
                            onClick={() =>
                              toggleRevoke(row.token, row.spender)
                            }
                            className={cn(
                              "flex w-full items-center gap-3 border-l-2 px-3 py-2.5 text-left transition-colors",
                              on
                                ? "border-l-[var(--leaf)] bg-[var(--leaf)]/10"
                                : "border-l-transparent hover:bg-[var(--mist)]",
                            )}
                          >
                            <span
                              className={cn(
                                "flex h-5 w-5 shrink-0 items-center justify-center border",
                                on
                                  ? "border-[var(--leaf)] bg-[var(--leaf)] text-white"
                                  : "border-[var(--mute)]",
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
                                  <span className="tech-label bg-[var(--danger)]/10 px-1.5 py-0.5 text-[var(--danger)]">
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
                              className="tech-label shrink-0 border border-[var(--leaf)] bg-[var(--paper)] px-3 py-1.5 text-[var(--ink)] transition hover:border-[var(--danger)] hover:text-[var(--danger)] disabled:opacity-50"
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
                    className="tech-label mt-auto flex w-full items-center justify-center gap-2 border border-[var(--leaf)] bg-[var(--mist)] px-4 py-3.5 text-[var(--ink)] transition enabled:hover:bg-[var(--leaf)] enabled:hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ShieldOff className="h-4 w-4" />
                    REVOKE {selectedApprovals.length || ""} SELECTED →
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

                  <ul className="space-y-0 border border-[var(--leaf)] bg-[var(--paper)]">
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
                        className="flex items-center gap-3 border-b border-[var(--mist)] px-3 py-2.5 last:border-b-0 hover:bg-[var(--mist)]"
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
                          className="tech-label text-[var(--leaf)] underline underline-offset-2"
                        >
                          Tx
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {tab === "board" && (
                <section className="flex flex-1 flex-col animate-slide-up">
                  <div className="mb-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm text-[var(--mute)]">
                        Top cleaners by on-chain{" "}
                        <code className="font-mono text-xs">sweptByUser</code>
                      </p>
                      {board.totalOnChain !== undefined && (
                        <p className="mt-1 font-mono text-xs text-[var(--ink)]">
                          Global: {board.totalOnChain.toString()} tokens swept
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => board.refresh()}
                      className="text-[var(--mute)] hover:text-[var(--ink)]"
                    >
                      <RefreshCw
                        className={cn(
                          "h-3.5 w-3.5",
                          board.loading && "animate-spin",
                        )}
                      />
                    </button>
                  </div>

                  {!board.deployed && (
                    <p className="text-sm text-[var(--danger)]">
                      Set NEXT_PUBLIC_MON_SWEEP_ADDRESS to load the board.
                    </p>
                  )}
                  {board.error && (
                    <p className="mb-2 text-xs text-[var(--danger)]">
                      {board.error}
                    </p>
                  )}

                  <ul className="space-y-0 border border-[var(--leaf)] bg-[var(--paper)]">
                    {board.loading && board.rows.length === 0 && (
                      <li className="flex items-center justify-center gap-2 px-3 py-8 text-sm text-[var(--mute)]">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                      </li>
                    )}
                    {!board.loading && board.rows.length === 0 && (
                      <li className="px-3 py-10 text-center text-sm text-[var(--mute)]">
                        No sweepers yet — be first on the board.
                      </li>
                    )}
                    {board.rows.map((row, i) => {
                      const isYou =
                        address &&
                        row.user.toLowerCase() === address.toLowerCase();
                      return (
                        <li
                          key={row.user}
                          className={cn(
                            "flex items-center gap-3 border-b border-[var(--mist)] px-3 py-2.5 last:border-b-0",
                            isYou
                              ? "bg-[var(--leaf)]/10"
                              : "hover:bg-[var(--mist)]",
                          )}
                        >
                          <span className="w-6 font-mono text-sm text-[var(--mute)]">
                            {i + 1}
                          </span>
                          <Trophy
                            className={cn(
                              "h-4 w-4 shrink-0",
                              i === 0
                                ? "text-[var(--leaf)]"
                                : "text-[var(--mute)]",
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-mono text-sm">
                              {shortAddr(row.user)}
                              {isYou && (
                                <span className="ml-2 tech-label text-[var(--leaf)]">
                                  you
                                </span>
                              )}
                            </p>
                          </div>
                          <span className="font-mono text-sm font-medium tabular-nums">
                            {row.swept.toString()}
                          </span>
                          <a
                            href={`${EXPLORER_ADDR}${row.user}`}
                            target="_blank"
                            rel="noreferrer"
                            className="tech-label text-[var(--leaf)] underline"
                          >
                            View
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          )}
        </main>

        {/* Right rail */}
        <aside className="flex w-full flex-col gap-4 border-b border-[var(--leaf)] bg-[var(--paper)] p-4 lg:w-[320px] lg:shrink-0 lg:border-b-0">
          {/* Purple block */}
          <div className="bg-[var(--leaf)] p-5 text-white">
            <div className="mb-4 flex items-start justify-between">
              <div className="flex h-10 w-10 items-center justify-center border border-white/40 bg-black/20">
                <Lock className="h-5 w-5" strokeWidth={1.75} />
              </div>
              <span className="tech-label text-white/80">PRTCL</span>
            </div>
            <p className="font-display text-2xl font-extrabold tracking-tight">
              SWEEP
            </p>
            <p className="mt-1 text-xs text-white/75">
              Dust &amp; approvals · Monad Testnet
            </p>
            <div className="mt-5">
              {isConnected ? (
                <div className="border border-white bg-white px-3 py-2.5 text-center [&_button]:w-full [&_button]:justify-center">
                  <ConnectButton showBalance={false} chainStatus="none" />
                </div>
              ) : (
                <div className="border border-white bg-white text-[var(--ink)] [&_button]:w-full [&_button]:justify-center [&_button]:rounded-none">
                  <div className="tech-label px-3 pt-2 text-center text-[var(--leaf)]">
                    GET STARTED
                  </div>
                  <div className="px-2 pb-2">
                    <ConnectButton />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Tokens swept counter */}
          <div className="border border-[var(--leaf)] bg-[var(--paper)] p-4">
            <p className="tech-label text-[var(--leaf)]">Tokens swept</p>
            <p className="mt-2 font-mono text-4xl font-bold tabular-nums tracking-tight">
              {sweep.totalSwept !== undefined
                ? sweep.totalSwept.toString()
                : "—"}
            </p>
            <div className="mt-3 flex justify-between font-mono text-[11px] text-[var(--mute)]">
              <span>
                yours{" "}
                <strong className="text-[var(--ink)]">
                  {address
                    ? sweep.userSwept !== undefined
                      ? sweep.userSwept.toString()
                      : "0"
                    : "—"}
                </strong>
              </span>
              <span>
                global{" "}
                <strong className="text-[var(--ink)]">
                  {sweep.totalSwept !== undefined
                    ? sweep.totalSwept.toString()
                    : "—"}
                </strong>
              </span>
            </div>
            <div className="mt-3 flex h-2 gap-0.5">
              <div
                className="bg-[var(--leaf)] transition-all"
                style={{
                  width: `${Math.min(100, (userSweptNum / sparkMax) * 100)}%`,
                  minWidth: userSweptNum > 0 ? 4 : 0,
                }}
              />
              <div
                className="bg-[var(--mist)] transition-all"
                style={{
                  width: `${Math.min(100, ((globalSwept - userSweptNum) / sparkMax) * 100)}%`,
                  minWidth: 4,
                }}
              />
            </div>
            {MON_SWEEP_ADDRESS ===
              "0x0000000000000000000000000000000000000000" && (
              <p className="mt-3 text-[10px] text-[var(--danger)]">
                Deploy MonSweep &amp; set NEXT_PUBLIC_MON_SWEEP_ADDRESS
              </p>
            )}
          </div>

          {/* Contract / sink */}
          <div className="border border-[var(--leaf)] bg-[var(--mist)] p-4">
            <p className="tech-label text-[var(--leaf)]">Contract</p>
            <a
              href={
                MON_SWEEP_ADDRESS !==
                "0x0000000000000000000000000000000000000000"
                  ? `${EXPLORER_ADDR}${MON_SWEEP_ADDRESS}`
                  : undefined
              }
              target="_blank"
              rel="noreferrer"
              className="mt-2 block truncate font-mono text-xs text-[var(--ink)] underline-offset-2 hover:underline"
            >
              {shortAddr(MON_SWEEP_ADDRESS, 8, 6)}
            </a>
            <p className="mt-4 tech-label text-[var(--leaf)]">Sink</p>
            <p className="mt-2 truncate font-mono text-xs text-[var(--mute)]">
              {shortAddr(resolvedSink, 8, 6)}
            </p>
          </div>
        </aside>
      </div>

      {/* Ticker */}
      <div className="overflow-hidden border-t border-[var(--leaf)] bg-[var(--leaf)] py-2 text-white">
        <div className="animate-ticker flex w-max whitespace-nowrap">
          <span className="tech-label px-4">{TICKER}</span>
          <span className="tech-label px-4" aria-hidden>
            {TICKER}
          </span>
        </div>
      </div>
    </div>
  );
}
