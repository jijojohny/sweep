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

## Demo integrity

- Sweep only succeeds after a real `sweep()` receipt.
- UI refreshes balances and reads `totalTokensSwept` / `sweptByUser` from chain.
- Empty state: **Your wallet is spotless ✨**

## License

MIT
