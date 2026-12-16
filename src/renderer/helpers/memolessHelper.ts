import { Network } from '@xchainjs/xchain-client'
import { ReferenceMemoPreflightResponse, ReferenceMemoResponse, TxStatusResponse } from '@xchainjs/xchain-thornode'
import { AnyAsset, AssetType, assetToString } from '@xchainjs/xchain-util'
import BigNumber from 'bignumber.js'
import { either as E, function as FP, option as O } from 'fp-ts'

import { THORChain } from '../../shared/utils/chainIds'
import { MemolessAsset, MemolessRegistration } from '../services/thorchain/memoless'
import { Mimir } from '../services/thorchain/types'
import { THORCHAIN_DECIMAL, isChainAsset } from './assetHelper'
import { parseSwapMemoDestination, swapDestinationMatches } from './memoHelper'
import { createMimirLookup } from './mimirLookup'

/** Mimir key that switches memoless transactions off (`HaltMemoless`). */
export const MEMOLESS_HALT_MIMIR_KEY = 'HALTMEMOLESS'

/** THORChain block time, used to turn `blocks remaining` into a countdown. */
export const THORCHAIN_BLOCK_TIME_SECONDS = 6

/** Mimir key for how long a reference stays live, in blocks (`MemolessTxnTTL`). 0 or less disables memoless. */
export const MEMOLESS_TTL_MIMIR_KEY = 'MEMOLESSTXNTTL'

/** Mimir key for the number of references (`MemolessTxnRefCount`). Its digit count is the reference length. */
export const MEMOLESS_REF_COUNT_MIMIR_KEY = 'MEMOLESSTXNREFCOUNT'

/** THORNode default of `MemolessTxnRefCount` (constants), used while mimir does not override it. */
export const DEFAULT_MEMOLESS_TXN_REF_COUNT = 99999

/**
 * Memoless is off when `HALTMEMOLESS` is above 0 (THORNode: `haltMemoless > 0`, `handler_reference_memo.go`;
 * it is a switch, not a block height), or when `MEMOLESSTXNTTL` is 0 or less.
 * Fails closed: a malformed value (NaN from `parseMimir`) counts as halted.
 */
export const isMemolessHalted = (mimir: Mimir): boolean => {
  // Case-insensitive like the other halt reads: any spelling of the key that is active (or malformed) halts
  const lookup = createMimirLookup(mimir, 'THORNode')
  return (
    lookup(MEMOLESS_HALT_MIMIR_KEY).some((value) => !Number.isFinite(value) || value > 0) ||
    lookup(MEMOLESS_TTL_MIMIR_KEY).some((value) => !(value > 0))
  )
}

/**
 * Digits of the amount that carry the reference. THORNode zero-pads references to the digit count of
 * `MemolessTxnRefCount` (`nextReference`, `handler_reference_memo.go`): 99999 gives 5.
 * `undefined` when the value is malformed, 0 or less (THORNode then registers nothing) or ambiguous.
 */
export const getMemolessReferenceLength = (mimir: Mimir): number | undefined => {
  const values = createMimirLookup(mimir, 'THORNode')(MEMOLESS_REF_COUNT_MIMIR_KEY)
  if (values.length === 0) return String(DEFAULT_MEMOLESS_TXN_REF_COUNT).length
  if (values.some((value) => !Number.isSafeInteger(value) || value <= 0)) return undefined
  const lengths = new Set(values.map((value) => String(value).length))
  return lengths.size === 1 ? [...lengths][0] : undefined
}

/**
 * `thorchain` module account. A plain bank send (`MsgSend`) without memo to it is a memoless native
 * deposit: THORNode reads the reference from the amount (`handler_deposit.go`). Module addresses are
 * derived from the module name, so this is fixed.
 */
export const THORCHAIN_MODULE_ADDRESS = 'thor1v8ppstuf6e3x0r4glqc68d5jqcs2tf38cg2q6y'

/** Mimir key for cosmos bank sends (`BankSendEnabled`); native memoless deposits are bank sends. */
export const BANK_SEND_ENABLED_MIMIR_KEY = 'BANKSENDENABLED'

/**
 * Native memoless deposits need bank sends. Unset means the protocol default (enabled).
 * Fails closed: a malformed value (NaN from `parseMimir`) counts as disabled.
 */
export const isBankSendDisabled = (mimir: Mimir): boolean =>
  // Case-insensitive: any spelling of the key that is not a positive number disables
  createMimirLookup(mimir, 'THORNode')(BANK_SEND_ENABLED_MIMIR_KEY).some((value) => !(value > 0))

/**
 * THORChain assets as memoless sources. Off: the hosted registrar lists THOR.RUNE as available and
 * registers it on chain, but then answers "Failed to register memo" without the reference
 * (seen 2026-12-02, registration E19F1F6B5C7E008E169FFF51AA315144067191AC46C5E63BC59E2263561E8A66),
 * so no deposit can be shown. Turn on once the registrar returns RUNE registrations.
 */
export const MEMOLESS_THOR_SOURCES_ENABLED = false

/**
 * A source asset can be sent memoless when the registrar lists it as available and it is either
 * - a THORChain asset (RUNE, TCY, RUJI): a bank send to `THORCHAIN_MODULE_ADDRESS`
 *   (only with `allowThorAssets`, see `MEMOLESS_THOR_SOURCES_ENABLED`), or
 * - the gas asset of an external chain: a send to the chain's inbound vault.
 * Tokens of external chains are excluded (ERC-20 memoless needs RouterV6).
 */
export const isMemolessSourceAsset = (
  asset: AnyAsset,
  memolessAssets: MemolessAsset[],
  allowThorAssets = MEMOLESS_THOR_SOURCES_ENABLED
): boolean => {
  // xchainjs types TCY as TOKEN; on THORChain every listed denom is a plain bank coin
  const isThorAsset =
    allowThorAssets && asset.chain === THORChain && (asset.type === AssetType.NATIVE || asset.type === AssetType.TOKEN)
  const isGasAsset = asset.type === AssetType.NATIVE && asset.chain !== THORChain && isChainAsset(asset)
  if (!isThorAsset && !isGasAsset) return false
  const assetString = assetToString(asset).toUpperCase()
  return memolessAssets.some(
    (memolessAsset) =>
      memolessAsset.asset.toUpperCase() === assetString &&
      !memolessAsset.isToken &&
      memolessAsset.status === 'Available'
  )
}

export type MemolessEligibilityParams = {
  network: Network
  /** Protocol of the selected quote route */
  isThorchainRoute: boolean
  sourceAsset: AnyAsset
  memolessAssets: MemolessAsset[]
  memolessHalted: boolean
  sourceChainHalted: boolean
}

/** Whether "Send from any wallet" can be offered for this swap (mainnet, THORChain route only). */
export const isMemolessEligible = ({
  network,
  isThorchainRoute,
  sourceAsset,
  memolessAssets,
  memolessHalted,
  sourceChainHalted
}: MemolessEligibilityParams): boolean =>
  network === Network.Mainnet &&
  isThorchainRoute &&
  !memolessHalted &&
  !sourceChainHalted &&
  isMemolessSourceAsset(sourceAsset, memolessAssets)

const SWAP_MEMO_PREFIXES = ['=', 's', 'swap']

/**
 * Price limit of a swap memo (`=:ASSET:DEST:LIMIT[/INTERVAL/QUANTITY]:…`), in 1e8 base units.
 * `undefined` for anything that is not a swap memo or has no readable limit.
 */
export const getSwapMemoLimit = (memo: string): BigNumber | undefined => {
  const [prefix, , , limitPart] = memo.split(':')
  if (prefix === undefined || !SWAP_MEMO_PREFIXES.includes(prefix.toLowerCase()) || !limitPart) return undefined
  const limit = limitPart.split('/')[0]
  if (!limit || !/^\d+$/.test(limit)) return undefined
  return new BigNumber(limit)
}

/**
 * Asset amount as a decimal string (`0.02023906`) → THORChain 1e8 base units (`2023906`).
 * Digits beyond the 8th decimal are dropped, as THORChain does on inbound.
 */
export const assetAmountToThorBase = (amount: string): string | undefined => {
  const trimmed = amount.trim()
  // Plain digits and dots only (no exponent, sign or hex); BigNumber rejects `1.2.3` and `.`
  if (!/^[\d.]+$/.test(trimmed)) return undefined
  const value = new BigNumber(trimmed)
  if (!value.isFinite()) return undefined
  return value.shiftedBy(THORCHAIN_DECIMAL).integerValue(BigNumber.ROUND_DOWN).toFixed(0)
}

/** A registration that passed every THORNode check: safe to show as a deposit. */
export type MemolessDeposit = {
  asset: string
  memo: string
  reference: string
  registrationHash: string
  /** Exact asset amount to send (decimal string) */
  amount: string
  /** `amount` in THORChain 1e8 base units */
  amountThorBase: string
  expiresAtHeight: number
  blocksRemaining: number
}

export type MemolessVerifyError =
  | 'destination_mismatch'
  | 'vault_mismatch'
  | 'asset_mismatch'
  | 'memo_mismatch'
  | 'reference_mismatch'
  | 'no_price_limit'
  | 'invalid_amount'
  | 'amount_below_requested'
  | 'amount_above_requested'
  | 'amount_below_minimum'
  | 'used'
  | 'expired'
  | 'unknown_height'

/**
 * The memo comes from the THORNode quote, not from us. It is registered as is and the user never
 * sees it, so its destination must be the recipient the user entered before it is registered.
 */
export const isMemoForDestination = (memo: string, destination: string): boolean =>
  FP.pipe(
    parseSwapMemoDestination(memo),
    O.exists((memoDestination) => swapDestinationMatches(memoDestination, destination))
  )

/**
 * The deposit address must be one of the source chain's active asgard vaults (from THORNode `vaults/asgard`).
 * Not the single published inbound address: a quote can name any active vault, and that address moves during a churn.
 */
export const isActiveVaultAddress = (address: string, activeVaultAddresses: ReadonlyArray<string>): boolean =>
  activeVaultAddresses.some((vaultAddress) => swapDestinationMatches(vaultAddress, address))

export type MemolessVerifyParams = {
  /** THORChain asset string the user sends, e.g. `BTC.BTC` */
  asset: string
  /** The memo the app asked to register (from its THORNode quote) */
  memo: string
  /** The amount the user asked to send (decimal string) */
  requestedAmount: string
  registration: MemolessRegistration
  /** THORNode `/thorchain/memo/{asset}/{reference}` */
  stored: ReferenceMemoResponse
  /** THORNode `/thorchain/memo/check/{asset}/{amount}` for the suggested amount */
  check: ReferenceMemoPreflightResponse
  lastHeight: number
  /** Reference length from mimir (see `getMemolessReferenceLength`) */
  referenceLength: number
  /** Decimals of the requested amount; the reference sits below them */
  amountPrecision: number
  /** Decimals the source wallet can send (the app's own asset decimals, not the registrar's) */
  sourceDecimals: number
}

/** Exact digit-string comparison; leading zeros are ignored (`'06000'` equals `'6000'`). */
const sameDigits = (a: string, b: string): boolean =>
  /^\d+$/.test(a) && /^\d+$/.test(b) && new BigNumber(a).isEqualTo(new BigNumber(b))

/**
 * Checks a registrar response against THORNode. The registrar is trusted for nothing:
 * the memo THORNode stored must be exactly ours, and THORNode must resolve the amount we will show
 * to the same reference. Otherwise the deposit would be refunded, or swap somewhere else.
 *
 * `check.available` is not read: it means "free to register", so it is `false` for a live registration.
 */
export const verifyMemolessRegistration = ({
  asset,
  memo,
  requestedAmount,
  registration,
  stored,
  check,
  lastHeight,
  referenceLength,
  amountPrecision,
  sourceDecimals
}: MemolessVerifyParams): E.Either<MemolessVerifyError, MemolessDeposit> => {
  const upperAsset = asset.toUpperCase()
  if (registration.asset.toUpperCase() !== upperAsset || stored.asset.toUpperCase() !== upperAsset) {
    return E.left('asset_mismatch')
  }
  if (registration.memo !== memo || stored.memo !== memo || check.memo !== memo) return E.left('memo_mismatch')
  if (!sameDigits(stored.reference, registration.reference) || !sameDigits(check.reference, registration.reference)) {
    return E.left('reference_mismatch')
  }
  // The amount precision shown to the user assumed this length; a different one puts the reference elsewhere
  if (registration.reference_length !== referenceLength) return E.left('reference_mismatch')

  const limit = getSwapMemoLimit(memo)
  if (!limit || limit.lte(0)) return E.left('no_price_limit')

  const amount = registration.suggested_in_asset_amount.trim()
  const amountThorBase = assetAmountToThorBase(amount)
  const requestedThorBase = assetAmountToThorBase(requestedAmount)
  const minimumThorBase = assetAmountToThorBase(registration.minimum_amount_to_send)
  if (!amountThorBase || !requestedThorBase || !minimumThorBase) return E.left('invalid_amount')
  // The amount is shown and copied as is: a wallet must be able to send it exactly
  const suggested = new BigNumber(amount)
  if ((suggested.decimalPlaces() ?? Infinity) > sourceDecimals) return E.left('invalid_amount')
  // Only the reference may be added, below the requested amount's digits: `0.02023906` for `0.020`, not `0.03023906`
  const suggestedRequestPart = suggested.decimalPlaces(amountPrecision, BigNumber.ROUND_DOWN)
  if (suggestedRequestPart.lt(requestedAmount)) return E.left('amount_below_requested')
  if (suggestedRequestPart.gt(requestedAmount)) return E.left('amount_above_requested')
  if (new BigNumber(amountThorBase).lt(minimumThorBase)) return E.left('amount_below_minimum')

  // Fails closed: a malformed count must not read as "unused".
  const isCount = (value: string) => /^\d+$/.test(String(value).trim())
  if (
    !isCount(check.usage_count) ||
    !isCount(check.max_use) ||
    new BigNumber(String(check.usage_count).trim()).gte(String(check.max_use).trim())
  ) {
    return E.left('used')
  }
  if (!Number.isSafeInteger(lastHeight) || lastHeight <= 0) return E.left('unknown_height')
  const expiresAtHeight = Number(check.expires_at)
  if (!Number.isSafeInteger(expiresAtHeight) || expiresAtHeight <= lastHeight) return E.left('expired')

  return E.right({
    asset: registration.asset,
    memo,
    reference: registration.reference,
    registrationHash: registration.registration_hash,
    amount,
    amountThorBase,
    expiresAtHeight,
    blocksRemaining: expiresAtHeight - lastHeight
  })
}

/**
 * Whether an inbound tx that used a reference is the deposit that was shown: same asset and exactly the same
 * amount (1e8 base units). Any amount whose last digits spell the reference resolves to it, so another
 * deposit (someone else's, or a wrong amount) can use it too.
 */
export const isShownDeposit = (status: Pick<TxStatusResponse, 'tx'>, asset: string, amountThorBase: string): boolean =>
  (status.tx?.coins ?? []).some(
    (coin) => coin.asset.toUpperCase() === asset.toUpperCase() && sameDigits(coin.amount, amountThorBase)
  )

/**
 * `pending` until THORNode has sent every planned outbound (a planned refund is not a refund yet);
 * then `refunded` if any sent outbound is a refund.
 */
export type MemolessSwapOutcome = 'pending' | 'swapped' | 'refunded'

export const getMemolessSwapOutcome = (
  status: Pick<TxStatusResponse, 'out_txs' | 'planned_out_txs'>
): MemolessSwapOutcome => {
  const outTxs = status.out_txs ?? []
  if (outTxs.length === 0 || outTxs.length < (status.planned_out_txs ?? []).length) return 'pending'
  return outTxs.some((tx) => (tx.memo ?? '').toUpperCase().startsWith('REFUND:')) ? 'refunded' : 'swapped'
}
