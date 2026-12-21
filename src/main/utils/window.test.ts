import { describe, expect, it, vi } from 'vitest'

import { FocusableWindow, focusOrOpenWindow } from './window'

const mockWindow = ({ destroyed = false, minimized = false } = {}) => {
  const calls: string[] = []
  const win: FocusableWindow = {
    isDestroyed: () => destroyed,
    isMinimized: () => minimized,
    restore: () => void calls.push('restore'),
    show: () => void calls.push('show'),
    focus: () => void calls.push('focus')
  }
  return { win, calls }
}

describe('main/utils/window', () => {
  describe('focusOrOpenWindow', () => {
    it('focuses an open window without opening another', () => {
      const { win, calls } = mockWindow()
      const openWindow = vi.fn()
      focusOrOpenWindow(win, openWindow)
      expect(calls).toEqual(['show', 'focus'])
      expect(openWindow).not.toHaveBeenCalled()
    })

    it('restores a minimised window before focusing it', () => {
      const { win, calls } = mockWindow({ minimized: true })
      focusOrOpenWindow(win, vi.fn())
      expect(calls).toEqual(['restore', 'show', 'focus'])
    })

    it('opens a window when there is none', () => {
      const openWindow = vi.fn()
      focusOrOpenWindow(null, openWindow)
      expect(openWindow).toHaveBeenCalledTimes(1)
    })

    it('opens a window instead of touching a destroyed one', () => {
      const { win, calls } = mockWindow({ destroyed: true })
      const openWindow = vi.fn()
      focusOrOpenWindow(win, openWindow)
      expect(openWindow).toHaveBeenCalledTimes(1)
      expect(calls).toEqual([])
    })
  })
})
