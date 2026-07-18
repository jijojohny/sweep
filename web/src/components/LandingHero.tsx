"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { SweepMark } from "@/components/SweepMark";

/** First viewport: brand-first, one job — connect. */
export function LandingHero() {
  return (
    <section className="relative flex min-h-[70vh] flex-1 flex-col justify-center overflow-hidden py-16 sm:min-h-[75vh]">
      {/* Geometric brand plane */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[42%] border-l border-[var(--leaf)] bg-[var(--leaf)] sm:block"
      >
        <div className="absolute inset-0 opacity-[0.15]"
          style={{
            backgroundImage:
              "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />
        <div className="absolute bottom-10 left-8 right-8">
          <SweepMark className="h-28 w-28 text-white opacity-90 animate-hero-mark" />
        </div>
      </div>

      <div className="relative z-10 max-w-xl animate-fade-in">
        <p className="tech-label text-[var(--leaf)] stagger-1 animate-slide-up">
          SYSLOG: [OK] READY
        </p>
        <h1 className="mt-3 font-display text-6xl font-extrabold tracking-tight sm:text-7xl stagger-2 animate-slide-up">
          SWEEP
        </h1>
        <p className="mt-4 max-w-sm text-base leading-relaxed text-[var(--mute)] stagger-3 animate-slide-up">
          Batch dust to a sink. Revoke stale approvals. On-chain proof — not
          fake toasts.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4 stagger-3 animate-slide-up">
          <div className="[&_button]:rounded-none [&_button]:min-h-11">
            <ConnectButton label="CONNECT WALLET" />
          </div>
          <p className="tech-label text-[var(--mute)]">
            Monad · Sepolia
          </p>
        </div>
      </div>

      {/* Mobile brand mark */}
      <div className="mt-12 sm:hidden">
        <div className="inline-flex border border-[var(--leaf)] bg-[var(--leaf)] p-6">
          <SweepMark className="h-16 w-16 text-white" />
        </div>
      </div>
    </section>
  );
}
