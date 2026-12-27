import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'

type Ticket = { id: string, name: string, remaining: number, price: number }

function Poster() {
  return <section>
    <div className="poster">
      <small>SOUNDCHECK PRESENTS</small>
      <h1>AFTER<br/>HOURS</h1>
      <svg viewBox="0 0 500 260" aria-hidden="true">
        {Array.from({length: 49}, (_, i) =>
          <path key={i} d={`M-5 ${60+i*4} Q100 ${310-i*4} 240 ${120+i*3} T510 ${110+i*4}`} />
        )}
      </svg>
    </div>
    <h2>After Hours Live</h2>
    <p>Saturday, 17 April 2027 · 7:00 PM NPT</p>
    <p>Dasharath Stadium, Kathmandu</p>
  </section>
}

function App() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [busy, setBusy] = useState(false)
  const [decline, setDecline] = useState(false)
  const [message, setMessage] = useState('')
  const [offline, setOffline] = useState(false)
  const [retry, setRetry] = useState('')
  const quantity = Object.values(counts).reduce((sum,n) => sum+n, 0)
  const total = tickets.reduce((sum,t) => sum+t.price*(counts[t.id] || 0), 0)

  async function refresh() {
    try {
      const response = await fetch('/api/tickets')
      if (!response.ok) throw new Error()
      setTickets(await response.json())
      setOffline(false)
    } catch {
      setOffline(true)
    }
  }

  useEffect(() => { void refresh() }, [])

  function change(id: string, count: number) {
    setMessage('')
    setCounts({...counts, [id]: count})
  }

  async function submit() {
    const id = retry || crypto.randomUUID()
    const quantities = Object.fromEntries(Object.entries(counts).filter(([,n]) => n > 0))
    setBusy(true)
    setMessage('')
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({id, quantities, decline})
      })
      const result = await response.json()
      if (response.status >= 500) throw new Error()
      setRetry('')
      setMessage(response.ok ? `Booked ${quantity} ticket${quantity === 1 ? '' : 's'} for $${result.total}.` : result.message)
      if (response.ok || response.status === 409) setCounts({})
      setDecline(false)
      await refresh()
    } catch {
      setRetry(id)
      setMessage('Could not confirm your booking. Retry to check the same order.')
    } finally {
      setBusy(false)
    }
  }

  return <>
    <header><span>◖◗</span> soundcheck</header>
    <main>
      <Poster/>
      <section className="panel">
        <h2>Select tickets</h2>
        <p>All prices in USD</p>
        {tickets.map(t => {
          const n = counts[t.id] || 0
          return <div className="row" key={t.id}>
            <div><strong>{t.name}</strong><p>{t.remaining ? t.remaining + ' left' : 'Sold out'}</p></div>
            <b>${t.price}</b>
            <div className="step">
              <button disabled={busy || !!retry || !n} onClick={() => change(t.id,n-1)} aria-label={'Remove '+t.name}>−</button>
              {n}
              <button disabled={busy || !!retry || n >= t.remaining} onClick={() => change(t.id,n+1)} aria-label={'Add '+t.name}>+</button>
            </div>
          </div>
        })}
        {offline && <p role="alert">Availability unavailable. <button onClick={refresh}>Reload</button></p>}
        <div className="total">Total <b>${total}</b></div>
        <label><input type="checkbox" checked={decline} disabled={busy || !!retry} onChange={e => setDecline(e.target.checked)}/> Simulate payment failure</label>
        <button className="book" disabled={!quantity || busy || offline} onClick={submit}>
          {busy ? 'Booking…' : retry ? 'Retry booking' : 'Book tickets'}
        </button>
        {message && <div role="status">{message}</div>}
      </section>
    </main>
  </>
}

createRoot(document.getElementById('root')!).render(<App/>)
