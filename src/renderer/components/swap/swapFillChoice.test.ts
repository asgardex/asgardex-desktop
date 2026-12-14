import { describe, expect, it } from 'vitest'

import { swapFillTiming } from './swapFillChoice'

describe('swapFillTiming', () => {
  it('skips protocols that do not report a streaming quantity', () => {
    expect(swapFillTiming(undefined)).toBeNull()
  })

  it('treats a one-chunk swap as the same fill either way', () => {
    expect(swapFillTiming(0)).toEqual({ chunks: 1, streamingSeconds: 6, rapidSeconds: 6, sameFill: true })
    expect(swapFillTiming(1)).toEqual({ chunks: 1, streamingSeconds: 6, rapidSeconds: 6, sameFill: true })
  })

  it('shortens a split swap to one block per three chunks', () => {
    expect(swapFillTiming(2)).toMatchObject({ streamingSeconds: 12, rapidSeconds: 6, sameFill: false })
    expect(swapFillTiming(16)).toEqual({ chunks: 16, streamingSeconds: 96, rapidSeconds: 36, sameFill: false })
  })
})
