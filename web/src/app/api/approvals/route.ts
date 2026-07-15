import { NextRequest, NextResponse } from "next/server";
import {
  isAddress,
  getAddress,
  createPublicClient,
  http,
  parseAbiItem,
  type Address,
} from "viem";
import { monadTestnet } from "@/lib/chains";

const approvalEvent = parseAbiItem(
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
);

/**
 * Find recent Approval logs for the wallet, then return unique (token, spender) pairs.
 * Current allowance is read client-side so revoke UI stays fresh after writes.
 */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address");
  if (!address || !isAddress(address)) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }

  const owner = getAddress(address);
  const client = createPublicClient({
    chain: monadTestnet,
    transport: http("https://testnet-rpc.monad.xyz"),
  });

  try {
    const latest = await client.getBlockNumber();
    // ~lookback window; Monad is fast — scan a chunk of recent history
    const fromBlock = latest > 50_000n ? latest - 50_000n : 0n;

    const logs = await client.getLogs({
      event: approvalEvent,
      args: { owner: owner as Address },
      fromBlock,
      toBlock: latest,
    });

    const pairs = new Map<string, { token: Address; spender: Address }>();
    for (const log of logs) {
      if (!log.address || !log.args.spender) continue;
      const token = getAddress(log.address);
      const spender = getAddress(log.args.spender);
      const key = `${token}:${spender}`;
      pairs.set(key, { token, spender });
    }

    return NextResponse.json({
      approvals: [...pairs.values()],
      scannedFrom: fromBlock.toString(),
      scannedTo: latest.toString(),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Approval scan failed";
    return NextResponse.json(
      { error: message, approvals: [] },
      { status: 502 },
    );
  }
}
