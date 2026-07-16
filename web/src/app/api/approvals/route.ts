import { NextRequest, NextResponse } from "next/server";
import {
  isAddress,
  getAddress,
  parseAbiItem,
  type Address,
} from "viem";
import { erc20Abi } from "@/lib/abis";
import { MON_SWEEP_ADDRESS } from "@/lib/constants";
import { getServerClient } from "@/lib/tokenDiscovery";
import { getLogsChunked } from "@/lib/rpcLogs";

const approvalEvent = parseAbiItem(
  "event Approval(address indexed owner, address indexed spender, uint256 value)",
);

const LOG_LOOKBACK = 8_000n;

function pinnedTokenAddresses(): Address[] {
  const raw = process.env.DEMO_TOKEN_ADDRESSES || "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => isAddress(s))
    .map((s) => getAddress(s));
}

/**
 * Find Approval events + live allowances on pinned demo tokens.
 * Uses chunked eth_getLogs (Monad RPC max ~100 blocks/request).
 */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address");
  if (!address || !isAddress(address)) {
    return NextResponse.json({ error: "Invalid address" }, { status: 400 });
  }

  const owner = getAddress(address);
  const client = getServerClient();

  try {
    const latest = await client.getBlockNumber();
    const fromBlock = latest > LOG_LOOKBACK ? latest - LOG_LOOKBACK : 0n;

    const logs = await getLogsChunked(client, {
      event: approvalEvent,
      args: { owner: owner as Address },
      fromBlock,
      toBlock: latest,
    });

    const pairs = new Map<string, { token: Address; spender: Address }>();
    for (const log of logs) {
      if (!log.address || !("args" in log)) continue;
      const spender = (log.args as { spender?: Address })?.spender;
      if (!spender) continue;
      const token = getAddress(log.address);
      const spenderAddr = getAddress(spender);
      pairs.set(`${token}:${spenderAddr}`, { token, spender: spenderAddr });
    }

    // Also check allowances on demo tokens → MonSweep (post-approve sweep flow)
    const monSweepDeployed =
      MON_SWEEP_ADDRESS !==
      "0x0000000000000000000000000000000000000000";

    if (monSweepDeployed) {
      for (const token of pinnedTokenAddresses()) {
        try {
          const allowance = await client.readContract({
            address: token,
            abi: erc20Abi,
            functionName: "allowance",
            args: [owner, MON_SWEEP_ADDRESS],
          });
          if (allowance > 0n) {
            pairs.set(`${token}:${MON_SWEEP_ADDRESS}`, {
              token,
              spender: MON_SWEEP_ADDRESS,
            });
          }
        } catch {
          // skip unreadable tokens
        }
      }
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
