import { act, createElement } from 'react'

import { Network } from '@xchainjs/xchain-client'
import { createRoot, Root } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { of } from 'rxjs'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { THORChain } from '../../../shared/utils/chainIds'
import { DEFAULT_KEYSTORE_CHAIN_HD_SETTINGS } from '../../../shared/wallet/types'
import en from '../../i18n/en'
import { KeystoreHDSettingsPanel } from './KeystoreHDSettingsPanel'

vi.mock('../../contexts/WalletContext', () => ({
  useWalletContext: () => ({ reloadBalancesByChain: () => () => undefined })
}))

vi.mock('../../services/wallet/keystoreHDSettings', () => ({
  keystoreChainHDSettings$: () => of(DEFAULT_KEYSTORE_CHAIN_HD_SETTINGS),
  setKeystoreChainHDSettings: vi.fn(async () => undefined)
}))

vi.mock('./KeystoreFindFundsModal', () => ({
  KeystoreFindFundsModal: () => null
}))

let root: Root
let container: HTMLDivElement

const renderPanel = () => {
  act(() => {
    root.render(
      createElement(
        IntlProvider,
        { locale: 'en', messages: en },
        createElement(KeystoreHDSettingsPanel, { chain: THORChain, network: Network.Mainnet })
      )
    )
  })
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

it('lays the derivation editor out on one row', () => {
  renderPanel()

  const row = container.querySelector('.justify-between') as HTMLElement
  expect(row).not.toBeNull()

  const [identity, controls] = [...row.children] as HTMLElement[]
  expect(identity.textContent).toContain('THORChain (standard)')
  expect(identity.textContent).toContain("m/44'/931'/0'/0/0")
  expect(controls.textContent).toContain('Account')
  expect(controls.textContent).toContain('Index')
  expect(controls.textContent).toContain('Save')
  expect(controls.textContent).toContain('Find my funds')
  expect(identity.textContent).not.toContain('Find my funds')
})
