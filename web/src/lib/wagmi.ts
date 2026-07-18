"use client";

import { http } from "wagmi";
import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { supportedChains, rpcUrlFor } from "@/lib/chains";

const projectId =
  process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "sweep_demo_project_id";

const transports = Object.fromEntries(
  supportedChains.map((c) => [c.id, http(rpcUrlFor(c.id))]),
);

export const config = getDefaultConfig({
  appName: "Sweep",
  projectId,
  chains: supportedChains,
  transports,
  ssr: true,
});

export { supportedChains };
