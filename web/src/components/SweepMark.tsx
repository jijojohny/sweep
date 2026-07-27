"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

type Props = {
  className?: string;
  /** Decorative by default; set false for meaningful logo (e.g. header). */
  decorative?: boolean;
};

/** Brand mark — generated Sweep × Monad logo. */
export function SweepMark({ className = "", decorative = true }: Props) {
  return (
    <Image
      src="/sweep-logo.png"
      alt={decorative ? "" : "Sweep"}
      width={256}
      height={256}
      priority
      sizes="(max-width: 640px) 48px, 128px"
      className={cn("h-auto w-auto max-w-full object-contain", className)}
      aria-hidden={decorative || undefined}
    />
  );
}
