import type { Pool } from 'pg'

export const tiers = [
  { id: 'vip', name: 'VIP', price: 100, stock: 20 },
  { id: 'front', name: 'Front Row', price: 50, stock: 50 },
  { id: 'ga', name: 'General Admission', price: 10, stock: 200 },
]

export async function initialize(db: Pool) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS inventory (
      tier text PRIMARY KEY,
      remaining integer NOT NULL CHECK (remaining >= 0)
    );
    CREATE TABLE IF NOT EXISTS bookings (
      id uuid PRIMARY KEY,
      quantities jsonb NOT NULL,
      total integer NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `)
  for (const tier of tiers) {
    await db.query('INSERT INTO inventory VALUES ($1, $2) ON CONFLICT DO NOTHING', [
      tier.id,
      tier.stock,
    ])
  }
}
