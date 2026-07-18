# Sweep

**Wallet Dust & Approval Cleaner for Monad Testnet.**

Scan junk ERC-20 balances and stale approvals, then clean up: batch-sweep selected dust into one `sweep()` transaction via **MonSweep**, or revoke allowances with `approve(spender, 0)`.

## Architecture

```
Frontend (Next.js + wagmi/viem + RainbowKit)
   │
   ├── Read: balances + approvals  →  Monad RPC + Monadscan tokentx
   └── Write:
        ├── approve(MonSweep, amount)  →  each ERC-20
        ├── MonSweep.sweep([...])      →  YOUR contract (events + counter)
        └── approve(spender, 0)        →  revoke flow
```

## Contracts (`/contracts`)

Foundry project. Core contract: `MonSweep`.

```bash
cd contracts
forge test
forge script script/Deploy.s.sol:Deploy --rpc-url https://testnet-rpc.monad.xyz --broadcast --private-key $PK
```

Optional: `SWEEP_SINK=0x...` to send dust somewhere other than the burn address.

## Web (`/web`)

```bash
cd web
cp .env.example .env.local
# set NEXT_PUBLIC_MON_SWEEP_ADDRESS + NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Env

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_MON_SWEEP_ADDRESS` | Deployed MonSweep (Monad default / fallback) |
| `NEXT_PUBLIC_MON_SWEEP_ADDRESS_<chainId>` | Per-chain MonSweep (e.g. `_10143`, `_11155111`) |
| `NEXT_PUBLIC_MON_SWEEP_SWAP_ADDRESS` | Optional MonSweepSwap for swap→native mode |
| `NEXT_PUBLIC_MON_SWEEP_PERMIT2_ADDRESS` | Optional MonSweepPermit2 for Permit2 mode |
| `NEXT_PUBLIC_DEX_ROUTER` | UniswapV2-style router used by MonSweepSwap |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect Cloud project id |
| `ETHERSCAN_API_KEY` / `MONADSCAN_API_KEY` | Optional indexer key for tokentx discovery |
| `DEMO_TOKEN_ADDRESSES` | Optional pinned ERC-20s for demo dust |

## Features

- **Batch dust sweep** — `sweep` / `sweepTo` / `sweepAmounts` with try/catch isolation
- **Partial amounts** — sweep less than full balance per token
- **Swap → native** — optional `MonSweepSwap` + DEX router (falls back to sink)
- **Permit2 mode** — fewer clicks after one-time Permit2 approvals
- **Multi-chain** — Monad Testnet + Sepolia switcher; per-chain MonSweep env addresses
- **Owner rescue** — UI panel to `rescueToken` when you're the deployer
- **Skip already-approved** — reuses existing MonSweep allowances when possible
- **Custom sink** — burn address or any destination per batch
- **Dust threshold + dust-only filter** — tune and filter junk (saved in localStorage)
- **Gas preview** — estimate approve count + sweep gas before signing
- **Approve → Sweep → Proof stepper** — live progress during cleanup
- **Network guard** — hard-locks actions until on a supported chain
- **Share proof** — copyable on-chain cleanup receipt after sweep
- **Wallet health score** — A–F grade from dust + unlimited approvals
- **Batch revoke** — select many / unlimited-only filter + CSV export
- **CSV export** — download dust and approval inventories
- **Activity** — `BatchSwept` + human-readable per-token amounts
- **Leaderboard** — top cleaners by `sweptByUser`
- **Rescue** — owner can recover tokens accidentally sent to MonSweep
- **Demo integrity** — success only after confirmed receipts + counter refresh
- **Confirm before sweep** — review tokens, sink, signature count, and gas
- **MON gas warning** — shows native balance and warns if too low
- **Help panel** — plain-language how Sweep works
- **Copy / explorer links** — on each dust token row
- **Clearer errors** — friendly message if you reject a wallet prompt

## License

MIT
