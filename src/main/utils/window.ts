import type { BrowserWindow } from 'electron'

export type FocusableWindow = Pick<BrowserWindow, 'isDestroyed' | 'isMinimized' | 'restore' | 'show' | 'focus'>

/**
 * Brings the app window to the front, restoring it if minimised. With no window (macOS keeps
 * the app running after its last window closes), opens one instead.
 */
export const focusOrOpenWindow = (win: FocusableWindow | null, openWindow: () => void): void => {
  if (win === null || win.isDestroyed()) {
    openWindow()
    return
  }
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}
