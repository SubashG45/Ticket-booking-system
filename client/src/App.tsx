import { ConcertDetails } from './components/ConcertDetails'
import { BookingPanel } from './components/BookingPanel'

export function App() {
  return (
    <>
      <header>
        <span>◖◗</span> soundcheck
      </header>
      <main>
        <ConcertDetails />
        <BookingPanel />
      </main>
    </>
  )
}
