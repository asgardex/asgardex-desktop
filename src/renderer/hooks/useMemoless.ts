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
  MemolessSwapOutcome,
  MemolessVerifyError,
  THORCHAIN_BLOCK_TIME_SECONDS,
  THORCHAIN_MODULE_ADDRESS,
  assetAmountToThorBase,
  getMemolessReferenceLength,
  getMemolessSwapOutcome,
  isBankSendDisabled,
  isMemolessEligible,
  isMemoForDestination,
  isActiveVaultAddress,
  isMemolessHalted,
  isShownDeposit,
  verifyMemolessRegistration
} from '../helpers/memolessHelper'
import { withTimeout } from '../helpers/requestTimeout'
import { LiveData } from '../helpers/rx/liveData'
import { MemolessAsset, getMemolessAssets, registerMemoless } from '../services/thorchain/memoless'
import { useThorchainMimirHalt } from './useMimirHalt'

const logger = createScopedLogger('useMemoless')

/** How often an open deposit is checked for an incoming transaction */
const DEPOSIT_POLL_MS = 30_000
const THORNODE_RETRIES = 6
const THORNODE_RETRY_DELAY_MS = 2_000
/** The quote request has no timeout of its own: a node that never answers must not leave the request pending */
const QUOTE_TIMEOUT_MS = 30_000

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

/**
 * Live state of a shown deposit. The reference is watched in every state but `received`.
 * - `waiting`: send now
 * - `closed`: the send window (quote expiry) is over, but the reference is still live on THORChain:
 *   don't send now, a deposit already sent can still arrive
 * - `expired`: THORChain expired the reference; it can be registered again by anyone
 * - `mismatch`: the reference was used by deposits of another amount (`txHashes`)
 * - `received`: THORNode recorded the deposit (`txHash`) with exactly the shown amount; `outcome` follows its outbound
 */
export type MemolessDepositStatus =
  | { status: 'waiting' }
  | { status: 'closed' }
  | { status: 'expired' }
  | { status: 'mismatch'; txHashes: string[] }
  | { status: 'received'; txHash: string; outcome: MemolessSwapOutcome }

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

/**
 * A registration can take a moment to show up on the THORNode the app reads: the registrar answers once its
 * block is committed, but a load-balanced gateway can route a read to a node a block or two behind, which
 * answers successfully with "not registered". So retry on errors and while `isReady` is false; the last
 * attempt's result is returned as is, and verification rejects it if it still is not there.
 */
const withRetry = async <A>(request: () => Promise<A>, isReady: (value: A) => boolean = () => true): Promise<A> => {
  let lastError: unknown
  for (let attempt = 0; attempt < THORNODE_RETRIES; attempt++) {
    const isLast = attempt === THORNODE_RETRIES - 1
    try {
      const value = await request()
      if (isReady(value) || isLast) return value
    } catch (e) {
      lastError = e
      if (isLast) break
    }
    await new Promise((resolve) => setTimeout(resolve, THORNODE_RETRY_DELAY_MS))
  }
  throw lastError
}

/**
 * When the deposit instructions are hidden: the quote's expiry (about 15 minutes, as for a wallet swap),
 * or the reference's own expiry if that comes first. The price limit and the vault come from the quote,
 * so a short window keeps both current: a vault rotation cannot retire the vault while it is shown.
 * The reference itself stays live on THORChain until its expiry height, and the watcher follows it until then.
 * Only a quote without a usable expiry falls back to the reference expiry. An elapsed quote keeps its
 * (past) expiry, and the caller rejects it.
 */
const depositExpiresAt = (quoteExpiry: Date | undefined, blocksRemaining: number): Date => {
  const referenceExpiry = Date.now() + blocksRemaining * THORCHAIN_BLOCK_TIME_SECONDS * 1000
  const quoteExpiryMs = quoteExpiry?.getTime()
  return new Date(
    quoteExpiryMs !== undefined && Number.isFinite(quoteExpiryMs) && quoteExpiryMs > 0
      ? Math.min(quoteExpiryMs, referenceExpiry)
      : referenceExpiry
  )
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
  const {
    mimir$,
    thorchainLastblockState$,
    inboundAddressesShared$,
    getReferenceMemo$,
    checkReferenceMemo$,
    getActiveVaultAddresses$,
    getTxStatusOnce$
  } = useThorchainContext()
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

  /** Digits of the amount that carry the reference (from `MemolessTxnRefCount`). Unknown while mimir is. */
  const referenceLength = useMemo(
    () => (RD.isSuccess(mimirRD) ? getMemolessReferenceLength(mimirRD.value) : undefined),
    [mimirRD]
  )

  // Fails closed: unknown mimir, or a reference length that can't be read, counts as halted
  const memolessHalted = useMemo(
    () => !RD.isSuccess(mimirRD) || referenceLength === undefined || isMemolessHalted(mimirRD.value),
    [mimirRD, referenceLength]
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
    () =>
      memolessAsset && referenceLength !== undefined
        ? Math.max(0, memolessAsset.decimals - referenceLength)
        : undefined,
    [memolessAsset, referenceLength]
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

  // A request still running when the screen closes must not go on to register
  useEffect(
    () => () => {
      requestIdRef.current++
    },
    []
  )

  const requestDeposit = useCallback(
    async ({ amount, destinationAddress, slipTolerance, streaming, applyAffiliate }: MemolessDepositRequest) => {
      const requestId = ++requestIdRef.current
      const isCurrent = () => requestId === requestIdRef.current
      const fail = (error: MemolessDepositError) => {
        if (isCurrent()) setDepositRD(RD.failure(error))
      }
      setDepositRD(RD.pending)
      setDepositStatus({ status: 'waiting' })

      if (amountPrecision === undefined || referenceLength === undefined) {
        return fail({ kind: 'register', message: 'Asset not supported' })
      }
      const asset = assetToString(sourceAsset).toUpperCase()

      // The reference is added on top, so the amount sent is never below the quoted amount and the
      // memo's price limit (computed for the quoted amount) holds.
      const requested = baseToAsset(amount).amount().decimalPlaces(amountPrecision, BigNumber.ROUND_DOWN)
      if (requested.lte(0)) return fail({ kind: 'amount_too_small' })
      const requestedString = requested.toFixed()

      let quote: TxDetails
      try {
        quote = await withTimeout(
          thorchainQuery.quoteSwap({
            fromAsset: sourceAsset,
            destinationAsset: targetAsset,
            amount: new CryptoAmount(assetToBase(assetAmount(requested, sourceAssetDecimal)), sourceAsset),
            destinationAddress,
            streamingInterval: streaming.interval,
            streamingQuantity: streaming.quantity,
            liquidityToleranceBps: slipTolerance * 100,
            affiliateAddress: getAsgardexThorname(network),
            affiliateBps: applyAffiliate ? ASGARDEX_AFFILIATE_FEE : 0
          }),
          QUOTE_TIMEOUT_MS,
          'THORChain quote'
        )
      } catch (e) {
        return fail({ kind: 'quote', message: errorText(e) })
      }
      if (!isCurrent()) return
      if (!quote.txEstimate.canSwap || !quote.memo) {
        return fail({ kind: 'quote', message: quote.txEstimate.errors.join(', ') || 'No quote' })
      }
      if (!isMemoForDestination(quote.memo, destinationAddress)) {
        logger.warn('registration rejected', { reason: 'destination_mismatch', memo: quote.memo, destinationAddress })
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
        // The vault list (large, and not affected by the registration) is read once; only the memo reads retry
        const [[stored, check], activeVaults] = await Promise.all([
          withRetry(
            () =>
              Promise.all([
                settled(getReferenceMemo$(asset, registration.reference)),
                settled(checkReferenceMemo$(asset, amountThorBase))
              ]),
            // Both reads must already see the registration (a lagging node returns an empty memo)
            ([storedMemo, checkedMemo]) => !!storedMemo.memo && !!checkedMemo.memo
          ),
          // THORChain sources go to the module address, not a vault
          sourceAsset.chain === THORChain
            ? Promise.resolve<string[]>([])
            : withRetry(() => settled(getActiveVaultAddresses$(sourceAsset.chain)))
        ])
        if (!isCurrent()) return
        const height = Math.max(lastHeightRef.current, Number(registration.height) || 0)
        const verified = verifyMemolessRegistration({
          asset,
          memo: quote.memo,
          requestedAmount: requestedString,
          registration,
          stored,
          check,
          lastHeight: height,
          referenceLength,
          amountPrecision,
          sourceDecimals: sourceAssetDecimal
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
        // The vault comes from the quote and no other check reads it: it must be one of the chain's
        // active asgard vaults (read fresh: the published inbound address moves during a churn),
        // or a deposit could be sent somewhere that never swaps it.
        if (sourceAsset.chain !== THORChain && !isActiveVaultAddress(inboundAddress, activeVaults)) {
          logger.warn('registration rejected', { reason: 'vault_mismatch', quoteVault: inboundAddress, activeVaults })
          return fail({ kind: 'verify', reason: 'vault_mismatch' })
        }
        const expiresAt = depositExpiresAt(quote.expiry, deposit.blocksRemaining)
        // The quote ran out while registering: its price and vault are no longer current
        if (expiresAt.getTime() <= Date.now()) return fail({ kind: 'verify', reason: 'expired' })
        setDepositRD(
          RD.success({
            ...deposit,
            inboundAddress,
            expectedOutput: quote.txEstimate.netOutput,
            expiresAt
          })
        )
      } catch (e) {
        fail({ kind: 'thornode', message: errorText(e) })
      }
    },
    [
      amountPrecision,
      referenceLength,
      sourceAsset,
      sourceAssetDecimal,
      targetAsset,
      thorchainQuery,
      network,
      getReferenceMemo$,
      checkReferenceMemo$,
      getActiveVaultAddresses$
    ]
  )

  // Watch an open deposit: THORNode lists the inbound tx under `used_by_txs` once it is observed. Then follow
  // that tx until THORNode lists its outbound, to tell a swap from a refund.
  const deposit = RD.isSuccess(depositRD) ? depositRD.value : undefined
  useEffect(() => {
    if (!deposit) return
    let stopped = false
    // Per tx hash: is it the shown deposit? Read once, the observed coins don't change.
    const isShown = new Map<string, boolean>()
    let receivedTx: string | undefined

    const findShownDeposit = async (txHashes: string[]): Promise<string | 'mismatch' | undefined> => {
      let unknown = false
      for (const txHash of txHashes) {
        if (!isShown.has(txHash)) {
          try {
            const status = await settled(getTxStatusOnce$(txHash))
            isShown.set(txHash, isShownDeposit(status, deposit.asset, deposit.amountThorBase))
          } catch (e) {
            logger.debug('deposit tx lookup failed', errorText(e))
            unknown = true
            continue
          }
        }
        if (isShown.get(txHash)) return txHash
      }
      // Only a full set of lookups can say none of them is ours
      return unknown ? undefined : 'mismatch'
    }

    const poll = async (): Promise<boolean> => {
      try {
        if (!receivedTx) {
          const stored = await settled(getReferenceMemo$(deposit.asset, deposit.reference))
          if (stopped) return true
          const txHashes = stored.used_by_txs ?? []
          if (txHashes.length > 0) {
            const found = await findShownDeposit(txHashes)
            if (stopped) return true
            if (found === 'mismatch') {
              setDepositStatus({ status: 'mismatch', txHashes })
              // Keep watching: the shown deposit may still use it (max use > 1)
              return false
            }
            if (found) {
              receivedTx = found
              setDepositStatus({ status: 'received', txHash: found, outcome: 'pending' })
            }
          }
        }
        if (receivedTx) {
          const outcome = getMemolessSwapOutcome(await settled(getTxStatusOnce$(receivedTx)))
          if (stopped) return true
          if (outcome === 'pending') return false
          setDepositStatus({ status: 'received', txHash: receivedTx, outcome })
          return true
        }
      } catch (e) {
        // A reset or replaced deposit must not be changed by a read that was still in flight
        if (stopped) return true
        // A missing reference after expiry is expected; anything else is retried on the next tick
        logger.debug('deposit poll failed', errorText(e))
      }
      // THORChain expires the reference by block height, usually long after the send window closes. Keep
      // watching after that too: a deposit sent in time can still be recorded.
      const height = lastHeightRef.current
      if (!receivedTx && height > 0 && height >= deposit.expiresAtHeight) {
        setDepositStatus((current) =>
          current.status === 'waiting' || current.status === 'closed' ? { status: 'expired' } : current
        )
      }
      return false
    }
    const subscription = Rx.timer(0, DEPOSIT_POLL_MS)
      .pipe(
        RxOp.exhaustMap(() => Rx.from(poll())),
        RxOp.takeWhile((done) => !done)
      )
      .subscribe()
    // Hide the send instructions as soon as the send window ends, not at the next poll
    const closeTimer = setTimeout(
      () => setDepositStatus((current) => (current.status === 'waiting' ? { status: 'closed' } : current)),
      Math.max(0, deposit.expiresAt.getTime() - Date.now())
    )
    return () => {
      stopped = true
      subscription.unsubscribe()
      clearTimeout(closeTimer)
    }
  }, [deposit, getReferenceMemo$, getTxStatusOnce$])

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
