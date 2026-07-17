"use client";

import { useEffect, useState } from "react";

export type SweepPrefs = {
  dustThreshold: number;
  dustOnly: boolean;
  sinkMode: "burn" | "custom";
  customSink: string;
};

const KEY = "sweep.prefs.v1";

const defaults: SweepPrefs = {
  dustThreshold: 1,
  dustOnly: false,
  sinkMode: "burn",
  customSink: "",
};

export function useSweepPrefs() {
  const [prefs, setPrefs] = useState<SweepPrefs>(defaults);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SweepPrefs>;
        setPrefs({ ...defaults, ...parsed });
      }
    } catch {
      // ignore
    }
    setReady(true);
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
