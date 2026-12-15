import { act } from 'react'

import { createRoot, Root } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Locale } from '../../../shared/i18n/types'
import { getMessagesByLocale } from '../../i18n'
import { SwapExpiryChip } from './SwapExpiryChip'

const messages = getMessagesByLocale(Locale.EN)
const NOW = new Date('2026-12-14T12:00:00Z').getTime()

let root: Root
let container: HTMLDivElement

const render = (msFromNow: number) =>
  act(() => {
    root.render(
      <IntlProvider locale="en" messages={messages}>
        <SwapExpiryChip expiry={new Date(NOW + msFromNow)} />
      </IntlProvider>
    )
  })

const clock = () => container.querySelector('[aria-hidden="true"].tabular-nums')?.textContent
const timer = () => container.querySelector('[role="timer"]')?.textContent
const chip = () => container.firstElementChild as HTMLElement

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOW)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
})

describe('SwapExpiryChip', () => {
  it('shows minutes and seconds, and the sentence for screen readers', () => {
    render(14 * 60_000 + 32_000)
    expect(clock()).toBe('14:32')
    expect(timer()).toBe('Quote expires in 14:32')
    expect(chip().className).not.toContain('border-warning0')
  })

  it('counts down each second', () => {
    render(61_000)
    expect(clock()).toBe('1:01')
    act(() => vi.advanceTimersByTime(2_000))
    expect(clock()).toBe('0:59')
    expect(chip().className).toContain('border-warning0')
  })

  it('says the quote expired once the time is up', () => {
    render(1_000)
    act(() => vi.advanceTimersByTime(1_000))
    expect(clock()).toBe(messages['swap.quote.expired'])
    expect(timer()).toBe(messages['swap.quote.expired'])
  })
})
