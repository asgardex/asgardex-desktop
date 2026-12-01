import { FeeRate } from '@xchainjs/xchain-client'
import log from 'electron-log'

import { getUtxoMaxFeeRate, getUtxoMinFeeRate } from '../../../shared/utxo/feeRates'

/**
 * Fee rate for a Ledger UTXO send.
 *
 * The renderer passes the rate `resolveUtxoFeeRate` already chose. Use it when it is finite, positive,
 * and at or below the chain ceiling (`feeBounds.upper` for LTC/BCH/DASH, which throw above 500).
 * A rate above that ceiling falls back to the provider: clamping an absurd IPC value down to the
 * ceiling would still not be the rate the UI showed, and the client would throw on anything higher.
 * A rate below the chain minimum is raised to that minimum. Missing, non-finite, or <= 0 falls back.
 *
 * Non-UTXO ledger sends pass `feeRate: NaN` as a sentinel and do not call this. The IPC codec stays
 * `t.number`, which accepts NaN.
 */
export const resolveLedgerFeeRate = async (
  chain: string,
  feeRate: FeeRate | undefined,
  fetchProviderRate: () => Promise<FeeRate>
): Promise<FeeRate> => {
  if (typeof feeRate === 'number' && Number.isFinite(feeRate) && feeRate > 0) {
    const maxRate = getUtxoMaxFeeRate(chain)
    if (feeRate > maxRate) {
      log.warn(
        `[ledger] ${chain}: fee rate ${feeRate} is above the client ceiling ${maxRate}, falling back to provider rate`
      )
      return fetchProviderRate()
    }
    const minRate = getUtxoMinFeeRate(chain)
    return Math.max(feeRate, minRate)
  }
  log.warn(`[ledger] ${chain}: invalid fee rate "${feeRate}" received via IPC, falling back to provider rate`)
  return fetchProviderRate()
}
