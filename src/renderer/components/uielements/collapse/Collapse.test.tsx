import { act, createElement, useState } from 'react'

import { createRoot, Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'

import { Collapse } from './Collapse'

let root: Root
let container: HTMLDivElement

const Harness = () => {
  const [open, setOpen] = useState(true)
  return (
    <Collapse
      isOpen={open}
      onToggle={() => setOpen((value) => !value)}
      header="THOR"
      controls={
        <button type="button" aria-label="Edit THOR">
          edit
        </button>
      }
      trailing="thor1"
      extra={<input aria-label="Account" defaultValue="0" />}>
      balances
    </Collapse>
  )
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

it('renders controls and trailing when the disclosure is uncontrolled', () => {
  act(() => {
    root.render(
      createElement(
        Collapse,
        {
          header: 'BTC',
          controls: createElement('button', { type: 'button', 'aria-label': 'Edit BTC' }, 'edit'),
          trailing: 'bc1'
        },
        'balances'
      )
    )
  })

  const edit = container.querySelector('[aria-label="Edit BTC"]') as HTMLButtonElement
  expect(edit).not.toBeNull()
  const toggles = [...container.querySelectorAll('button')].filter((button) => button !== edit)
  expect(toggles.length).toBeGreaterThan(0)
  expect(toggles.every((button) => !button.contains(edit))).toBe(true)
  expect(container.textContent).toContain('bc1')
})

it('keeps header controls outside the toggle and preserves extra state', () => {
  act(() => {
    root.render(createElement(Harness))
  })

  const edit = container.querySelector('[aria-label="Edit THOR"]') as HTMLButtonElement
  const toggles = [...container.querySelectorAll('button[aria-expanded]')]
  expect(toggles.length).toBe(2)
  expect(toggles.every((button) => !button.contains(edit))).toBe(true)
  expect(container.textContent).toContain('balances')

  const account = container.querySelector('input[aria-label="Account"]') as HTMLInputElement
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(account, '4')
    account.dispatchEvent(new Event('input', { bubbles: true }))
  })

  act(() => {
    toggles[0].click()
  })

  expect(container.textContent).not.toContain('balances')
  expect((container.querySelector('input[aria-label="Account"]') as HTMLInputElement).value).toBe('4')
})
