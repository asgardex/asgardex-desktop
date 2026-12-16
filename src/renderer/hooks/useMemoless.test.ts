// useMemoless with mocked THORNode, registrar and quote: request (retries, vault and quote-expiry checks)
// and the watcher of a shown deposit (send window, reference expiry, amount check, swap or refund).
import { act, createElement } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { Network } from '@xchainjs/xchain-client'
import { ReferenceMemoPreflightResponse, ReferenceMemoResponse, TxStatusResponse } from '@xchainjs/xchain-thornode'
import { AssetCryptoAmount, assetFromStringEx, baseAmount } from '@xchainjs/xchain-util'
import { createRoot } from 'react-dom/client'
import * as Rx from 'rxjs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AssetRuneNative } from '../../shared/utils/asset'
import { MemolessAsset, MemolessRegistration } from '../services/thorchain/memoless'
import { MemolessDepositRequest, useMemoless } from './useMemoless'

const MINUTE = 60 * 1000
const HEIGHT = 28787700
const EXPIRES_AT = 28791258
const MEMO = '=:r:thor1rr6rahhd4sy76a7rdxkjaen2q4k4pw2g06w7qp:2399157480/1/0:dx:30'
const DESTINATION = 'thor1rr6rahhd4sy76a7rdxkjaen2q4k4pw2g06w7qp'
const VAULT = 'bc1qvault'
const BTC = assetFromStringEx('BTC.BTC')

const memolessAssets: MemolessAsset[] = [{ asset: 'BTC.BTC', decimals: 8, status: 'Available', isToken: false }]

const registration: MemolessRegistration = {
  success: true,
  internal_api_id: 'id',
  asset: 'BTC.BTC',
  memo: MEMO,
  reference: '23906',
  reference_length: 5,
  height: String(HEIGHT - 42),
  registration_hash: 'HASH',
  registered_by: 'thor1registrar',
  decimals: 8,
  minimum_amount_to_send: '0.00123906',
  suggested_in_asset_amount: '0.02023906'
}
const AMOUNT_THOR_BASE = '2023906'

const storedMemo = (overrides: Partial<ReferenceMemoResponse> = {}): ReferenceMemoResponse => ({
  asset: 'BTC.BTC',
  memo: MEMO,
  reference: '23906',
  height: registration.height,
  registration_hash: 'HASH',
  registered_by: 'thor1registrar',
  used_by_txs: [],
  ...overrides
})
const checkedMemo = (overrides: Partial<ReferenceMemoPreflightResponse> = {}): ReferenceMemoPreflightResponse => ({
  reference: '23906',
  available: false,
  can_register: false,
  expires_at: String(EXPIRES_AT),
  usage_count: '0',
  max_use: '1',
  memo: MEMO,
  ...overrides
})
const inboundTx = (amount: string, outTxs: TxStatusResponse['out_txs'] = []): TxStatusResponse => ({
  tx: { coins: [{ asset: 'BTC.BTC', amount }], gas: [] },
  out_txs: outTxs,
  stages: { inbound_observed: { final_count: 1, completed: true } }
})

const mocks = vi.hoisted(() => ({
  thor: {} as Record<string, unknown>,
  quoteSwap: vi.fn(),
  getMemolessAssets: vi.fn(),
  registerMemoless: vi.fn()
}))

vi.mock('../contexts/ThorchainContext', () => ({ useThorchainContext: () => mocks.thor }))
vi.mock('../contexts/ThorchainQueryContext', () => ({
  useThorchainQueryContext: () => ({ thorchainQuery: { quoteSwap: mocks.quoteSwap } })
}))
vi.mock('../services/thorchain/memoless', () => ({
  getMemolessAssets: mocks.getMemolessAssets,
  registerMemoless: mocks.registerMemoless
}))
vi.mock('./useMimirHalt', () => ({ useThorchainMimirHalt: () => ({ mimirHalt: {} }) }))
vi.mock('../helpers/haltedChains', () => ({ isRuneSendDisabled: () => false }))

// Streams and THORNode reads the tests drive
let mimir$: Rx.BehaviorSubject<RD.RemoteData<Error, Record<string, number>>>
let lastblock$: Rx.BehaviorSubject<RD.RemoteData<Error, Array<{ chain: string; thorchain: number }>>>
let getReferenceMemo: ReturnType<typeof vi.fn>
let checkReferenceMemo: ReturnType<typeof vi.fn>
let getActiveVaultAddresses: ReturnType<typeof vi.fn>
let getTxStatusOnce: ReturnType<typeof vi.fn>

const ok = <A>(value: A) => Rx.of(RD.success(value))

const quote = (overrides: Record<string, unknown> = {}) => ({
  memo: MEMO,
  toAddress: VAULT,
  expiry: new Date(Date.now() + 15 * MINUTE),
  dustThreshold: { baseAmount: baseAmount(1000, 8) },
  txEstimate: {
    canSwap: true,
    errors: [],
    netOutput: new AssetCryptoAmount(baseAmount(100000000, 8), AssetRuneNative)
  },
  ...overrides
})

const request: MemolessDepositRequest = {
  amount: baseAmount(2000000, 8),
  destinationAddress: DESTINATION,
  slipTolerance: 1,
  streaming: { interval: 1, quantity: 0 },
  applyAffiliate: true
}

const flush = () => act(async () => vi.advanceTimersByTimeAsync(0))
const advance = (ms: number) => act(async () => vi.advanceTimersByTimeAsync(ms))

const renderMemoless = async () => {
  let result: ReturnType<typeof useMemoless> | undefined
  const Probe = () => {
    result = useMemoless({
      network: Network.Mainnet,
      sourceAsset: BTC,
      sourceAssetDecimal: 8,
      targetAsset: AssetRuneNative,
      isThorchainRoute: true
    })
    return null
  }
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(Probe)))
  await flush()
  const get = () => result as NonNullable<typeof result>
  return {
    get,
    request: async () => {
      // Not awaited inside act: the request waits on retry timers the test advances
      let done: Promise<void> | undefined
      act(() => {
        done = get().requestDeposit(request)
      })
      await advance(15_000)
      await act(async () => done)
      // The watcher's first read (`timer(0)`) of a shown deposit
      await flush()
    },
    unmount: () => act(() => root.unmount())
  }
}

describe('hooks/useMemoless', () => {
  let view: Awaited<ReturnType<typeof renderMemoless>> | undefined

  beforeEach(() => {
    vi.useFakeTimers()
    mimir$ = new Rx.BehaviorSubject<RD.RemoteData<Error, Record<string, number>>>(RD.success({}))
    lastblock$ = new Rx.BehaviorSubject<RD.RemoteData<Error, Array<{ chain: string; thorchain: number }>>>(
      RD.success([{ chain: 'BTC', thorchain: HEIGHT }])
    )
    getReferenceMemo = vi.fn(() => ok(storedMemo()))
    checkReferenceMemo = vi.fn(() => ok(checkedMemo()))
    getActiveVaultAddresses = vi.fn(() => ok([VAULT]))
    getTxStatusOnce = vi.fn(() => ok(inboundTx(AMOUNT_THOR_BASE)))
    mocks.thor = {
      mimir$,
      thorchainLastblockState$: lastblock$,
      inboundAddressesShared$: ok([
        { chain: 'BTC', halted: false, global_trading_paused: false, chain_trading_paused: false }
      ]),
      getReferenceMemo$: getReferenceMemo,
      checkReferenceMemo$: checkReferenceMemo,
      getActiveVaultAddresses$: getActiveVaultAddresses,
      getTxStatusOnce$: getTxStatusOnce
    }
    mocks.getMemolessAssets.mockResolvedValue(memolessAssets)
    mocks.registerMemoless.mockResolvedValue(registration)
    mocks.quoteSwap.mockImplementation(async () => quote())
  })

  afterEach(() => {
    view?.unmount()
    view = undefined
    vi.useRealTimers()
    vi.clearAllMocks()
  })

  describe('eligibility', () => {
    it('is eligible with 8 - 5 decimals for the amount by default', async () => {
      view = await renderMemoless()
      expect(view.get().isEligible).toBe(true)
      expect(view.get().memolessHalted).toBe(false)
      expect(view.get().amountPrecision).toBe(3)
    })
    it('takes the reference length from MEMOLESSTXNREFCOUNT', async () => {
      mimir$.next(RD.success({ MEMOLESSTXNREFCOUNT: 100 }))
      view = await renderMemoless()
      expect(view.get().amountPrecision).toBe(5)
    })
    it('is halted for HALTMEMOLESS above 0, and for an unusable reference count', async () => {
      mimir$.next(RD.success({ HALTMEMOLESS: 99999999 }))
      view = await renderMemoless()
      expect(view.get().memolessHalted).toBe(true)
      expect(view.get().isEligible).toBe(false)
      act(() => mimir$.next(RD.success({ MEMOLESSTXNREFCOUNT: 0 })))
      expect(view.get().memolessHalted).toBe(true)
      expect(view.get().amountPrecision).toBeUndefined()
    })
  })

  describe('requestDeposit', () => {
    it('quotes, registers and verifies, then shows the deposit', async () => {
      view = await renderMemoless()
      await view.request()
      expect(mocks.registerMemoless).toHaveBeenCalledWith({ asset: 'BTC.BTC', memo: MEMO, amount: '0.02' })
      expect(checkReferenceMemo).toHaveBeenCalledWith('BTC.BTC', AMOUNT_THOR_BASE)
      const deposit = view.get().depositRD
      expect(RD.isSuccess(deposit) && deposit.value).toMatchObject({
        amount: '0.02023906',
        amountThorBase: AMOUNT_THOR_BASE,
        inboundAddress: VAULT,
        expiresAtHeight: EXPIRES_AT
      })
      expect(view.get().depositStatus).toEqual({ status: 'waiting' })
    })

    it('retries the memo reads while a lagging node does not see the registration yet', async () => {
      getReferenceMemo
        .mockReturnValueOnce(ok(storedMemo({ memo: '' })))
        .mockReturnValueOnce(ok(storedMemo({ memo: '' })))
      view = await renderMemoless()
      await view.request()
      // Three verification reads, then the watcher's first read
      expect(getReferenceMemo).toHaveBeenCalledTimes(4)
      expect(RD.isSuccess(view.get().depositRD)).toBe(true)
    })

    it('retries a failed read', async () => {
      getActiveVaultAddresses.mockReturnValueOnce(Rx.of(RD.failure(new Error('timeout'))))
      view = await renderMemoless()
      await view.request()
      expect(getActiveVaultAddresses).toHaveBeenCalledTimes(2)
      expect(RD.isSuccess(view.get().depositRD)).toBe(true)
    })

    it('rejects a registration THORNode never shows', async () => {
      getReferenceMemo.mockImplementation(() => ok(storedMemo({ memo: '' })))
      view = await renderMemoless()
      await view.request()
      expect(view.get().depositRD).toEqual(RD.failure({ kind: 'verify', reason: 'memo_mismatch' }))
    })

    it('rejects a quoted vault that is not an active asgard vault', async () => {
      getActiveVaultAddresses.mockImplementation(() => ok(['bc1qothervault']))
      view = await renderMemoless()
      await view.request()
      expect(view.get().depositRD).toEqual(RD.failure({ kind: 'verify', reason: 'vault_mismatch' }))
    })

    it('rejects a quote that expired while registering', async () => {
      mocks.quoteSwap.mockImplementation(async () => quote({ expiry: new Date(Date.now() + 5_000) }))
      // The registrar takes longer than the quote has left
      mocks.registerMemoless.mockImplementation(
        () => new Promise((resolve) => setTimeout(() => resolve(registration), 10_000))
      )
      view = await renderMemoless()
      await view.request()
      expect(view.get().depositRD).toEqual(RD.failure({ kind: 'verify', reason: 'expired' }))
    })

    it('rejects a registration with another reference length than mimir', async () => {
      mocks.registerMemoless.mockResolvedValue({ ...registration, reference_length: 6 })
      view = await renderMemoless()
      await view.request()
      expect(view.get().depositRD).toEqual(RD.failure({ kind: 'verify', reason: 'reference_mismatch' }))
    })

    it('fails a quote that never answers instead of staying pending', async () => {
      mocks.quoteSwap.mockImplementation(() => new Promise(() => undefined))
      view = await renderMemoless()
      act(() => {
        void view?.get().requestDeposit(request)
      })
      await advance(29_000)
      expect(RD.isPending(view.get().depositRD)).toBe(true)
      await advance(2_000)
      const deposit = view.get().depositRD
      expect(RD.isFailure(deposit) && deposit.error).toMatchObject({
        kind: 'quote',
        message: expect.stringMatching(/timed out/)
      })
      expect(mocks.registerMemoless).not.toHaveBeenCalled()
    })

    it('does not register once the screen has closed', async () => {
      mocks.quoteSwap.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(quote()), 5_000)))
      view = await renderMemoless()
      act(() => {
        void view?.get().requestDeposit(request)
      })
      view.unmount()
      view = undefined
      await act(async () => vi.advanceTimersByTimeAsync(10_000))
      expect(mocks.registerMemoless).not.toHaveBeenCalled()
    })

    it('rejects a memo for another destination before registering it', async () => {
      mocks.quoteSwap.mockImplementation(async () => quote({ memo: MEMO.replace(DESTINATION, 'thor1other') }))
      view = await renderMemoless()
      await view.request()
      expect(mocks.registerMemoless).not.toHaveBeenCalled()
      expect(view.get().depositRD).toEqual(RD.failure({ kind: 'verify', reason: 'destination_mismatch' }))
    })
  })

  describe('watching a shown deposit', () => {
    it('closes the send window at the quote expiry, but keeps watching for the deposit', async () => {
      view = await renderMemoless()
      await view.request()
      await advance(15 * MINUTE)
      expect(view.get().depositStatus).toEqual({ status: 'closed' })
      getReferenceMemo.mockImplementation(() => ok(storedMemo({ used_by_txs: ['INTX'] })))
      await advance(30_000)
      expect(view.get().depositStatus).toEqual({ status: 'received', txHash: 'INTX', outcome: 'pending' })
    })

    it('is expired once THORChain reaches the expiry height, and still picks up a deposit after that', async () => {
      view = await renderMemoless()
      await view.request()
      act(() => lastblock$.next(RD.success([{ chain: 'BTC', thorchain: EXPIRES_AT }])))
      await advance(30_000)
      expect(view.get().depositStatus).toEqual({ status: 'expired' })
      getReferenceMemo.mockImplementation(() => ok(storedMemo({ used_by_txs: ['INTX'] })))
      await advance(30_000)
      expect(view.get().depositStatus).toMatchObject({ status: 'received', txHash: 'INTX' })
    })

    it('does not take a deposit of another amount as received', async () => {
      view = await renderMemoless()
      await view.request()
      getReferenceMemo.mockImplementation(() => ok(storedMemo({ used_by_txs: ['OTHERTX'] })))
      getTxStatusOnce.mockImplementation(() => ok(inboundTx('12023906')))
      await advance(30_000)
      expect(view.get().depositStatus).toEqual({ status: 'mismatch', txHashes: ['OTHERTX'] })
    })

    it('waits for the tx lookup before calling it a mismatch', async () => {
      view = await renderMemoless()
      await view.request()
      getReferenceMemo.mockImplementation(() => ok(storedMemo({ used_by_txs: ['INTX'] })))
      getTxStatusOnce.mockReturnValueOnce(Rx.of(RD.failure(new Error('timeout'))))
      await advance(30_000)
      expect(view.get().depositStatus).toEqual({ status: 'waiting' })
      await advance(30_000)
      expect(view.get().depositStatus).toMatchObject({ status: 'received', txHash: 'INTX' })
    })

    it('reports a completed swap once THORNode lists its outbound', async () => {
      view = await renderMemoless()
      await view.request()
      getReferenceMemo.mockImplementation(() => ok(storedMemo({ used_by_txs: ['INTX'] })))
      await advance(30_000)
      expect(view.get().depositStatus).toEqual({ status: 'received', txHash: 'INTX', outcome: 'pending' })
      getTxStatusOnce.mockImplementation(() =>
        ok(inboundTx(AMOUNT_THOR_BASE, [{ coins: [], gas: [], memo: 'OUT:INTX' }]))
      )
      await advance(30_000)
      expect(view.get().depositStatus).toEqual({ status: 'received', txHash: 'INTX', outcome: 'swapped' })
    })

    it('reports a refund instead of a completed swap', async () => {
      getReferenceMemo.mockImplementation(() => ok(storedMemo({ used_by_txs: ['INTX'] })))
      getTxStatusOnce.mockImplementation(() =>
        ok(inboundTx(AMOUNT_THOR_BASE, [{ coins: [], gas: [], memo: 'REFUND:INTX' }]))
      )
      view = await renderMemoless()
      await view.request()
      expect(view.get().depositStatus).toEqual({ status: 'received', txHash: 'INTX', outcome: 'refunded' })
    })

    it('forgets the deposit on reset', async () => {
      view = await renderMemoless()
      await view.request()
      act(() => view?.get().resetDeposit())
      expect(view.get().depositRD).toEqual(RD.initial)
      expect(view.get().depositStatus).toEqual({ status: 'waiting' })
    })
  })
})
