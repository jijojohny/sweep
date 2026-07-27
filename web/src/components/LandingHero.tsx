"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";
import { SweepMark } from "@/components/SweepMark";

/** First viewport: brand-first, one job — connect. */
export function LandingHero() {
  return (
    <section className="relative flex min-h-0 flex-1 flex-col justify-center overflow-hidden py-10 sm:py-16 lg:min-h-[70vh]">
      {/* Geometric brand plane — tablet+ */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[38%] border-l border-[var(--leaf)] bg-[var(--leaf)] md:block lg:w-[42%]"
      >
        <div
          className="absolute inset-0 opacity-[0.15]"
          style={{
            backgroundImage:
              "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "20px 20px",
          }}
        />
        <div className="absolute bottom-8 left-6 right-6 lg:bottom-10 lg:left-8 lg:right-8">
          <SweepMark className="h-24 w-24 animate-hero-mark border border-white/30 bg-white shadow-sm lg:h-32 lg:w-32" />
        </div>
      </div>

      <div className="relative z-10 w-full max-w-xl animate-fade-in pr-0 md:pr-[40%]">
        <p className="tech-label text-[var(--leaf)] stagger-1 animate-slide-up">
          SYSLOG: [OK] READY
        </p>
        <h1 className="mt-3 font-display text-5xl font-extrabold tracking-tight xs:text-6xl sm:text-6xl lg:text-7xl stagger-2 animate-slide-up">
          SWEEP
        </h1>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--mute)] sm:text-base stagger-3 animate-slide-up">
          Batch dust to a sink. Revoke stale approvals. On-chain proof — not
          fake toasts.
        </p>
        <div className="mt-6 flex flex-col items-stretch gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 stagger-3 animate-slide-up">
          <div className="w-full sm:w-auto [&_button]:min-h-11 [&_button]:w-full [&_button]:rounded-none sm:[&_button]:w-auto">
            <ConnectButton label="CONNECT WALLET" />
          </div>
          <p className="tech-label text-center text-[var(--mute)] sm:text-left">
            Monad · Sepolia
          </p>
        </div>

        {/* Mobile / small tablet brand mark */}
        <div className="mt-10 md:hidden">
          <div className="inline-flex border border-[var(--leaf)] bg-white p-2.5 sm:p-3">
            <SweepMark
              className="h-16 w-16 sm:h-20 sm:w-20"
              decorative={false}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
