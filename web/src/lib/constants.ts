export const MON_SWEEP_ADDRESS = (process.env
  .NEXT_PUBLIC_MON_SWEEP_ADDRESS ||
  "0x0000000000000000000000000000000000000000") as `0x${string}`;

export const BURN_SINK =
  "0x000000000000000000000000000000000000dEaD" as const;

export const EXPLORER_TX = "https://testnet.monadvision.com/tx/";
export const EXPLORER_ADDR = "https://testnet.monadvision.com/address/";

/** Dust heuristic: balance below this (in whole tokens, raw units not applied) is pre-selected. */
export const DUST_RAW_THRESHOLD = 10n ** 18n; // 1 whole token assuming 18 decimals — UI adjusts via decimals
