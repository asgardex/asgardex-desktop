import { CachedValue } from '@xchainjs/xchain-util'
import { either as E, function as FP } from 'fp-ts'
import * as t from 'io-ts'
import { failure } from 'io-ts/PathReporter'

import { createScopedLogger } from '../../helpers/logger'

const logger = createScopedLogger('memoless')

/**
 * THORChain's hosted memoless registrar (mainnet only).
 *
 * Registering a reference memo is a RUNE `MsgDeposit` (`REFERENCE:<asset>:<memo>`). A user without a
 * wallet can't sign it, so this service signs and pays for it. Everything after registration
 * (verifying the stored memo, the amount → reference mapping, expiry) is checked against THORNode,
 * so the registrar can't redirect a swap without the app noticing.
 *
 * Docs: https://dev.thorchain.org/swap-guide/memoless-swaps.html
 */
export const MEMOLESS_API_URL = 'https://api.thorchain.org/memoless/api/v1'

const MEMOLESS_TIMEOUT_MS = 30_000
const MEMOLESS_ASSETS_CACHE_MS = 5 * 60 * 1000

const memolessErrorIO = t.partial({ code: t.string, message: t.string })

const memolessAssetIO = t.type({
  asset: t.string,
  /** Decimal places of the amount the user sends; the reference sits in the last `reference_length` of them. */
  decimals: t.number,
  status: t.string,
  isToken: t.boolean
})
export type MemolessAsset = t.TypeOf<typeof memolessAssetIO>

const memolessAssetsResponseIO = t.type({
  success: t.boolean,
  assets: t.array(memolessAssetIO)
})

const memolessRegistrationIO = t.type({
  success: t.literal(true),
  internal_api_id: t.string,
  asset: t.string,
  memo: t.string,
  reference: t.string,
  reference_length: t.number,
  height: t.string,
  registration_hash: t.string,
  registered_by: t.string,
  decimals: t.number,
  /** Asset amount (decimal string) — smallest sendable amount for this reference */
  minimum_amount_to_send: t.string,
  /** Asset amount (decimal string) — the requested amount with the reference in its last digits */
  suggested_in_asset_amount: t.string
})
export type MemolessRegistration = t.TypeOf<typeof memolessRegistrationIO>

const memolessFailureIO = t.type({ success: t.literal(false), error: t.union([memolessErrorIO, t.string]) })

const decode = <A>(codec: t.Decoder<unknown, A>, data: unknown, label: string): A =>
  FP.pipe(
    codec.decode(data),
    E.getOrElseW((errors) => {
      throw new Error(`Invalid memoless ${label} response: ${failure(errors).join('; ')}`)
    })
  )

const errorMessage = (data: unknown): string | undefined =>
  FP.pipe(
    memolessFailureIO.decode(data),
    E.map(({ error }) => (typeof error === 'string' ? error : (error.message ?? error.code))),
    E.getOrElseW(() => undefined)
  )

const request = async (path: string, init?: RequestInit): Promise<unknown> => {
  const resp = await fetch(`${MEMOLESS_API_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(MEMOLESS_TIMEOUT_MS)
  })
  const data: unknown = await resp.json().catch(() => undefined)
  if (!resp.ok) {
    throw new Error(`Memoless ${path} failed: ${errorMessage(data) ?? `${resp.status} ${resp.statusText}`}`)
  }
  return data
}

const fetchAssets = async (): Promise<MemolessAsset[]> => {
  const { assets } = decode(memolessAssetsResponseIO, await request('/assets'), 'assets')
  return assets
}

const assetsCache = new CachedValue<MemolessAsset[]>(fetchAssets, MEMOLESS_ASSETS_CACHE_MS)

/** Assets the registrar accepts (cached for 5 min). */
export const getMemolessAssets = (): Promise<MemolessAsset[]> => assetsCache.getValue()

export type MemolessRegisterParams = {
  /** THORChain asset string of the asset the user sends, e.g. `BTC.BTC` */
  asset: string
  /** Swap memo from a THORNode quote, e.g. `=:ETH.ETH:0x…:limit/1/0:dx:30` */
  memo: string
  /** Asset amount (decimal string) the user wants to send, e.g. `0.02` */
  amount: string
}

/**
 * Registers `memo` for `asset`. One reference per call; it expires after `MemolessTxnTTL` blocks
 * (about 6 hours) and can be used once. Callers must verify the result with THORNode before
 * showing a deposit address (see `verifyMemolessRegistration`).
 */
export const registerMemoless = async ({
  asset,
  memo,
  amount
}: MemolessRegisterParams): Promise<MemolessRegistration> => {
  const data = await request('/register', {
    method: 'POST',
    body: JSON.stringify({ asset, memo, requested_in_asset_amount: amount })
  })
  const failed = errorMessage(data)
  if (failed) throw new Error(`Memoless registration failed: ${failed}`)
  const registration = decode(memolessRegistrationIO, data, 'register')
  logger.debug('registered', { asset, reference: registration.reference, hash: registration.registration_hash })
  return registration
}
