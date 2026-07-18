import type { PublicClient } from "viem";

/** Monad public RPC limits eth_getLogs to ~100 blocks per call. */
export const LOG_CHUNK_SIZE = 99n;

type LogQuery = Parameters<PublicClient["getLogs"]>[0] & {
  fromBlock: bigint;
  toBlock: bigint;
};

export async function getLogsChunked(
  client: PublicClient,
  params: LogQuery & { chunkSize?: bigint },
) {
  const chunk = params.chunkSize ?? LOG_CHUNK_SIZE;
  const { fromBlock, toBlock, chunkSize: _chunkSize, ...rest } = params;
  void _chunkSize;
  const all: Awaited<ReturnType<PublicClient["getLogs"]>> = [];

  let start = fromBlock;
  while (start <= toBlock) {
    const end = start + chunk > toBlock ? toBlock : start + chunk;
    const logs = await client.getLogs({
      ...rest,
      fromBlock: start,
      toBlock: end,
    });
    all.push(...logs);
    start = end + 1n;
  }

  return all;
}
