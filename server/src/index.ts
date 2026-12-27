import express from 'express'
import { Pool } from 'pg'
import { book, BookingError } from './booking'
import { initialize, tiers } from './inventory'

const db = new Pool({ connectionString: process.env.DATABASE_URL })
await initialize(db)
const app = express()
app.use(express.json())
app.use(express.static('dist'))

app.get('/api/tickets', async (_, res) => {
  const { rows } = await db.query('SELECT tier, remaining FROM inventory')
  res.set('Cache-Control', 'no-store').json(
    tiers.map(({ id, name, price }) => ({
      id,
      name,
      price,
      remaining: rows.find((row) => row.tier === id).remaining,
    })),
  )
})

app.post('/api/bookings', async (req, res) => {
  res.json(await book(db, req.body))
})

const handleError: express.ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof BookingError) {
    res.status(error.status).json({ message: error.message })
  } else if (error.status === 400) {
    res.status(400).json({ message: 'Invalid JSON.' })
  } else {
    console.error(error)
    res.status(500).json({ message: 'Service unavailable. Please retry.' })
  }
}
app.use(handleError)
const port = Number(process.env.PORT || 3000)
app.listen(port, () => console.log('http://localhost:' + port))
