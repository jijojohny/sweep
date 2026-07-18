import { defineChain, type Address, type Chain } from "viem";
import { sepolia } from "viem/chains";

export const monadTestnet = defineChain({
  id: 10143,
  name: "Monad Testnet",
  nativeCurrency: { name: "Monad", symbol: "MON", decimals: 18 },
  rpcUrls: {
    default: { http: ["https://testnet-rpc.monad.xyz"] },
  },
  blockExplorers: {
    default: {
      name: "MonadVision",
      url: "https://testnet.monadvision.com",
    },
  },
  testnet: true,
});

/** Chains Sweep can clean on (user pays local gas). */
export const supportedChains = [monadTestnet, sepolia] as const satisfies readonly [
  Chain,
  ...Chain[],
];

export type SupportedChainId = (typeof supportedChains)[number]["id"];

export function isSupportedChainId(id: number): id is SupportedChainId {
  return supportedChains.some((c) => c.id === id);
}

export function getChain(id: number): Chain | undefined {
  return supportedChains.find((c) => c.id === id);
}

export function explorerTxUrl(chainId: number, hash: string): string {
  const chain = getChain(chainId);
  const base = chain?.blockExplorers?.default?.url;
  if (!base) return `#${hash}`;
  return `${base}/tx/${hash}`;
}

export function explorerAddrUrl(chainId: number, addr: string): string {
  const chain = getChain(chainId);
  const base = chain?.blockExplorers?.default?.url;
  if (!base) return `#${addr}`;
  return `${base}/address/${addr}`;
}

export function rpcUrlFor(chainId: number): string | undefined {
  const chain = getChain(chainId);
  return chain?.rpcUrls.default.http[0];
}

/** Canonical Permit2 (same address on many EVM chains). */
export const PERMIT2_ADDRESS =
  "0x000000000022D473030F116dDEE9F6B43aC78BA3" as Address;

export { sepolia };
