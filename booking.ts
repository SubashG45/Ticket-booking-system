import type { Pool } from 'pg'

export const tiers = [
  { id: 'vip', name: 'VIP', price: 100, stock: 20 },
  { id: 'front', name: 'Front Row', price: 50, stock: 50 },
  { id: 'ga', name: 'General Admission', price: 10, stock: 200 }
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
    await db.query('INSERT INTO inventory VALUES ($1, $2) ON CONFLICT DO NOTHING', [tier.id, tier.stock])
  }
}

export class BookingError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

export async function book(db: Pool, input: unknown) {
  const { id, quantities, decline } = (input ?? {}) as Record<string, unknown>
  if (typeof id !== 'string' || !/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)
      || typeof decline !== 'boolean' || !quantities || typeof quantities !== 'object'
      || Array.isArray(quantities) || !Object.keys(quantities).length) {
    throw new BookingError(400, 'Invalid booking request.')
  }
  const items = quantities as Record<string, number>
  let total = 0
  for (const [key, count] of Object.entries(items)) {
    const tier = tiers.find(t => t.id === key)
    if (!tier || !Number.isInteger(count) || count < 1 || count > tier.stock) {
      throw new BookingError(400, 'Invalid tier or quantity.')
    }
    total += tier.price * count
  }

  const client = await db.connect()
  try {
    await client.query('BEGIN')
    const inserted = await client.query(
      'INSERT INTO bookings (id, quantities, total) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
      [id, items, total]
    )
    if (!inserted.rowCount) {
      const previous = await client.query('SELECT total FROM bookings WHERE id=$1 AND quantities=$2', [id, items])
      if (!previous.rowCount) throw new BookingError(409, 'Booking ID already used.')
      total = previous.rows[0].total
    } else {
      for (const tier of tiers) {
        const count = items[tier.id]
        if (!count) continue
        const result = await client.query(
          'UPDATE inventory SET remaining=remaining-$2 WHERE tier=$1 AND remaining >= $2',
          [tier.id, count]
        )
        if (!result.rowCount) throw new BookingError(409, tier.name + ' availability changed. Please select again.')
      }
      if (decline) throw new BookingError(402, 'Payment declined. No tickets booked.')
    }
    await client.query('COMMIT')
    return { id, total }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
