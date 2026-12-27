import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { Pool } from 'pg'
import { book } from '../src/booking'
import { initialize } from '../src/inventory'

const schema = 'test_' + crypto.randomUUID().replaceAll('-', '')
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  options: '-c search_path=' + schema,
})
const order = (quantities: Record<string, number>) => ({
  id: crypto.randomUUID(),
  quantities,
  decline: false,
})

before(async () => {
  await db.query('CREATE SCHEMA ' + schema)
  await initialize(db)
})

beforeEach(async () => {
  await db.query('TRUNCATE bookings; UPDATE inventory SET remaining=1')
})

after(async () => {
  await db.query('DROP SCHEMA ' + schema + ' CASCADE')
  await db.end()
})

async function inventory() {
  const { rows } = await db.query('SELECT tier, remaining FROM inventory')
  return Object.fromEntries(rows.map((row) => [row.tier, row.remaining]))
}

test('only one buyer gets the last ticket', async () => {
  const results = await Promise.allSettled(
    Array.from({ length: 20 }, () => book(db, order({ vip: 1 }))),
  )
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  for (const r of results) if (r.status === 'rejected') assert.equal(r.reason.status, 409)
  assert.equal((await inventory()).vip, 0)
  assert.equal((await db.query('SELECT * FROM bookings')).rowCount, 1)
})

test('a shortage in the last tier rolls back earlier deductions', async () => {
  await assert.rejects(book(db, order({ vip: 1, ga: 2 })), { status: 409 })
  assert.deepEqual(await inventory(), { vip: 1, front: 1, ga: 1 })
  assert.equal((await db.query('SELECT * FROM bookings')).rowCount, 0)
})

test('declined payment releases all tickets', async () => {
  await assert.rejects(book(db, { ...order({ front: 1, ga: 1 }), decline: true }), { status: 402 })
  assert.deepEqual(await inventory(), { vip: 1, front: 1, ga: 1 })
  assert.equal((await db.query('SELECT * FROM bookings')).rowCount, 0)
})

test('concurrent retries charge the same total and book once', async () => {
  const request = order({ vip: 1, front: 1, ga: 1 })
  const results = await Promise.all([book(db, request), book(db, request)])
  assert.deepEqual(results[0], results[1])
  assert.equal(results[0].total, 160)
  assert.equal((await db.query('SELECT * FROM bookings')).rowCount, 1)
})
