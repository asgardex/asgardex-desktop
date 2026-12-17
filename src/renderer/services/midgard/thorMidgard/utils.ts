import { AssetAVAX, AVAX_GAS_ASSET_DECIMAL, AVAXChain } from '@xchainjs/xchain-avax'
import { AssetBETH, BASE_GAS_ASSET_DECIMAL, BASEChain } from '@xchainjs/xchain-base'
import { BCH_DECIMAL, BCHChain } from '@xchainjs/xchain-bitcoincash'
import { AssetBSC, BSC_GAS_ASSET_DECIMAL, BSCChain } from '@xchainjs/xchain-bsc'

import { DOGE_DECIMAL, DOGEChain } from '@xchainjs/xchain-doge'
import { ETH_GAS_ASSET_DECIMAL, ETHChain } from '@xchainjs/xchain-ethereum'
import { LTC_DECIMAL, LTCChain } from '@xchainjs/xchain-litecoin'

import { AssetXRP, XRP_DECIMAL, XRPChain } from '@xchainjs/xchain-ripple'
import { SOL_DECIMALS, SOLAsset, SOLChain } from '@xchainjs/xchain-solana'

import { TRONChain, TRX_DECIMAL } from '@xchainjs/xchain-tron'
import { baseAmount, isValidBN, bn, Chain } from '@xchainjs/xchain-util'
import { array as A, function as FP, option as O } from 'fp-ts'

import {
  AssetATOM,
  AssetBCH,
  AssetBTC,
  AssetDOGE,
  AssetETH,
  AssetLTC,
  AssetTRX,
  AssetZEC
} from '../../../../shared/utils/asset'
import { isSupportedChain } from '../../../../shared/utils/chain'
import {
  THORChain,
  MAYAChain,
  COSMOS_DECIMAL,
  GAIAChain,
  BTC_DECIMAL,
  BTCChain,
  DASHChain,
  ZEC_DECIMAL,
  ZECChain
} from '../../../../shared/utils/chainIds'
import { convertBaseAmountDecimal, THORCHAIN_DECIMAL } from '../../../helpers/assetHelper'
import { eqChain } from '../../../helpers/fp/eq'
import { RUNE_POOL_ADDRESS, RUNE_PRICE_POOL } from '../../../helpers/poolHelper'
import { AssetWithAmount } from '../../../types/asgardex'
import { InboundAddress } from '../../thorchain/types'
import { createInboundToPoolAddresses, createPoolDataHelpers, createPricePoolHelpers } from '../factory/utils'

export {
  createPoolDetailsMap,
  filterPoolAssets,
  getPoolAddressesByChain,
  getPoolAssetDetail,
  getPoolAssetsDetail,
  getPoolDetail,
  getPoolDetailFromMap,
  poolsPeriodToPoolPeriod,
  pricePoolSelector
} from '../factory/utils'

export const { toPoolBalance, toPoolData, toPoolsData } = createPoolDataHelpers(THORCHAIN_DECIMAL)

export const { getPricePools, pricePoolSelectorFromRD } = createPricePoolHelpers(() => RUNE_PRICE_POOL, toPoolData)

export const inboundToPoolAddresses = createInboundToPoolAddresses(THORChain, () => RUNE_POOL_ADDRESS)

/**
 * Helper to get outbound fees by given `outbound_fee` and `chain`
 *
 * Note: It includes fees for asset side only (not for RUNE side).
 */
export const getOutboundAssetFeeByChain = (
  addresses: Pick<InboundAddress, 'chain' | 'outbound_fee'>[],
  chain: Chain
): O.Option<AssetWithAmount> =>
  FP.pipe(
    addresses,
    A.findFirst((address) => eqChain.equals(address.chain, chain)),
    // extract outbound fee
    O.map(({ outbound_fee }) => outbound_fee),
    // Ignore undefined values
    O.chain(O.fromNullable),
    O.chain((v) => {
      try {
        return O.some(bn(v))
      } catch {
        return O.none
      }
    }),
    // Valid BigNumbers only
    O.chain(O.fromPredicate(isValidBN)),
    // Convert fee values to `BaseAmount` to put into `AssetWithAmount`
    O.chain((value) => {
      if (!isSupportedChain(chain)) return O.none

      switch (chain) {
        case BTCChain:
          return O.some({
            amount: baseAmount(value, BTC_DECIMAL),
            asset: AssetBTC
          })
        case BCHChain:
          return O.some({
            amount: baseAmount(value, BCH_DECIMAL),
            asset: AssetBCH
          })
        case LTCChain:
          return O.some({
            amount: baseAmount(value, LTC_DECIMAL),
            asset: AssetLTC
          })
        case DOGEChain:
          return O.some({
            amount: baseAmount(value, DOGE_DECIMAL),
            asset: AssetDOGE
          })
        case ETHChain: {
          return O.some({
            // Conversion of decimal needed: 1e8 (by default in THORChain) -> 1e18 (ETH)
            amount: convertBaseAmountDecimal(baseAmount(value, THORCHAIN_DECIMAL), ETH_GAS_ASSET_DECIMAL),
            asset: AssetETH
          })
        }
        case AVAXChain: {
          return O.some({
            // Conversion of decimal needed: 1e8 (by default in THORChain) -> 1e18 (ETH)
            amount: convertBaseAmountDecimal(baseAmount(value, THORCHAIN_DECIMAL), AVAX_GAS_ASSET_DECIMAL),
            asset: AssetAVAX
          })
        }
        case BASEChain: {
          return O.some({
            // Conversion of decimal needed: 1e8 (by default in THORChain) -> 1e18 (ETH)
            amount: convertBaseAmountDecimal(baseAmount(value, THORCHAIN_DECIMAL), BASE_GAS_ASSET_DECIMAL),
            asset: AssetBETH
          })
        }
        case BSCChain: {
          return O.some({
            // Conversion of decimal needed: 1e8 (by default in THORChain) -> 1e18 (ETH)
            amount: convertBaseAmountDecimal(baseAmount(value, THORCHAIN_DECIMAL), BSC_GAS_ASSET_DECIMAL),
            asset: AssetBSC
          })
        }
        case GAIAChain: {
          // Conversion of decimal needed: 1e8 (by default in THORChain) -> 1e6 (COSMOS)
          const amount = convertBaseAmountDecimal(baseAmount(value, THORCHAIN_DECIMAL), COSMOS_DECIMAL)
          return O.some({
            amount,
            asset: AssetATOM
          })
        }
        case TRONChain:
          return O.some({
            amount: convertBaseAmountDecimal(baseAmount(value, THORCHAIN_DECIMAL), TRX_DECIMAL),
            asset: AssetTRX
          })
        case ZECChain:
          return O.some({
            amount: baseAmount(value, ZEC_DECIMAL),
            asset: AssetZEC
          })
        case XRPChain:
          return O.some({
            amount: baseAmount(value, XRP_DECIMAL),
            asset: AssetXRP
          })
        case SOLChain:
          return O.some({
            // Conversion of decimal needed: 1e8 (by default in THORChain) -> 1e9 (SOL)
            amount: convertBaseAmountDecimal(baseAmount(value, THORCHAIN_DECIMAL), SOL_DECIMALS),
            asset: SOLAsset
          })
        // 'THORChain can be ignored - fees for asset side only
        // Other chains can be ignored since they are for mayachain
        case THORChain:
        case DASHChain:
        case MAYAChain:
        default:
          return O.none
      }
    })
  )

export {
  combineShares,
  combineSharesByAsset,
  getSharesByAssetAndType,
  getSymSharesByAddress
} from '../factory/shares.utils'
