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
| `NEXT_PUBLIC_MON_SWEEP_ADDRESS` | Deployed MonSweep address (required for sweep) |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | WalletConnect Cloud project id |
| `MONADSCAN_API_KEY` | Optional Monadscan API key for tokentx discovery |

## Features

- **Batch dust sweep** — `sweep` / `sweepTo` / `sweepAmounts` with try/catch isolation
- **Skip already-approved** — reuses existing MonSweep allowances when possible
- **Custom sink** — burn address or any destination per batch
- **Dust threshold + dust-only filter** — tune and filter junk (saved in localStorage)
- **Gas preview** — estimate approve count + sweep gas before signing
- **Approve → Sweep → Proof stepper** — live progress during cleanup
- **Network guard** — one-click switch to Monad Testnet
- **Share proof** — copyable on-chain cleanup receipt after sweep
- **Wallet health score** — A–F grade from dust + unlimited approvals
- **Batch revoke** — select many / unlimited-only filter + CSV export
- **CSV export** — download dust and approval inventories
- **Activity** — `BatchSwept` + per-token `TokenSwept` details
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
