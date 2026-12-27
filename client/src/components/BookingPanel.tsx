import { useEffect, useState } from 'react'

type Ticket = { id: string; name: string; remaining: number; price: number }

const toastSeconds = 3

function ToastTimer() {
  const [remaining, setRemaining] = useState(toastSeconds)

  useEffect(() => {
    const start = performance.now()
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((performance.now() - start) / 1000)
      setRemaining(Math.max(0, toastSeconds - elapsed))
    }, 100)
    return () => window.clearInterval(timer)
  }, [])

  return (
    <small className="toast-timer" aria-hidden="true">
      {remaining}s
      <i style={{ animationDuration: toastSeconds + 's' }} />
    </small>
  )
}

export function BookingPanel() {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [busy, setBusy] = useState(false)
  const [decline, setDecline] = useState(false)
  const [toast, setToast] = useState<{ success: boolean; text: string; closing?: boolean } | null>(null)
  const [offline, setOffline] = useState(false)
  const [retry, setRetry] = useState('')
  const quantity = Object.values(counts).reduce((sum, n) => sum + n, 0)
  const total = tickets.reduce((sum, t) => sum + t.price * (counts[t.id] || 0), 0)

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

  useEffect(() => {
    void refresh()
  }, [])

  function dismissToast() {
    setToast((current) => current && { ...current, closing: true })
  }

  useEffect(() => {
    if (!toast || toast.closing) return
    const timer = window.setTimeout(dismissToast, toastSeconds * 1000)
    return () => window.clearTimeout(timer)
  }, [toast])

  function change(id: string, count: number) {
    setToast(null)
    setCounts({ ...counts, [id]: count })
  }

  async function submit() {
    const id = retry || crypto.randomUUID()
    const quantities = Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0))
    setBusy(true)
    setToast(null)
    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, quantities, decline }),
      })
      const result = await response.json()
      if (response.status >= 500) throw new Error()
      setRetry('')
      setToast({
        success: response.ok,
        text: response.ok
          ? `Booked ${quantity} ticket${quantity === 1 ? '' : 's'} for $${result.total}.`
          : result.message || 'Booking failed. Please try again.',
      })
      if (response.ok || response.status === 409) setCounts({})
      setDecline(false)
      await refresh()
    } catch {
      setRetry(id)
      setToast({
        success: false,
        text: 'Could not confirm your booking. Retry to check the same order.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel">
      <h2>Select tickets</h2>
      <p>All prices in USD</p>
      {tickets.map((t) => {
        const n = counts[t.id] || 0
        return (
          <div className="row" key={t.id}>
            <div>
              <strong>{t.name}</strong>
              <p>{t.remaining ? t.remaining + ' left' : 'Sold out'}</p>
            </div>
            <b>${t.price}</b>
            <div className="step">
              <button
                disabled={busy || !!retry || !n}
                onClick={() => change(t.id, n - 1)}
                aria-label={'Remove ' + t.name}
              >
                −
              </button>
              {n}
              <button
                disabled={busy || !!retry || n >= t.remaining}
                onClick={() => change(t.id, n + 1)}
                aria-label={'Add ' + t.name}
              >
                +
              </button>
            </div>
          </div>
        )
      })}
      {offline && (
        <p role="alert">
          Availability unavailable. <button onClick={refresh}>Reload</button>
        </p>
      )}
      <div className="total">
        Total <b>${total}</b>
      </div>
      <label>
        <input
          type="checkbox"
          checked={decline}
          disabled={busy || !!retry}
          onChange={(e) => setDecline(e.target.checked)}
        />{' '}
        Simulate payment failure
      </label>
      <button className="book" disabled={!quantity || busy || offline} onClick={submit}>
        {busy ? 'Booking…' : retry ? 'Retry booking' : 'Book tickets'}
      </button>
      {toast && (
        <div
          className={toast.success ? 'toast success' : 'toast error'}
          data-closing={toast.closing}
          onAnimationEnd={(event) => {
            if (event.animationName === 'toast-out') setToast(null)
          }}
          role={toast.success ? 'status' : 'alert'}
        >
          <span aria-hidden="true">{toast.success ? '✓' : '!'}</span>
          {toast.text}
          <ToastTimer />
          <button aria-label="Dismiss notification" onClick={dismissToast}>
            ×
          </button>
        </div>
      )}
    </section>
  )
}
