import { useEffect, useState } from 'react'

import clsx from 'clsx'
import { useIntl } from 'react-intl'

// Aggregator quotes carry no expiry; useSwapQuote opens a 15 minute window when a quote lands.
const QUOTE_VALID_MS = 15 * 60 * 1000
const LOW_MS = 60 * 1000
const RING_RADIUS = 5.5
const RING_LENGTH = 2 * Math.PI * RING_RADIUS

type Props = {
  expiry: Date
}

/** Countdown for the selected quote, shown in its card's header. */
export const SwapExpiryChip = ({ expiry }: Props) => {
  const intl = useIntl()
  const [now, setNow] = useState(() => Date.now())

  // Ticks here so the swap form does not rerender every second.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const remainingMs = Math.max(0, expiry.getTime() - now)
  const expired = remainingMs === 0
  const low = remainingMs < LOW_MS
  const totalSeconds = Math.ceil(remainingMs / 1000)
  const time = `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`
  const ringOn = Math.min(1, remainingMs / QUOTE_VALID_MS) * RING_LENGTH
  const label = expired
    ? intl.formatMessage({ id: 'swap.quote.expired' })
    : intl.formatMessage({ id: 'swap.quote.expiresIn' }, { time })

  return (
    <span
      title={label}
      className={clsx(
        'inline-flex shrink-0 items-center gap-[5px] rounded-full border border-solid px-2 py-[2px] font-main text-[12px] text-text0 dark:text-text0d',
        low ? 'border-warning0 bg-warning0/15 dark:border-warning0d' : 'border-gray0 dark:border-gray0d'
      )}>
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
        <circle cx="7" cy="7" r={RING_RADIUS} fill="none" strokeWidth="2" className="stroke-gray0 dark:stroke-gray0d" />
        <circle
          cx="7"
          cy="7"
          r={RING_RADIUS}
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray={`${ringOn} ${RING_LENGTH}`}
          transform="rotate(-90 7 7)"
          className={low ? 'stroke-warning0' : 'stroke-turquoise'}
        />
      </svg>
      {/* The clock alone is visible; screen readers get the sentence. A timer role is not announced every tick. */}
      <span aria-hidden="true" className="tabular-nums">
        {expired ? label : time}
      </span>
      <span className="sr-only" role="timer">
        {label}
      </span>
    </span>
  )
}
