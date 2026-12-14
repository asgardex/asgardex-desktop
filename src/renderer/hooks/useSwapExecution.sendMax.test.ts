// useSwapExecution: a "Max" swap via OneClick must send the quoted amount, never sweep the wallet.
// 1Click swaps exactly the quoted amount (EXACT_INPUT) and keeps any surplus, so a sweep loses funds.
// Chainflip and THOR / MAYA swap whatever arrives, so they keep sweeping on Max.
import { act, createElement } from 'react'
import type { QuoteSwap } from '@xchainjs/xchain-aggregator'
import { Network } from '@xchainjs/xchain-client'
import { AnyAsset, assetFromStringEx, baseAmount } from '@xchainjs/xchain-util'
import { option as O } from 'fp-ts'
import { createRoot } from 'react-dom/client'
import * as Rx from 'rxjs'
import { describe, expect, it, vi } from 'vitest'

import { WalletType } from '../../shared/wallet/types'
import type { ExtendedQuoteSwap } from '../components/swap/Swap.types'
import type { SwapCFHandler, SwapHandler, SwapOneClickHandler } from '../services/chain/types'
import type { WalletBalance } from '../services/wallet/types'
import { useSwapExecution } from './useSwapExecution'

vi.mock('../contexts/WalletContext', () => ({
  useWalletContext: () => ({
    appWalletService: {
      appWalletState$: Rx.of(undefined),
      standaloneLedgerService: { standaloneLedgerState$: Rx.of(undefined) }
    }
  })
}))
vi.mock('../store/aggregator/hooks', () => ({
  useAggregator: () => ({
    requestChainflipDepositAddress: vi.fn(),
    requestOneClickDepositAddress: vi.fn(),
    submitOneClickDeposit: vi.fn(),
    isBoostEnabled: false
  })
}))

const BTC = assetFromStringEx('BTC.BTC')
const ADA = assetFromStringEx('ADA.ADA')
const ETH = assetFromStringEx('ETH.ETH')

const quote = (protocol: QuoteSwap['protocol']): ExtendedQuoteSwap =>
  ({ protocol, toAddress: 'deposit-address', memo: '' }) as unknown as ExtendedQuoteSwap

const renderExecution = (protocol: QuoteSwap['protocol'], sourceAsset: AnyAsset) => {
  const amountToSwap = baseAmount(100_000, 8)
  const walletBalance = {
    asset: sourceAsset,
    amount: baseAmount(101_000, 8),
    walletAddress: 'source-address',
    walletType: WalletType.Keystore,
    walletAccount: 0,
    walletIndex: 0,
    hdMode: 'default'
  } as unknown as WalletBalance

  let result: ReturnType<typeof useSwapExecution> | undefined
  const Probe = () => {
    result = useSwapExecution({
      swap$: (() => Rx.EMPTY) as unknown as SwapHandler,
      swapCF$: (() => Rx.EMPTY) as unknown as SwapCFHandler,
      swapOneClick$: (() => Rx.EMPTY) as unknown as SwapOneClickHandler,
      selectedQuote: O.some(quote(protocol)),
      sourceAsset,
      targetAsset: ETH,
      destinationAddress: O.some('destination-address'),
      amountToSwap,
      sourceWalletBalance: O.some(walletBalance),
      sourceChainBalance: baseAmount(101_000, 8),
      swapFees: {
        inFee: { asset: sourceAsset, amount: baseAmount(1_000, 8) },
        outFee: { asset: ETH, amount: baseAmount(0, 18) }
      },
      poolAddressThor: O.none,
      poolAddressMaya: O.none,
      network: Network.Mainnet,
      isSendMax: true,
      streamingInterval: 0,
      streamingQuantity: 0
    })
    return null
  }
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(Probe)))
  const value = result as NonNullable<typeof result>
  act(() => root.unmount())
  return { result: value, amountToSwap }
}

const someOrFail = <T>(o: O.Option<T>): T => {
  if (O.isNone(o)) throw new Error('expected Some')
  return o.value
}

describe('hooks/useSwapExecution: Max on a sweepable source', () => {
  it('OneClick BTC: sends the quoted amount, no sendMax', () => {
    const { result, amountToSwap } = renderExecution('OneClick', BTC)
    const params = someOrFail(result.oneClickSwapParams)
    expect(params.sendMax).toBeUndefined()
    expect(params.amount.amount().toString()).toBe(amountToSwap.amount().toString())
  })

  it('OneClick ADA: sends the quoted amount, no sendMax', () => {
    const { result } = renderExecution('OneClick', ADA)
    expect(someOrFail(result.oneClickSwapParams).sendMax).toBeUndefined()
  })

  it('Chainflip BTC: still sweeps on Max', () => {
    const { result } = renderExecution('Chainflip', BTC)
    expect(someOrFail(result.cfSwapParams).sendMax).toBe(true)
  })
})
