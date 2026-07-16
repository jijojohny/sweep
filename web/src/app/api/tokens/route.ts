import { NextRequest, NextResponse } from "next/server";
import { getAddress, isAddress } from "viem";
import { discoverTokens } from "@/lib/tokenDiscovery";

/**
 * Discover ERC-20 contracts for a wallet.
 * Primary: Etherscan API V2 (chainid 10143). Fallback: RPC Transfer log scan.
 */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address");
  if (!address || !isAddress(address)) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }

  try {
    const checksummed = getAddress(address);
    const { tokens, source, warning } = await discoverTokens(checksummed);
    return NextResponse.json({ tokens, source, warning });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Scan failed";
    return NextResponse.json({ error: message, tokens: [] }, { status: 502 });
  }
}
