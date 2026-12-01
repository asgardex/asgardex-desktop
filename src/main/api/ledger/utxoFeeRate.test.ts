import { describe, expect, it, vi } from 'vitest'

import { resolveLedgerFeeRate } from './utxoFeeRate'

vi.mock('electron-log', () => ({ default: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }))

describe('resolveLedgerFeeRate', () => {
  it('uses the passed rate and does not hit the provider', async () => {
    const fetch = vi.fn().mockResolvedValue(1)
    expect(await resolveLedgerFeeRate('BTC', 12, fetch)).toBe(12)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('keeps an LTC rate inside the client bound and raises a rate below the minimum', async () => {
    const fetch = vi.fn().mockResolvedValue(1)
    expect(await resolveLedgerFeeRate('LTC', 400, fetch)).toBe(400)
    expect(await resolveLedgerFeeRate('LTC', 500, fetch)).toBe(500)
    expect(await resolveLedgerFeeRate('BTC', 1, fetch)).toBe(2)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('falls back when the rate is above the client ceiling', async () => {
    const fetch = vi.fn().mockResolvedValue(7)
    expect(await resolveLedgerFeeRate('LTC', 999, fetch)).toBe(7)
    expect(await resolveLedgerFeeRate('BCH', 501, fetch)).toBe(7)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it.each([undefined, 0, -1, NaN, Infinity])('falls back to the provider rate for %s', async (bad) => {
    const fetch = vi.fn().mockResolvedValue(7)
    expect(await resolveLedgerFeeRate('BCH', bad as number | undefined, fetch)).toBe(7)
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})
