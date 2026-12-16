import { UPPER_FEE_BOUNDDASH, UPPER_FEE_BOUNDDOGE, UPPER_FEE_BOUNDLTC } from '../utils/chainIds'

/**
 * Absolute per-chain fee-rate floors, in each chain's native rate unit (sats/duffs/koinu per byte).
 *
 * These are conservative multiples of each chain's minimum relay fee. A tx paying at or below the
 * relay minimum under-propagates and is never mined; for a THORChain inbound that is silent, because
 * only confirmed inbounds are observed. The swap never starts and the funds sit until mempool expiry.
 * Applied to every UTXO tx, pool or plain send.
 */
export const UTXO_MIN_FEE_RATES: Record<string, number> = {
  BTC: 2, // relay min ~1 sat/vB
  BCH: 2, // relay min ~1 sat/vB - the 2026-07-17 stuck swap paid 0.986
  LTC: 2, // relay min ~1 lit/byte
  DASH: 2, // relay min ~1 duff/byte
  DOGE: 1000 // relay min 0.01 DOGE/kB = 1000 koinu/byte
}

const DEFAULT_UTXO_MIN_FEE_RATE = 2

export const getUtxoMinFeeRate = (chain: string): number => UTXO_MIN_FEE_RATES[chain] ?? DEFAULT_UTXO_MIN_FEE_RATE

/**
 * BCH client `UPPER_FEE_BOUND` (`@xchainjs/xchain-bitcoincash`). `checkFeeBounds` throws above it.
 * chainIds does not export this one; LTC and DASH are the same 500.
 */
const UPPER_FEE_BOUNDBCH = 500

/**
 * Absolute per-chain fee-rate ceilings, in the same native units as `UTXO_MIN_FEE_RATES`.
 *
 * A plausibility gate on upstream numbers, and the client's `feeBounds.upper` where that is tighter.
 * Ledger LTC/BCH/DASH call `checkFeeBounds` and throw above 500. The app used to allow 1000, so a
 * vault rate between those two estimated successfully and the send then failed.
 *
 * BTC's client upper is 1000. 300 stays a plausibility gate: at a 300 byte tx it is about $57 at
 * $63k, and the 2023 ordinals congestion stayed under 300 sat/vB except for brief spikes. DOGE's
 * client upper is 20_000_000. No legitimate rate reaches these, so a value above one means the
 * source is wrong (bad units, a decimal shift, a broken endpoint).
 *
 * An implausible node `gas_rate` is ignored in favour of the provider estimate, which during real
 * congestion is itself elevated. What is forfeited is the node's padding, not the fee.
 */
export const UTXO_MAX_FEE_RATES: Record<string, number> = {
  BTC: 300,
  BCH: UPPER_FEE_BOUNDBCH,
  LTC: UPPER_FEE_BOUNDLTC,
  DASH: UPPER_FEE_BOUNDDASH,
  DOGE: UPPER_FEE_BOUNDDOGE
}

const DEFAULT_UTXO_MAX_FEE_RATE = 1000

export const getUtxoMaxFeeRate = (chain: string): number => UTXO_MAX_FEE_RATES[chain] ?? DEFAULT_UTXO_MAX_FEE_RATE
