"use client";

import { useAccount, useChainId } from "wagmi";
import { getDeployment, isDeployed, type ChainDeployment } from "@/lib/constants";
import { isSupportedChainId } from "@/lib/chains";

export function useChainDeployment(): ChainDeployment & {
  chainId: number;
  supported: boolean;
  monSweepReady: boolean;
  swapReady: boolean;
  permit2Ready: boolean;
} {
  const chainId = useChainId();
  const { chainId: accountChainId } = useAccount();
  const id = accountChainId ?? chainId;
  const deployment = getDeployment(id);
  return {
    ...deployment,
    chainId: id,
    supported: isSupportedChainId(id),
    monSweepReady: isDeployed(deployment.monSweep),
    swapReady: isDeployed(deployment.monSweepSwap),
    permit2Ready: isDeployed(deployment.monSweepPermit2),
  };
}
