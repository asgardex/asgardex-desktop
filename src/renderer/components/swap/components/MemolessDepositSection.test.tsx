import { act } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { Network } from '@xchainjs/xchain-client'
import { assetFromStringEx } from '@xchainjs/xchain-util'
import { option as O } from 'fp-ts'
import { createRoot, Root } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Locale } from '../../../../shared/i18n/types'
import { AssetRuneNative } from '../../../../shared/utils/asset'
import { MemolessDepositDetails, MemolessDepositError } from '../../../hooks/useMemoless'
import { getMessagesByLocale } from '../../../i18n'
import { MemolessDepositSection } from './MemolessDepositSection'

const messages = getMessagesByLocale(Locale.EN)
const RECIPIENT = 'thor1rr6rahhd4sy76a7rdxkjaen2q4k4pw2g06w7qp'

let root: Root
let container: HTMLDivElement
const onReset = vi.fn()

const render = (
  recipient: O.Option<string>,
  depositRD: RD.RemoteData<MemolessDepositError, MemolessDepositDetails> = RD.initial
) =>
  act(() => {
    root.render(
      <IntlProvider locale="en" messages={messages}>
        <MemolessDepositSection
          network={Network.Mainnet}
          sourceAsset={assetFromStringEx('BTC.BTC')}
          targetAsset={AssetRuneNative}
          recipient={recipient}
          onChangeRecipient={vi.fn()}
          addressValidator={async () => true}
          hidePrivateData={false}
          amountPrecision={3}
          disableRequest={false}
          onRequest={vi.fn()}
          depositRD={depositRD}
          depositStatus={{ status: 'waiting' }}
          halted={false}
          onReset={onReset}
          openExplorerTxUrl={vi.fn()}
        />
      </IntlProvider>
    )
  })

const requestButton = () =>
  Array.from(container.querySelectorAll('button')).find(
    (button) => button.textContent === messages['swap.memoless.getDepositAddress']
  )
// The pencil next to a confirmed recipient
const startEditing = () =>
  act(() => {
    container.querySelector('svg.cursor-pointer')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  onReset.mockClear()
})

describe('MemolessDepositSection recipient editing', () => {
  it('allows a request for a confirmed recipient', () => {
    render(O.some(RECIPIENT))
    expect(requestButton()?.disabled).toBe(false)
  })

  it('blocks the request while the recipient is being edited', () => {
    render(O.some(RECIPIENT))
    startEditing()
    expect(requestButton()?.disabled).toBe(true)
  })

  it('blocks the request without a recipient, and allows it once one is prefilled', () => {
    render(O.none)
    expect(requestButton()?.disabled).toBe(true)
    render(O.some(RECIPIENT))
    expect(requestButton()?.disabled).toBe(false)
  })

  it('drops a pending request when editing starts', () => {
    render(O.some(RECIPIENT), RD.pending)
    expect(onReset).not.toHaveBeenCalled()
    startEditing()
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
