export function ConcertDetails() {
  return (
    <section>
      <div className="poster">
        <small>SOUNDCHECK PRESENTS</small>
        <h1>
          AFTER
          <br />
          HOURS
        </h1>
        <svg viewBox="0 0 500 260" aria-hidden="true">
          {Array.from({ length: 49 }, (_, i) => (
            <path
              key={i}
              d={`M-5 ${60 + i * 4} Q100 ${310 - i * 4} 240 ${120 + i * 3} T510 ${110 + i * 4}`}
            />
          ))}
        </svg>
      </div>
      <h2>After Hours Live</h2>
      <p>Saturday, 17 April 2027 · 7:00 PM NPT</p>
      <p>Dasharath Stadium, Kathmandu</p>
    </section>
  )
}
