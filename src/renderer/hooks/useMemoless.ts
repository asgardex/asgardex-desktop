import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { Network } from '@xchainjs/xchain-client'
import { TxDetails } from '@xchainjs/xchain-thorchain-query'
import {
  AnyAsset,
  BaseAmount,
  CryptoAmount,
  assetAmount,
  assetToBase,
  assetToString,
  baseToAsset
} from '@xchainjs/xchain-util'
import BigNumber from 'bignumber.js'
import { either as E } from 'fp-ts'
import { useObservableState } from 'observable-hooks'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'

import { ASGARDEX_AFFILIATE_FEE, getAsgardexThorname } from '../../shared/const'
import { THORChain } from '../../shared/utils/chainIds'
import { useThorchainContext } from '../contexts/ThorchainContext'
import { useThorchainQueryContext } from '../contexts/ThorchainQueryContext'
import { isRuneSendDisabled } from '../helpers/haltedChains'
import { createScopedLogger } from '../helpers/logger'
import {
  MemolessDeposit,
  MemolessVerifyError,
  THORCHAIN_BLOCK_TIME_SECONDS,
  THORCHAIN_MODULE_ADDRESS,
  assetAmountToThorBase,
  isBankSendDisabled,
  isMemolessEligible,
  isMemoForDestination,
  isMemolessHalted,
  verifyMemolessRegistration
} from '../helpers/memolessHelper'
import { LiveData } from '../helpers/rx/liveData'
import { MemolessAsset, getMemolessAssets, registerMemoless } from '../services/thorchain/memoless'
import { useThorchainMimirHalt } from './useMimirHalt'

const logger = createScopedLogger('useMemoless')

/** Digits of the amount that carry the reference (`MemolessTxnRefCount` 99999 → 5). */
export const MEMOLESS_REFERENCE_LENGTH = 5
/** How often an open deposit is checked for an incoming transaction */
const DEPOSIT_POLL_MS = 30_000
const THORNODE_RETRIES = 4
const THORNODE_RETRY_DELAY_MS = 2_000

export type MemolessDepositError =
  | { kind: 'amount_too_small' }
  | { kind: 'quote'; message: string }
  | { kind: 'register'; message: string }
  | { kind: 'verify'; reason: MemolessVerifyError }
  | { kind: 'thornode'; message: string }

export type MemolessDepositDetails = MemolessDeposit & {
  inboundAddress: string
  expectedOutput: CryptoAmount
  /** Wall-clock time the reference stops resolving (from blocks remaining at verification) */
  expiresAt: Date
}

/** Live state of a shown deposit. `received` carries the inbound tx hash THORNode recorded. */
export type MemolessDepositStatus =
  { status: 'waiting' } | { status: 'received'; txHash: string } | { status: 'expired' }

export type MemolessDepositRequest = {
  amount: BaseAmount
  destinationAddress: string
  /** Slip tolerance in percent, as in the swap settings */
  slipTolerance: number
  streaming: { interval: number; quantity: number }
  /** `$1001` affiliate rule result from `useSwapFees` */
  applyAffiliate: boolean
}

type UseMemolessParams = {
  network: Network
  sourceAsset: AnyAsset
  sourceAssetDecimal: number
  targetAsset: AnyAsset
  /** THORChain can route this pair (target is RUNE or has a THORChain pool) */
  isThorchainRoute: boolean
}

const settled = <A>(ld$: LiveData<Error, A>): Promise<A> =>
  Rx.firstValueFrom(
    ld$.pipe(
      RxOp.filter((rd): rd is RD.RemoteSuccess<A> | RD.RemoteFailure<Error> => RD.isSuccess(rd) || RD.isFailure(rd)),
      RxOp.map((rd) => {
        if (RD.isFailure(rd)) throw rd.error
        return rd.value
      })
    )
  )

/** A registration can take a moment to show up on the THORNode the app reads. */
const withRetry = async <A>(request: () => Promise<A>): Promise<A> => {
  let lastError: unknown
  for (let attempt = 0; attempt < THORNODE_RETRIES; attempt++) {
    try {
      return await request()
    } catch (e) {
      lastError = e
      await new Promise((resolve) => setTimeout(resolve, THORNODE_RETRY_DELAY_MS))
    }
  }
  throw lastError
}

const errorText = (e: unknown): string => (e instanceof Error ? e.message : String(e))

/**
 * "Send from any wallet" (THORChain memoless swaps).
 *
 * `requestDeposit` takes a fresh THORNode quote for the exact amount, registers its memo with the
 * hosted registrar, then verifies the registration against THORNode before it returns a deposit.
 * While a deposit is shown, THORNode is polled to see the inbound transaction arrive.
 */
export const useMemoless = ({
  network,
  sourceAsset,
  sourceAssetDecimal,
  targetAsset,
  isThorchainRoute
}: UseMemolessParams) => {
  const { mimir$, thorchainLastblockState$, inboundAddressesShared$, getReferenceMemo$, checkReferenceMemo$ } =
    useThorchainContext()
  const { thorchainQuery } = useThorchainQueryContext()

  const isMainnet = network === Network.Mainnet

  const [memolessAssetsRD] = useObservableState<RD.RemoteData<Error, MemolessAsset[]>>(
    () =>
      Rx.defer(() => getMemolessAssets()).pipe(
        RxOp.map((assets) => RD.success(assets)),
        RxOp.catchError((e) => Rx.of(RD.failure(e instanceof Error ? e : new Error(String(e))))),
        RxOp.startWith(RD.pending)
      ),
    RD.initial
  )
  const mimirRD = useObservableState(mimir$, RD.initial)
  const lastblockRD = useObservableState(thorchainLastblockState$, RD.initial)
  const inboundAddressesRD = useObservableState(inboundAddressesShared$, RD.initial)
  // Fails closed: unknown halt status counts as halted
  const { mimirHalt } = useThorchainMimirHalt()

  // Source inbound and target outbound must both be live. Fails closed while unknown.
  const sourceChainHalted = useMemo(() => {
    if (!RD.isSuccess(inboundAddressesRD) || !RD.isSuccess(mimirRD)) return true
    const inbounds = inboundAddressesRD.value
    const isHalted = (chain: string, isSource: boolean) => {
      if (chain === THORChain) {
        // A native deposit is a bank send to the thorchain module; THORChain halts block it (and RUNE payouts)
        const tradingPaused = inbounds.some((inbound) => inbound.global_trading_paused)
        return isRuneSendDisabled(mimirHalt) || tradingPaused || (isSource && isBankSendDisabled(mimirRD.value))
      }
      const inbound = inbounds.find((address) => address.chain === chain)
      return !inbound || inbound.halted || inbound.global_trading_paused || inbound.chain_trading_paused
    }
    return isHalted(sourceAsset.chain, true) || isHalted(targetAsset.chain, false)
  }, [inboundAddressesRD, mimirRD, mimirHalt, sourceAsset.chain, targetAsset.chain])

  const lastHeight = useMemo(
    () => (RD.isSuccess(lastblockRD) ? Math.max(0, ...lastblockRD.value.map(({ thorchain }) => thorchain)) : 0),
    [lastblockRD]
  )
  const lastHeightRef = useRef(lastHeight)
  lastHeightRef.current = lastHeight

  // Fails closed: unknown mimir counts as halted
  const memolessHalted = useMemo(
    () => !RD.isSuccess(mimirRD) || isMemolessHalted(mimirRD.value, lastHeight),
    [mimirRD, lastHeight]
  )

  const memolessAssets = useMemo(
    () => (RD.isSuccess(memolessAssetsRD) ? memolessAssetsRD.value : []),
    [memolessAssetsRD]
  )

  const memolessAsset = useMemo(
    () => memolessAssets.find(({ asset }) => asset.toUpperCase() === assetToString(sourceAsset).toUpperCase()),
    [memolessAssets, sourceAsset]
  )

  const isEligible = useMemo(
    () =>
      isMainnet &&
      isMemolessEligible({
        network,
        isThorchainRoute,
        sourceAsset,
        memolessAssets,
        memolessHalted,
        sourceChainHalted
      }),
    [isMainnet, network, isThorchainRoute, sourceAsset, memolessAssets, memolessHalted, sourceChainHalted]
  )

  /** Decimals the user's part of the amount keeps; the rest carries the reference. */
  const amountPrecision = useMemo(
    () => (memolessAsset ? Math.max(0, memolessAsset.decimals - MEMOLESS_REFERENCE_LENGTH) : undefined),
    [memolessAsset]
  )

  const [depositRD, setDepositRD] = useState<RD.RemoteData<MemolessDepositError, MemolessDepositDetails>>(RD.initial)
  const [depositStatus, setDepositStatus] = useState<MemolessDepositStatus>({ status: 'waiting' })
  const requestIdRef = useRef(0)

  const resetDeposit = useCallback(() => {
    requestIdRef.current++
    setDepositRD(RD.initial)
    setDepositStatus({ status: 'waiting' })
  }, [])

  // A deposit belongs to one source/target pair
  useEffect(() => resetDeposit(), [sourceAsset, targetAsset, resetDeposit])

  const requestDeposit = useCallback(
    async ({ amount, destinationAddress, slipTolerance, streaming, applyAffiliate }: MemolessDepositRequest) => {
      const requestId = ++requestIdRef.current
      const isCurrent = () => requestId === requestIdRef.current
      const fail = (error: MemolessDepositError) => {
        if (isCurrent()) setDepositRD(RD.failure(error))
      }
      setDepositRD(RD.pending)
      setDepositStatus({ status: 'waiting' })

      if (amountPrecision === undefined) return fail({ kind: 'register', message: 'Asset not supported' })
      const asset = assetToString(sourceAsset).toUpperCase()

      // The reference is added on top, so the amount sent is never below the quoted amount and the
      // memo's price limit (computed for the quoted amount) holds.
      const requested = baseToAsset(amount).amount().decimalPlaces(amountPrecision, BigNumber.ROUND_DOWN)
      if (requested.lte(0)) return fail({ kind: 'amount_too_small' })
      const requestedString = requested.toFixed()

      let quote: TxDetails
      try {
        quote = await thorchainQuery.quoteSwap({
          fromAsset: sourceAsset,
          destinationAsset: targetAsset,
          amount: new CryptoAmount(assetToBase(assetAmount(requested, sourceAssetDecimal)), sourceAsset),
          destinationAddress,
          streamingInterval: streaming.interval,
          streamingQuantity: streaming.quantity,
          liquidityToleranceBps: slipTolerance * 100,
          affiliateAddress: getAsgardexThorname(network),
          affiliateBps: applyAffiliate ? ASGARDEX_AFFILIATE_FEE : 0
        })
      } catch (e) {
        return fail({ kind: 'quote', message: errorText(e) })
      }
      if (!isCurrent()) return
      if (!quote.txEstimate.canSwap || !quote.memo) {
        return fail({ kind: 'quote', message: quote.txEstimate.errors.join(', ') || 'No quote' })
      }
      if (!isMemoForDestination(quote.memo, destinationAddress)) {
        return fail({ kind: 'verify', reason: 'destination_mismatch' })
      }

      let registration
      try {
        registration = await registerMemoless({ asset, memo: quote.memo, amount: requestedString })
      } catch (e) {
        return fail({ kind: 'register', message: errorText(e) })
      }
      if (!isCurrent()) return

      const amountThorBase = assetAmountToThorBase(registration.suggested_in_asset_amount)
      if (!amountThorBase) return fail({ kind: 'verify', reason: 'invalid_amount' })

      try {
        const [stored, check] = await withRetry(() =>
          Promise.all([
            settled(getReferenceMemo$(asset, registration.reference)),
            settled(checkReferenceMemo$(asset, amountThorBase))
          ])
        )
        if (!isCurrent()) return
        const height = Math.max(lastHeightRef.current, Number(registration.height) || 0)
        const verified = verifyMemolessRegistration({
          asset,
          memo: quote.memo,
          requestedAmount: requestedString,
          registration,
          stored,
          check,
          lastHeight: height
        })
        if (E.isLeft(verified)) {
          logger.warn('registration rejected', { reason: verified.left, reference: registration.reference })
          return fail({ kind: 'verify', reason: verified.left })
        }
        const deposit = verified.right
        const dust = quote.dustThreshold.baseAmount
        if (new BigNumber(deposit.amountThorBase).lte(dust.amount().shiftedBy(8 - dust.decimal))) {
          return fail({ kind: 'verify', reason: 'amount_below_minimum' })
        }
        // THORChain assets go to the thorchain module (a quote has no vault for them); others to the quoted vault
        const inboundAddress = sourceAsset.chain === THORChain ? THORCHAIN_MODULE_ADDRESS : quote.toAddress
        if (!inboundAddress) return fail({ kind: 'quote', message: 'No inbound address' })
        setDepositRD(
          RD.success({
            ...deposit,
            inboundAddress,
            expectedOutput: quote.txEstimate.netOutput,
            expiresAt: new Date(Date.now() + deposit.blocksRemaining * THORCHAIN_BLOCK_TIME_SECONDS * 1000)
          })
        )
      } catch (e) {
        fail({ kind: 'thornode', message: errorText(e) })
      }
    },
    [
      amountPrecision,
      sourceAsset,
      sourceAssetDecimal,
      targetAsset,
      thorchainQuery,
      network,
      getReferenceMemo$,
      checkReferenceMemo$
    ]
  )

  // Watch an open deposit: THORNode lists the inbound tx under `used_by_txs` once it is observed.
  const deposit = RD.isSuccess(depositRD) ? depositRD.value : undefined
  useEffect(() => {
    if (!deposit) return
    let stopped = false
    const poll = async () => {
      try {
        const stored = await settled(getReferenceMemo$(deposit.asset, deposit.reference))
        if (stopped) return
        const txHash = stored.used_by_txs?.[0]
        if (txHash) {
          setDepositStatus({ status: 'received', txHash })
          return true
        }
      } catch (e) {
        // A missing reference after expiry is expected; anything else is retried on the next tick
        logger.debug('deposit poll failed', errorText(e))
      }
      if (Date.now() >= deposit.expiresAt.getTime()) {
        setDepositStatus({ status: 'expired' })
        return true
      }
      return false
    }
    const subscription = Rx.timer(0, DEPOSIT_POLL_MS)
      .pipe(
        RxOp.exhaustMap(() => Rx.from(poll())),
        RxOp.takeWhile((done) => !done)
      )
      .subscribe()
    return () => {
      stopped = true
      subscription.unsubscribe()
    }
  }, [deposit, getReferenceMemo$])

  return {
    memolessAssetsRD,
    memolessAssets,
    memolessHalted,
    sourceChainHalted,
    isEligible,
    amountPrecision,
    depositRD,
    depositStatus,
    requestDeposit,
    resetDeposit
  }
}
