# Soundcheck

A single concert with 20 VIP tickets ($100), 50 Front Row ($50) and 200 General Admission ($10). Pick any mix of tickets. Check “Simulate payment failure” to try a declined payment.

## Run locally

Use Node.js 26.15.1 and a running PostgreSQL server. With a local Postgres role that can create databases, run:

```sh
nvm install 26.15.1
createdb soundcheck
cp .env.example .env
```

Update `DATABASE_URL` in `.env` with your PostgreSQL credentials, then run

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3000. The server creates the tables and seeds stock on first run.

Run `npm test` from the project root. The tests use a separate schema. One sends 20 requests for the last VIP ticket and checks that exactly one succeeds.

## Why bookings stay consistent

The page can show stale counts. PostgreSQL checks stock again as it deducts each quantity. If two buyers want the last ticket, the second update waits for the first and checks the remaining count again.

Every order updates tiers in the same order to avoid deadlocks. A shortage or declined payment rolls back the whole transaction. A unique booking ID lets the browser retry a lost response without taking more tickets.

## At scale

For 1 million daily users and 50,000 concurrent users, I’d cache the catalog near buyers and route bookings to one writer per concert. That keeps stock consistent but adds latency for distant buyers. A waiting room would limit contention during a rush.

For 99.99% availability, I’d run API replicas across zones, use a synchronous database standby and test regional failover with the old writer fenced off. I’d load-test from several regions and track lock waits and booking p95 against the 500 ms target. These are design goals, not measured results.
