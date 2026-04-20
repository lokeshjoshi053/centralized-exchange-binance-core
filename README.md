# Crypto Exchange MVP

Custodial hybrid crypto exchange backend built with NestJS, PostgreSQL, Redis, BullMQ, and Binance as the liquidity and withdrawal provider.

## Overview

This project is a centralized exchange backend where:

- user balances live in an internal ledger
- Binance is used for spot execution and withdrawals
- deposits are synced from Binance deposit history
- balances are tracked as `available` and `locked`
- every financial action is recorded through double-entry ledger rows

Supported assets:

- `BTC`
- `ETH`
- `SOL`
- `XRP`
- `DOGE`
- `PEPE`
- `SHIB`

## Current Architecture

Main modules:

- `auth/`
- `users/`
- `wallet/`
- `ledger/`
- `trading/`
- `withdrawals/`
- `deposits/`
- `binance/`
- `jobs/`
- `infra/`

Core design:

- PostgreSQL is the source of truth for balances and financial state
- Redis is used for shared rate limiting, Binance request limiting, and queue/backpressure support
- BullMQ is used for asynchronous trade and withdrawal execution
- Binance Spot API is used for order execution
- Binance Withdraw API is used for withdrawals

## Financial Model

Balances are tracked per user per asset:

- `available`
- `locked`

Ledger entries are append-only style records stored in `transactions`.

Each financial action is expected to use:

- `entry_group_id`
- `operation_id`
- `reference_id`
- `external_reference`

Typical flows:

- Deposit: credit `available`
- Trade reserve: move `available -> locked`
- Trade settle: debit `locked`, credit purchased asset
- Trade release: move unused locked funds back to `available`
- Withdrawal hold: move `available -> locked`
- Withdrawal settle: debit `locked`
- Withdrawal release: move locked funds back to `available`

## Request Flow

### Deposits

1. User requests a Binance deposit address for an asset.
2. Address is stored in `deposit_addresses`.
3. Deposit sync job polls Binance deposit history.
4. Matching deposits are credited exactly once through the ledger.

### Trades

1. API validates request and route.
2. Funds are reserved locally in PostgreSQL.
3. `trade_request` is created.
4. Trade job is queued in BullMQ.
5. Worker executes the Binance order using `clientOrderId`.
6. Ledger settles or releases funds based on execution result.

### Withdrawals

1. API validates amount, address, limits, OTP, and rate limits.
2. Funds are moved from `available -> locked`.
3. `withdrawal_request` is created.
4. Withdrawal job is queued in BullMQ.
5. Worker calls Binance withdraw API using `withdrawOrderId`.
6. Ledger settles or releases funds depending on the result.

## Tech Stack

- `NestJS`
- `TypeScript`
- `PostgreSQL`
- `Redis`
- `BullMQ`
- `TypeORM`

## Project Structure

```text
src/
  app.module.ts
  auth/
  binance/
  common/
  config/
  deposits/
  entities/
  infra/
  jobs/
  ledger/
  trading/
  users/
  wallet/
  withdrawals/
docs/
  schema.sql
```

## Important Entities

- `users`
- `balances`
- `transactions`
- `deposit_addresses`
- `deposits`
- `trade_requests`
- `withdrawal_requests`
- `balance_snapshots`
- `reconciliation_runs`
- `reconciliation_issues`

Reference schema:

- [docs/schema.sql](/Users/lokeshjoshi/Documents/Code%20Bases/alphaaaaa/docs/schema.sql)

## Environment Variables

Use `.env.example` as the template.

Main groups:

- Database
  - `DB_HOST`
  - `DB_PORT`
  - `DB_USERNAME`
  - `DB_PASSWORD`
  - `DB_NAME`
- Redis / queues
  - `REDIS_HOST`
  - `REDIS_PORT`
  - `QUEUE_INLINE_MODE`
- Auth / admin
  - `ALLOW_MOCK_AUTH`
  - `INTERNAL_ADMIN_TOKEN`
- Binance
  - `BINANCE_MOCK_MODE`
  - `BINANCE_API_KEY`
  - `BINANCE_API_SECRET`
  - `BINANCE_REQUEST_TIMEOUT_MS`
  - `BINANCE_WEIGHT_LIMIT_PER_MINUTE`
- Queue protection
  - `TRADE_QUEUE_MAX_DEPTH`
  - `WITHDRAWAL_QUEUE_MAX_DEPTH`
- Withdrawal safety
  - `MAX_WITHDRAWAL_LIMIT`
  - `WITHDRAWAL_RATE_LIMIT_PER_MINUTE`
  - `WITHDRAWAL_RATE_LIMIT_PER_HOUR`
  - `WITHDRAWAL_COOLDOWN_SECONDS`

Example file:

- [.env.example](/Users/lokeshjoshi/Documents/Code%20Bases/alphaaaaa/.env.example)

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Prepare environment

Create a real `.env` from `.env.example`.

For local development without live Binance:

- set `BINANCE_MOCK_MODE=true`
- keep `QUEUE_INLINE_MODE=true` for easier debugging

For worker-based execution:

- set `QUEUE_INLINE_MODE=false`
- ensure Redis is running

### 3. Start PostgreSQL and Redis

Make sure both are available at the configured host/port values.

### 4. Build the project

```bash
npm run build
```

### 5. Run the app

```bash
npm run start
```

For development:

```bash
npm run start:dev
```

## API Notes

Base path:

- `/api`

Main routes:

- `GET /api/health`
- `POST /api/users`
- `GET /api/users`
- `GET /api/wallet/balances`
- `GET /api/ledger/transactions`
- `POST /api/deposits/addresses/:asset`
- `POST /api/trading/buy`
- `POST /api/trading/sell`
- `POST /api/trading/convert`
- `POST /api/withdrawals`
- `GET /api/withdrawals`

Current auth mode for local development:

- protected routes use `x-user-id` when mock auth is enabled

## Safety and Operational Notes

This project is designed around exchange safety patterns, including:

- row-level locking on balance mutations
- asynchronous provider execution
- request-level idempotency for trades and withdrawals
- provider recovery via Binance client ids
- reconciliation tables and recovery jobs

Important limitations:

- `ALLOW_MOCK_AUTH=true` is for local development only
- `DB_SYNCHRONIZE=true` is development-friendly, not production-safe
- real production deployment should use migrations, real auth, encrypted secrets, and tighter operational monitoring

## Running Against Binance

Before using real funds:

- restrict Binance API keys by IP
- enable only required permissions
- verify spot trading and withdraw permissions intentionally
- test on small amounts first
- confirm Binance supported networks for each asset

Recommended production settings:

- `BINANCE_MOCK_MODE=false`
- `QUEUE_INLINE_MODE=false`
- `ALLOW_MOCK_AUTH=false`
- `DB_SYNCHRONIZE=false`

## Reconciliation

Scheduled jobs include:

- balance reconciliation
- balance snapshots
- stuck trade recovery

The system compares:

- internal balances
- Binance balances
- open orders
- pending trades
- pending withdrawals

## Scripts

- `npm run build`
- `npm run start`
- `npm run start:dev`
- `npm run start:prod`
- `npm run lint`
- `npm run test`

## Production Checklist

- add a real `.env`
- disable mock auth
- disable TypeORM synchronize
- run real schema migrations
- provision PostgreSQL backups
- provision Redis persistence/HA as needed
- monitor queue depth, lock wait time, Binance latency, and reconciliation mismatches
- set up structured logging and alerting

## Suggested Next Steps

- add database migrations for partitioned ledger tables
- add read/write datasource split with read replica support
- add dead-letter queue processing
- add stronger reconciliation automation for stuck bridge trades
- add integration tests for:
  - duplicate requests
  - concurrent trade + withdrawal
  - timeout recovery
  - worker restarts

## License

Private / internal project.
