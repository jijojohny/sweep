import { NextRequest, NextResponse } from "next/server";
import { isAddress, getAddress } from "viem";

type TxRow = {
  contractAddress?: string;
  tokenName?: string;
  tokenSymbol?: string;
  tokenDecimal?: string;
};

/**
 * Discover ERC-20 contracts the wallet has interacted with via Monadscan
 * (Etherscan-compatible tokentx). Balances are fetched client-side.
 */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address");
  if (!address || !isAddress(address)) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }

  const checksummed = getAddress(address);
  const apiKey = process.env.MONADSCAN_API_KEY || "";
  const base = "https://api-testnet.monadscan.com/api";
  const url = new URL(base);
  url.searchParams.set("module", "account");
  url.searchParams.set("action", "tokentx");
  url.searchParams.set("address", checksummed);
  url.searchParams.set("page", "1");
  url.searchParams.set("offset", "200");
  url.searchParams.set("sort", "desc");
  if (apiKey) url.searchParams.set("apikey", apiKey);

  try {
    const res = await fetch(url.toString(), {
      next: { revalidate: 30 },
      headers: { Accept: "application/json" },
    });
    const data = (await res.json()) as {
      status?: string;
      message?: string;
      result?: TxRow[] | string;
    };

    const rows = Array.isArray(data.result) ? data.result : [];
    const map = new Map<
      string,
      { address: string; name: string; symbol: string; decimals: number }
    >();

    for (const row of rows) {
      const raw = row.contractAddress;
      if (!raw || !isAddress(raw)) continue;
      const addr = getAddress(raw);
      if (map.has(addr)) continue;
      const decimals = Number.parseInt(row.tokenDecimal || "18", 10);
      map.set(addr, {
        address: addr,
        name: row.tokenName || "Unknown",
        symbol: row.tokenSymbol || "???",
        decimals: Number.isFinite(decimals) ? decimals : 18,
      });
    }

    return NextResponse.json({ tokens: [...map.values()] });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Scan failed";
    return NextResponse.json({ error: message, tokens: [] }, { status: 502 });
  }
}
