import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { formatUnits } from "viem";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function shortAddr(addr?: string, left = 6, right = 4) {
  if (!addr) return "";
  return `${addr.slice(0, left)}…${addr.slice(-right)}`;
}

export function formatTokenAmount(raw: bigint, decimals: number) {
  const n = Number(formatUnits(raw, decimals));
  if (!Number.isFinite(n)) return "0";
  if (n === 0) return "0";
  if (n < 0.0001) return "<0.0001";
  if (n < 1) return n.toPrecision(3);
  if (n < 1000) return n.toFixed(3).replace(/\.?0+$/, "");
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

export function isLikelyDust(raw: bigint, decimals: number) {
  // Pre-select if balance < 1 whole token
  const one = 10n ** BigInt(decimals);
  return raw > 0n && raw < one;
}

export function isUnlimited(amount: bigint) {
  // Consider top bit of uint256 or extremely large as unlimited
  return amount >= 2n ** 200n;
}
