"use client";

import { cn } from "@/lib/utils";
import type { HealthScore } from "@/lib/health";

export function HealthBadge({ health }: { health: HealthScore }) {
  return (
    <div className="border border-[var(--leaf)] bg-[var(--paper)] p-4">
      <p className="tech-label text-[var(--leaf)]">WALLET_HEALTH.EXE</p>
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p
            className={cn(
              "font-display text-4xl font-extrabold tracking-tight",
              health.score >= 75
                ? "text-[var(--leaf)]"
                : health.score >= 55
                  ? "text-[var(--ink)]"
                  : "text-[var(--danger)]",
            )}
          >
            {health.grade}
          </p>
          <p className="tech-label mt-1 text-[var(--mute)]">{health.label}</p>
        </div>
        <div className="text-right">
          <p className="font-mono text-2xl font-medium tabular-nums">
            {health.score}
          </p>
          <p className="tech-label text-[var(--mute)]">/ 100</p>
        </div>
      </div>
      <div className="mt-3 h-1.5 w-full bg-[var(--mist)]">
        <div
          className={cn(
            "h-full transition-all",
            health.score >= 75
              ? "bg-[var(--leaf)]"
              : health.score >= 55
                ? "bg-[var(--ink)]"
                : "bg-[var(--danger)]",
          )}
          style={{ width: `${health.score}%` }}
        />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[10px] text-[var(--mute)]">
        <span>DUST {health.dustCount}</span>
        <span>APPR {health.approvalCount}</span>
        <span className={health.unlimitedCount ? "text-[var(--danger)]" : ""}>
          UNLIM {health.unlimitedCount}
        </span>
      </div>
    </div>
  );
}

export function SweepStepper({
  phase,
  progress,
  skippedApproves,
  currentSymbol,
}: {
  phase: string;
  progress: { done: number; total: number };
  skippedApproves?: number;
  currentSymbol?: string | null;
}) {
  const steps = [
    { id: "approve", label: "APPROVE" },
    { id: "sweep", label: "SWEEP" },
    { id: "done", label: "PROOF" },
  ] as const;

  const active =
    phase === "approving" || phase === "signing"
      ? 0
      : phase === "sweeping"
        ? 1
        : phase === "success"
          ? 2
          : -1;

  if (phase === "idle" || phase === "error") return null;

  return (
    <div className="border border-[var(--leaf)] bg-[var(--mist)] px-3 py-2">
      <div className="flex items-center gap-2">
        {steps.map((s, i) => (
          <div key={s.id} className="flex flex-1 items-center gap-2">
            <span
              className={cn(
                "tech-label flex h-6 w-6 items-center justify-center border",
                i <= active
                  ? "border-[var(--leaf)] bg-[var(--leaf)] text-[var(--broom)]"
                  : "border-[var(--leaf)]/40 text-[var(--mute)]",
              )}
            >
              {i + 1}
            </span>
            <span
              className={cn(
                "tech-label hidden sm:inline",
                i <= active ? "text-[var(--ink)]" : "text-[var(--mute)]",
              )}
            >
              {s.label}
            </span>
            {i < steps.length - 1 && (
              <span className="h-px flex-1 bg-[var(--leaf)]/30" />
            )}
          </div>
        ))}
      </div>
      {phase === "approving" && (
        <p className="tech-label mt-2 text-[var(--mute)]">
          {progress.done}/{progress.total}
          {currentSymbol ? ` · ${currentSymbol}` : ""}
          {skippedApproves
            ? ` · ${skippedApproves} already approved`
            : ""}
        </p>
      )}
      {phase === "sweeping" && (
        <p className="tech-label mt-2 text-[var(--mute)]">
          Confirm sweepTo() in your wallet…
        </p>
      )}
    </div>
  );
}
