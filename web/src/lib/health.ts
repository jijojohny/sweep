import type { DustToken } from "@/hooks/useDustTokens";
import type { ApprovalRow } from "@/hooks/useApprovals";
import { formatTokenAmount, isUnlimited } from "@/lib/utils";

export type HealthScore = {
  score: number; // 0–100
  grade: "A" | "B" | "C" | "D" | "F";
  label: string;
  dustCount: number;
  unlimitedCount: number;
  approvalCount: number;
};

export function computeHealthScore(
  tokens: DustToken[],
  approvals: ApprovalRow[],
): HealthScore {
  const dustCount = tokens.filter((t) => t.dust).length;
  const unlimitedCount = approvals.filter((a) => a.unlimited || isUnlimited(a.allowance)).length;
  const approvalCount = approvals.length;

  let score = 100;
  score -= Math.min(40, dustCount * 8);
  score -= Math.min(45, unlimitedCount * 15);
  score -= Math.min(15, Math.max(0, approvalCount - unlimitedCount) * 3);
  score = Math.max(0, Math.min(100, score));

  let grade: HealthScore["grade"];
  let label: string;
  if (score >= 90) {
    grade = "A";
    label = "Spotless";
  } else if (score >= 75) {
    grade = "B";
    label = "Mostly clean";
  } else if (score >= 55) {
    grade = "C";
    label = "Needs a sweep";
  } else if (score >= 35) {
    grade = "D";
    label = "Risky clutter";
  } else {
    grade = "F";
    label = "Critical mess";
  }

  return {
    score,
    grade,
    label,
    dustCount,
    unlimitedCount,
    approvalCount,
  };
}

function csvEscape(value: string) {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function dustToCsv(tokens: DustToken[]) {
  const header = ["symbol", "name", "address", "balance", "decimals", "dust"];
  const rows = tokens.map((t) =>
    [
      t.symbol,
      t.name,
      t.address,
      formatTokenAmount(t.balance, t.decimals),
      String(t.decimals),
      t.dust ? "yes" : "no",
    ]
      .map(csvEscape)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function approvalsToCsv(approvals: ApprovalRow[]) {
  const header = [
    "symbol",
    "token",
    "spender",
    "unlimited",
    "allowance_raw",
  ];
  const rows = approvals.map((a) =>
    [
      a.symbol,
      a.token,
      a.spender,
      a.unlimited ? "yes" : "no",
      a.allowance.toString(),
    ]
      .map(csvEscape)
      .join(","),
  );
  return [header.join(","), ...rows].join("\n");
}

export function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
