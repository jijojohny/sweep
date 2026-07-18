"use client";

import { useEffect, useState } from "react";

export type SweepPrefs = {
  dustThreshold: number;
  dustOnly: boolean;
  sinkMode: "burn" | "custom";
  customSink: string;
  sweepMode: "burn" | "swap" | "permit2";
};

const KEY = "sweep.prefs.v1";

const defaults: SweepPrefs = {
  dustThreshold: 1,
  dustOnly: false,
  sinkMode: "burn",
  customSink: "",
  sweepMode: "burn",
};

function readPrefs(): SweepPrefs {
  if (typeof window === "undefined") return defaults;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SweepPrefs>;
    return { ...defaults, ...parsed };
  } catch {
    return defaults;
  }
}

export function useSweepPrefs() {
  const [prefs, setPrefs] = useState<SweepPrefs>(defaults);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Defer to avoid sync setState-in-effect lint noise while still hydrating.
    queueMicrotask(() => {
      setPrefs(readPrefs());
      setReady(true);
    });
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
  }, [prefs, ready]);

  return { prefs, setPrefs, ready };
}
