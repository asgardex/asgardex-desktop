import { FeeOption, FeesWithRates } from '@xchainjs/xchain-client'
import { MAYAChain } from '@xchainjs/xchain-mayachain'
import { THORChain } from '@xchainjs/xchain-thorchain'
import { BaseAmount, baseAmount, Chain } from '@xchainjs/xchain-util'
import { TX_SIZE_CONSTANTS } from '@xchainjs/xchain-utxo'
import { function as FP, option as O, array as A } from 'fp-ts'

import { isChainOfMaya } from '../../../../shared/utils/chain'
import { BCHChain, LTCChain } from '../../../../shared/utils/chainIds'
import {
  getUtxoMaxFeeRate,
  getUtxoMinFeeRate,
  UTXO_MAX_FEE_RATES,
  UTXO_MIN_FEE_RATES
} from '../../../../shared/utxo/feeRates'
import { createScopedLogger } from '../../../helpers/logger'
import { LiveData, liveData } from '../../../helpers/rx/liveData'
import { inboundAddressesShared$ as mayaInboundAddresses$ } from '../../mayachain'
import { inboundAddressesShared$ as thorInboundAddresses$ } from '../../thorchain'
import { InboundAddress as ThorInboundAddress } from '../../thorchain/types'
import { ChainTxFeeOption } from '../const'

export { getUtxoMaxFeeRate, getUtxoMinFeeRate, UTXO_MAX_FEE_RATES, UTXO_MIN_FEE_RATES }

const logger = createScopedLogger('nodeapi')

export enum NodeProtocol {
  THORCHAIN = 'THORCHAIN',
  MAYACHAIN = 'MAYACHAIN'
}

type InboundAddress = ThorInboundAddress

/**
 * Determines which node protocol serves a given chain
 * Uses the centralized chain mapping from shared/utils/chain.ts
 */
export const getChainNodeProtocol = (chain: Chain): NodeProtocol => {
  return isChainOfMaya(chain) ? NodeProtocol.MAYACHAIN : NodeProtocol.THORCHAIN
}

export type ChainFeeData = {
  chain: Chain
  gas_rate: string
  gas_rate_units?: string
  outbound_fee: string
  outbound_tx_size?: string
}

/**
 * Converts gas rate from THORNode/MAYANode format to the appropriate unit for each chain
 * @param chain The blockchain chain
 * @param gasRate The gas rate value from the API
 * @param gasRateUnits The gas rate units from the API
 * @returns The converted gas rate for the chain's native unit
 */
export const convertNodeGasRate = (chain: Chain, gasRate: number, gasRateUnits?: string): number => {
  switch (chain) {
    case 'AVAX':
      // nAVAX = nano AVAX = 10^-9 AVAX = gwei equivalent
      // Already in the right unit for EVM client
      if (gasRateUnits && gasRateUnits !== 'nAVAX') {
        logger.warn(`Unexpected gas_rate_units for AVAX: ${gasRateUnits}`)
      }
      return gasRate

    case 'ETH':
      // Already in gwei, which is what EVM client expects
      if (gasRateUnits && gasRateUnits !== 'gwei') {
        logger.warn(`Unexpected gas_rate_units for ETH: ${gasRateUnits}`)
      }
      return gasRate

    case 'BSC':
      // Already in gwei, which is what EVM client expects
      if (gasRateUnits && gasRateUnits !== 'gwei') {
        logger.warn(`Unexpected gas_rate_units for BSC: ${gasRateUnits}`)
      }
      return gasRate

    case 'BASE':
      // BASE returns mwei (10^-3 wei), but EVM client expects gwei (10^-9 wei)
      // Need to convert: mwei to gwei = divide by 10^6
      if (gasRateUnits === 'mwei') {
        return gasRate / 1e3
      }
      logger.warn(`Unexpected gas_rate_units for BASE: ${gasRateUnits}`)
      return gasRate

    case 'ARB':
      // ARB returns centigwei (10^-2 gwei = 0.01 gwei), but EVM client expects gwei
      // Need to convert: centigwei to gwei = divide by 100
      if (gasRateUnits === 'centigwei') {
        return gasRate / 100
      }
      logger.warn(`Unexpected gas_rate_units for ARB: ${gasRateUnits}`)
      return gasRate

    case 'BTC':
    case 'BCH':
    case 'LTC':
    case 'DOGE':
      // UTXO chains return satsperbyte, which is what clients expect
      if (gasRateUnits && gasRateUnits !== 'satsperbyte') {
        logger.warn(`Unexpected gas_rate_units for ${chain}: ${gasRateUnits}`)
      }
      return gasRate

    case 'DASH':
    case 'ZEC':
      // Assuming satsperbyte like other UTXO chains
      return gasRate

    case 'GAIA':
      // Returns uatom (micro atom), which is the smallest unit
      if (gasRateUnits && gasRateUnits !== 'uatom') {
        logger.warn(`Unexpected gas_rate_units for GAIA: ${gasRateUnits}`)
      }
      return gasRate

    case 'THOR':
    case 'MAYA':
      // Cosmos-based chains return in smallest unit
      return gasRate

    case 'XRP':
      // Returns in drops (smallest unit)
      if (gasRateUnits && gasRateUnits !== 'drop') {
        logger.warn(`Unexpected gas_rate_units for XRP: ${gasRateUnits}`)
      }
      return gasRate

    case 'SOL':
      // Solana returns in lamports (smallest unit)
      return gasRate

    default:
      logger.warn(`Unknown chain ${chain} with gas_rate_units: ${gasRateUnits}`)
      return gasRate
  }
}

/**
 * Extracts fee data for a specific chain from inbound addresses response
 */
export const getChainFeeData = (inboundAddresses: InboundAddress[], chain: Chain): O.Option<ChainFeeData> => {
  const chainData = A.findFirst((item: InboundAddress) => item.chain === chain)(inboundAddresses)

  return FP.pipe(
    chainData,
    O.chain((data) =>
      data.gas_rate
        ? O.some({
            chain,
            gas_rate: data.gas_rate,
            gas_rate_units: data.gas_rate_units,
            outbound_fee: data.outbound_fee || '0',
            outbound_tx_size: data.outbound_tx_size
          })
        : O.none
    )
  )
}

/**
 * Gets gas prices for a chain using THORNode or MAYANode inbound addresses
 */
export const getNodeGasPrices$ = (
  chain: Chain,
  protocol: NodeProtocol = NodeProtocol.THORCHAIN,
  decimals: number = 18
) => {
  const inboundAddresses$ = (
    protocol === NodeProtocol.THORCHAIN ? thorInboundAddresses$ : mayaInboundAddresses$
  ) as LiveData<Error, InboundAddress[]>
  const nodeName = protocol === NodeProtocol.THORCHAIN ? 'THORNode' : 'MAYANode'

  return FP.pipe(
    inboundAddresses$,
    liveData.map((inboundAddresses) => {
      const oChainFeeData = getChainFeeData(inboundAddresses, chain)

      return FP.pipe(
        oChainFeeData,
        O.fold(
          () => {
            throw new Error(`No fee data available for chain ${chain} from ${nodeName}`)
          },
          (feeData) => {
            const gasRateNum = Number(feeData.gas_rate)
            const convertedRate = convertNodeGasRate(chain, gasRateNum, feeData.gas_rate_units)

            // For EVM chains, convertedRate is in gwei and we need to convert to smallest unit (wei)
            // For UTXO chains, the rate is already in satoshis per byte
            const isEVMChain = ['ETH', 'BSC', 'AVAX', 'ARB', 'BASE'].includes(chain)

            if (isEVMChain) {
              // Convert gwei to wei by multiplying by 10^9
              const rateInWei = convertedRate * Math.pow(10, 9)
              const gasPrices = {
                [FeeOption.Average]: baseAmount(rateInWei, decimals),
                [FeeOption.Fast]: baseAmount(Math.ceil(rateInWei * 1.5), decimals),
                [FeeOption.Fastest]: baseAmount(Math.ceil(rateInWei * 2), decimals)
              }
              return gasPrices
            } else {
              // For non-EVM chains, use the rate as-is
              const gasPrices = {
                [FeeOption.Average]: baseAmount(convertedRate, decimals),
                [FeeOption.Fast]: baseAmount(Math.ceil(convertedRate * 1.5), decimals),
                [FeeOption.Fastest]: baseAmount(Math.ceil(convertedRate * 2), decimals)
              }
              return gasPrices
            }
          }
        )
      )
    })
  )
}

/**
 * Gets outbound fee for a chain using THORNode or MAYANode inbound addresses
 */
export const getNodeOutboundFee$ = (
  chain: Chain,
  protocol: NodeProtocol = NodeProtocol.THORCHAIN,
  assetDecimals: number = 18
) => {
  const inboundAddresses$ = (
    protocol === NodeProtocol.THORCHAIN ? thorInboundAddresses$ : mayaInboundAddresses$
  ) as LiveData<Error, InboundAddress[]>

  return FP.pipe(
    inboundAddresses$,
    liveData.map((inboundAddresses) => {
      const oChainFeeData = getChainFeeData(inboundAddresses, chain)

      return FP.pipe(
        oChainFeeData,
        O.fold(
          () => baseAmount(0, assetDecimals),
          (feeData) => baseAmount(feeData.outbound_fee, assetDecimals)
        )
      )
    })
  )
}

/**
 * Convenience function to get gas prices using the appropriate node protocol for the chain
 */
export const getChainGasPrices$ = (chain: Chain, decimals: number = 18) => {
  const protocol = getChainNodeProtocol(chain)
  return getNodeGasPrices$(chain, protocol, decimals)
}

/**
 * Resolves the fee rate to use for a UTXO tx.
 *
 * Chain data providers estimate from generic network conditions and can return rates below a chain's
 * own relay minimum. For BCH the first provider is BitGo, whose `feeByBlockTarget` is empty, so it
 * derives `fast` as 75% of `fastest` - which produced 0.986 sat/vB on 2026-07-17, below BCH's ~1
 * sat/vB floor. LTC currently reports 0.825 the same way.
 *
 * Pass `oFeeData` as `O.some` for THORChain/MAYAChain **inbounds**, where the vault's `gas_rate` is
 * the authoritative figure and must not be undercut. Pass `O.none` for ordinary sends - `gas_rate`
 * is padded for inbounds (27 vs a 0.825 estimate on LTC) and would badly overpay a plain transfer.
 *
 * Bounded on both sides by `UTXO_MIN_FEE_RATES` / `UTXO_MAX_FEE_RATES`. An implausibly high
 * `gas_rate` is treated as bad data and ignored in favour of the local estimate - clamping to the
 * ceiling instead would still overpay by orders of magnitude on a decimal-shifted value.
 *
 * Never fails, and always returns a whole number: rates are integral in each chain's native unit,
 * and rounding up can only ever help a tx propagate.
 *
 * Pure: takes already-resolved fee data so the arithmetic is testable without observables.
 */
export const resolveUtxoFeeRate = (chain: Chain, estimatedRate: number, oFeeData: O.Option<ChainFeeData>): number => {
  const minRate = getUtxoMinFeeRate(chain)
  const maxRate = getUtxoMaxFeeRate(chain)
  // guards against the provider returning a sub-relay-fee estimate, or an implausible one
  const safeEstimate = Math.min(Math.max(Number.isFinite(estimatedRate) ? estimatedRate : 0, minRate), maxRate)
  if (estimatedRate > maxRate) {
    logger.warn(`Implausible ${chain} provider estimate ${estimatedRate} (max ${maxRate}) - using ${safeEstimate}`)
  }

  const rate = FP.pipe(
    oFeeData,
    O.fold(
      () => safeEstimate,
      ({ gas_rate, gas_rate_units }) => {
        const nodeRate = convertNodeGasRate(chain, Number(gas_rate), gas_rate_units)
        if (!Number.isFinite(nodeRate) || nodeRate <= 0) {
          logger.warn(`Invalid node gas_rate "${gas_rate}" for ${chain} - using ${safeEstimate}`)
          return safeEstimate
        }
        if (nodeRate > maxRate) {
          // bad data, not a busy network - trust the local estimate rather than pay this
          logger.warn(`Implausible ${chain} node gas_rate ${nodeRate} (max ${maxRate}) - using ${safeEstimate}`)
          return safeEstimate
        }
        return Math.max(safeEstimate, nodeRate)
      }
    )
  )

  const feeRate = Math.ceil(rate)
  if (feeRate > estimatedRate) {
    logger.info(`${chain} fee rate raised ${estimatedRate} -> ${feeRate} (min ${minRate}, max ${maxRate})`)
  }
  return feeRate
}

/**
 * Minimum fee (base units) xchainjs' `getFeeFromUtxos` reports, `MIN_TX_FEE` in `xchain-bitcoin` /
 * `xchain-litecoin`. BCH has no floor. The send itself applies no floor: it pays `ceil(size * rate)`.
 */
const UTXO_FEE_FLOORS: Record<string, number> = {
  BTC: 1000,
  LTC: 1000
}

/**
 * Size of a UTXO send as the selector prices it: base 10 + 68 per input + 31 per output.
 * Outputs are the recipient, the memo when there is one, and a change output unless this is a
 * MAX sweep. Keystore sends and Ledger BTC pay this. Ledger MAX (`transferMax`) pays it too.
 * Ledger LTC/BCH non-MAX sends do not: they still go through coinselect. See `ledgerLegacySendSize`.
 */
export const utxoSendSize = ({
  inputCount,
  hasMemo,
  sendMax
}: {
  inputCount: number
  hasMemo: boolean
  sendMax: boolean
}): number => {
  const outputs = 1 + (hasMemo ? 1 : 0) + (sendMax ? 0 : 1)
  return (
    TX_SIZE_CONSTANTS.BASE_TX_SIZE +
    inputCount * TX_SIZE_CONSTANTS.BYTES_PER_INPUT +
    outputs * TX_SIZE_CONSTANTS.BYTES_PER_OUTPUT
  )
}

/** Bytes of `script.compile([OP_RETURN, utf8])`: the opcode plus the shortest push of the memo. */
export const opReturnScriptLength = (memo: string): number => {
  const dataLen = new TextEncoder().encode(memo).length
  const pushHeader = dataLen < 76 ? 1 : dataLen <= 0xff ? 2 : dataLen <= 0xffff ? 3 : 5
  return 1 + pushHeader + dataLen
}

// coinselect bills a script-less input at 41 + 107 and a script-less output at 9 + 25.
// Ledger LTC/BCH `transfer` hands accumulative UTXOs with no `script` (the witness is added later, on the PSBT).
const COINSELECT_EMPTY_TX = 10
const COINSELECT_INPUT = 148
const COINSELECT_OUTPUT = 34

/**
 * Upper bound on a Ledger LTC/BCH non-MAX send. `ClientLedger.transfer` still uses `prepareTx`,
 * which prices inputs and outputs with coinselect, not the selector. Change is included: accumulative
 * adds it unless the remainder is dust, and overestimating is safe. A MAX sweep does not use this.
 */
export const ledgerLegacySendSize = ({ inputCount, memo }: { inputCount: number; memo?: string }): number => {
  const memoOutput = memo && memo.length > 0 ? 9 + opReturnScriptLength(memo) : 0
  return COINSELECT_EMPTY_TX + inputCount * COINSELECT_INPUT + COINSELECT_OUTPUT + COINSELECT_OUTPUT + memoOutput
}

/**
 * Estimates the inbound fee of a UTXO swap: `ceil(size * resolveUtxoFeeRate)`, the formula the send pays.
 *
 * Size, in order of preference:
 * 1. `utxoCount` known: the send's own size for all of the sender's UTXOs. The selector size
 *    (`utxoSendSize`) is an upper bound for a keystore or Ledger BTC send (it includes change unless
 *    `sendMax`) and exact for a MAX sweep. `ledgerLegacy` switches a non-MAX LTC/BCH send to coinselect's
 *    byte count, which is what Ledger `transfer` pays. Keystore, Vultisig, BTC, and MAX stay on the selector.
 * 2. Unknown count: derived from the provider's `FeesWithRates` (`fee = max(size * rate, floor)`), never by
 *    scaling a fee, because a floored fee is not linear in the rate. An option above the floor gives the
 *    size, `fee / rate`; if every option is floored only the bound `size <= floor / highest rate` is known and
 *    used. This can overshoot the paid fee considerably when all options are floored.
 *
 * Pass `O.none` as `oFeeData` for a plain transfer (no node `gas_rate`).
 * Pure, so the arithmetic is testable without observables.
 */
export const estimateUtxoInboundFee = ({
  chain,
  feesWithRates,
  oFeeData,
  utxoCount,
  hasMemo = true,
  sendMax = false,
  ledgerLegacy = false,
  memo
}: {
  chain: Chain
  feesWithRates: FeesWithRates
  oFeeData: O.Option<ChainFeeData>
  /** Number of UTXOs the sender holds. Unset / 0: size is derived from `feesWithRates`. */
  utxoCount?: number
  hasMemo?: boolean
  sendMax?: boolean
  /**
   * Ledger LTC/BCH non-MAX only. Those sends still use coinselect. Ignored for BTC, for MAX,
   * and for keystore / Vultisig. `memo` sizes the OP_RETURN output; without it the memo output is omitted.
   */
  ledgerLegacy?: boolean
  memo?: string
}): BaseAmount => {
  const feeOption = ChainTxFeeOption.SWAP
  const referenceRate = feesWithRates.rates[feeOption]
  const referenceFee = feesWithRates.fees[feeOption]
  if (!(referenceRate > 0)) return referenceFee

  const rate = resolveUtxoFeeRate(chain, referenceRate, oFeeData)

  if (utxoCount !== undefined && Number.isFinite(utxoCount) && utxoCount > 0) {
    const useLedgerSize = ledgerLegacy && !sendMax && (chain === LTCChain || chain === BCHChain)
    const vbytes = useLedgerSize
      ? ledgerLegacySendSize({ inputCount: utxoCount, memo: hasMemo ? memo : undefined })
      : utxoSendSize({ inputCount: utxoCount, hasMemo, sendMax })
    return baseAmount(Math.ceil(vbytes * rate), referenceFee.decimal)
  }

  const floor = UTXO_FEE_FLOORS[chain] ?? 0
  const options = [FeeOption.Average, FeeOption.Fast, FeeOption.Fastest]
    .map((option) => ({ rate: feesWithRates.rates[option], fee: feesWithRates.fees[option].amount().toNumber() }))
    .filter(({ rate, fee }) => rate > 0 && Number.isFinite(fee))
  if (options.length === 0) return referenceFee

  const unfloored = options.filter(({ fee }) => fee > floor)
  let vbytes: number
  if (unfloored.length > 0) {
    const best = unfloored.reduce((a, b) => (b.fee > a.fee ? b : a))
    vbytes = Math.round(best.fee / best.rate)
  } else {
    vbytes = Math.ceil(floor / Math.max(...options.map((option) => option.rate)))
  }
  return baseAmount(Math.ceil(vbytes * rate), referenceFee.decimal)
}

/**
 * Determines which node's inbound addresses price an inbound on `chain`.
 *
 * BTC is served by both THORChain and MAYAChain, and their vaults publish different `gas_rate`s,
 * so the protocol the tx is actually going to wins. Falls back to the chain's home protocol when
 * the caller does not know (or passes something that is not a node protocol).
 */
export const getInboundNodeProtocol = (chain: Chain, inboundProtocol?: Chain): NodeProtocol => {
  if (inboundProtocol === MAYAChain) return NodeProtocol.MAYACHAIN
  if (inboundProtocol === THORChain) return NodeProtocol.THORCHAIN
  return getChainNodeProtocol(chain)
}

/**
 * Resolves the fee rate for a UTXO tx, sourcing `gas_rate` from inbound addresses when
 * `useNodeFeeRate` is set (i.e. the tx is a THORChain/MAYAChain inbound). `inboundProtocol` names
 * the protocol whose vault receives the tx, so its `gas_rate` is the one applied.
 *
 * Never fails: if node fee data is unavailable the local estimate is used, clamped to the chain's
 * minimum, so an outage can neither block a send nor let a sub-relay-fee rate through.
 */
export const utxoFeeRate$ = (
  chain: Chain,
  estimatedRate: number,
  useNodeFeeRate: boolean,
  inboundProtocol?: Chain
): LiveData<Error, number> => {
  if (!useNodeFeeRate) return liveData.right(resolveUtxoFeeRate(chain, estimatedRate, O.none))

  const protocol = getInboundNodeProtocol(chain, inboundProtocol)
  const inboundAddresses$ = (
    protocol === NodeProtocol.THORCHAIN ? thorInboundAddresses$ : mayaInboundAddresses$
  ) as LiveData<Error, InboundAddress[]>

  return FP.pipe(
    inboundAddresses$,
    liveData.map((inboundAddresses) =>
      resolveUtxoFeeRate(chain, estimatedRate, getChainFeeData(inboundAddresses, chain))
    ),
    liveData.altOnError((error) => {
      logger.warn(`Failed to load ${protocol} inbound addresses for ${chain}`, error)
      return resolveUtxoFeeRate(chain, estimatedRate, O.none)
    })
  )
}
