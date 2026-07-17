import {
  createPublicClient,
  getAddress,
  http,
  isAddress,
  parseAbiItem,
  type Address,
} from "viem";
import { monadTestnet } from "@/lib/chains";
import { getLogsChunked } from "@/lib/rpcLogs";

export type DiscoveredToken = {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
};

const transferEvent = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 value)",
);

const erc20MetaAbi = [
  {
    type: "function",
    name: "name",
    inputs: [],
    outputs: [{ type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "symbol",
    inputs: [],
    outputs: [{ type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
] as const;

/** Monad RPC limits eth_getLogs to ~100 blocks per request. */
const LOG_LOOKBACK = 8_000n;

export function getServerClient() {
  return createPublicClient({
    chain: monadTestnet,
    transport: http("https://testnet-rpc.monad.xyz"),
  });
}

function pinnedAddresses(): Address[] {
  const raw = process.env.DEMO_TOKEN_ADDRESSES || "";
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => isAddress(s))
    .map((s) => getAddress(s));
}

async function readTokenMeta(
  client: ReturnType<typeof getServerClient>,
  addr: Address,
): Promise<DiscoveredToken | null> {
  try {
    const [name, symbol, decimals] = await Promise.all([
      client.readContract({
        address: addr,
        abi: erc20MetaAbi,
        functionName: "name",
      }),
      client.readContract({
        address: addr,
        abi: erc20MetaAbi,
        functionName: "symbol",
      }),
      client.readContract({
        address: addr,
        abi: erc20MetaAbi,
        functionName: "decimals",
      }),
    ]);
    return {
      address: addr,
      name: String(name),
      symbol: String(symbol),
      decimals: Number(decimals),
    };
  } catch {
    return null;
  }
}

/** Always check pinned demo tokens + any with non-zero balance. */
async function fetchPinnedTokens(
  address: Address,
): Promise<DiscoveredToken[]> {
  const pinned = pinnedAddresses();
  if (!pinned.length) return [];

  const client = getServerClient();
  const tokens: DiscoveredToken[] = [];

  for (const addr of pinned) {
    const meta = await readTokenMeta(client, addr);
    if (!meta) continue;
    const balance = await client.readContract({
      address: addr,
      abi: erc20MetaAbi,
      functionName: "balanceOf",
      args: [address],
    });
    if (balance > 0n) tokens.push(meta);
  }

  return tokens;
}

/** Etherscan API V2 — Monad testnet is chainid 10143. */
export async function fetchIndexerTokens(
  address: Address,
): Promise<{ tokens: DiscoveredToken[]; error?: string }> {
  const apiKey =
    process.env.ETHERSCAN_API_KEY || process.env.MONADSCAN_API_KEY || "";
  if (!apiKey) {
    return { tokens: [], error: "No ETHERSCAN_API_KEY configured" };
  }

  const url = new URL("https://api.etherscan.io/v2/api");
  url.searchParams.set("chainid", "10143");
  url.searchParams.set("module", "account");
  url.searchParams.set("action", "tokentx");
  url.searchParams.set("address", address);
  url.searchParams.set("page", "1");
  url.searchParams.set("offset", "200");
  url.searchParams.set("sort", "desc");
  url.searchParams.set("apikey", apiKey);

  const res = await fetch(url.toString(), {
    next: { revalidate: 30 },
    headers: { Accept: "application/json" },
  });
  const data = (await res.json()) as {
    status?: string;
    message?: string;
    result?: Array<{
      contractAddress?: string;
      tokenName?: string;
      tokenSymbol?: string;
      tokenDecimal?: string;
    }> | string;
  };

  if (data.status === "0" || !Array.isArray(data.result)) {
    const msg =
      typeof data.result === "string"
        ? data.result
        : data.message || "Indexer returned no token transfers";
    return { tokens: [], error: msg };
  }

  const map = new Map<string, DiscoveredToken>();
  for (const row of data.result) {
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

  return { tokens: [...map.values()] };
}

async function getTransferLogsInChunks(
  client: ReturnType<typeof getServerClient>,
  address: Address,
  fromBlock: bigint,
  toBlock: bigint,
) {
  const [incoming, outgoing] = await Promise.all([
    getLogsChunked(client, {
      event: transferEvent,
      args: { to: address },
      fromBlock,
      toBlock,
    }),
    getLogsChunked(client, {
      event: transferEvent,
      args: { from: address },
      fromBlock,
      toBlock,
    }),
  ]);
  return [...incoming, ...outgoing];
}

/** Scan recent ERC-20 Transfer logs (chunked for Monad RPC limits). */
export async function fetchRpcTokens(
  address: Address,
): Promise<DiscoveredToken[]> {
  const client = getServerClient();
  const latest = await client.getBlockNumber();
  const fromBlock =
    latest > LOG_LOOKBACK ? latest - LOG_LOOKBACK : 0n;

  let logs: Awaited<ReturnType<typeof client.getLogs>> = [];
  try {
    logs = await getTransferLogsInChunks(client, address, fromBlock, latest);
  } catch {
    return [];
  }

  const addrs = new Set<string>();
  for (const log of logs) {
    if (log.address) addrs.add(getAddress(log.address));
  }

  const tokens: DiscoveredToken[] = [];
  for (const addr of addrs) {
    const meta = await readTokenMeta(client, addr as Address);
    if (meta) tokens.push(meta);
  }

  return tokens;
}

function mergeTokens(...lists: DiscoveredToken[][]): DiscoveredToken[] {
  const map = new Map<string, DiscoveredToken>();
  for (const list of lists) {
    for (const t of list) {
      if (t?.address) map.set(t.address.toLowerCase(), t);
    }
  }
  return [...map.values()];
}

export async function discoverTokens(address: Address) {
  const [pinned, indexer] = await Promise.all([
    fetchPinnedTokens(address),
    fetchIndexerTokens(address),
  ]);

  let rpcTokens: DiscoveredToken[] = [];
  if (pinned.length === 0 && indexer.tokens.length === 0) {
    rpcTokens = await fetchRpcTokens(address);
  }

  const tokens = mergeTokens(pinned, indexer.tokens, rpcTokens);
  const source =
    indexer.tokens.length > 0
      ? ("indexer" as const)
      : pinned.length > 0
        ? ("pinned" as const)
        : ("rpc" as const);

  let warning: string | undefined;
  if (tokens.length === 0) {
    warning =
      "No tokens found yet. Paste an ERC-20 address below, or mint demo dust.";
  } else if (indexer.error && pinned.length > 0) {
    warning =
      "Explorer list unavailable — showing your known demo tokens from on-chain balances. Paste more addresses anytime.";
  } else if (indexer.error && rpcTokens.length > 0) {
    warning =
      "Explorer list unavailable — found tokens via recent on-chain transfers.";
  }

  return { tokens, source, warning };
}
