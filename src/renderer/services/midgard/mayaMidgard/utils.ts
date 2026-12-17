import { ARB_GAS_ASSET_DECIMAL, ARBChain } from '@xchainjs/xchain-arbitrum'
import { AVAXChain } from '@xchainjs/xchain-avax'
import { BASEChain } from '@xchainjs/xchain-base'
import { BCHChain } from '@xchainjs/xchain-bitcoincash'
import { BSCChain } from '@xchainjs/xchain-bsc'
import { ADAChain, ADA_DECIMALS, ADAAsset } from '@xchainjs/xchain-cardano'

import { DOGEChain } from '@xchainjs/xchain-doge'
import { ETH_GAS_ASSET_DECIMAL, ETHChain } from '@xchainjs/xchain-ethereum'
import { LTCChain } from '@xchainjs/xchain-litecoin'

import { XRPChain } from '@xchainjs/xchain-ripple'
import { SOL_DECIMALS, SOLAsset, SOLChain } from '@xchainjs/xchain-solana'

import { TRONChain } from '@xchainjs/xchain-tron'
import { baseAmount, isValidBN, bn, Chain } from '@xchainjs/xchain-util'
import { array as A, function as FP, option as O } from 'fp-ts'

import { AssetBTC, AssetETH, AssetDASH, AssetAETH, AssetZEC } from '../../../../shared/utils/asset'
import { isSupportedChain } from '../../../../shared/utils/chain'
import {
  AssetRuneNative,
  THORChain,
  CACAO_DECIMAL,
  MAYAChain,
  GAIAChain,
  BTC_DECIMAL,
  BTCChain,
  DASH_DECIMAL,
  DASHChain,
  ZEC_DECIMAL,
  ZECChain
} from '../../../../shared/utils/chainIds'
import { convertBaseAmountDecimal, THORCHAIN_DECIMAL } from '../../../helpers/assetHelper'
import { eqChain } from '../../../helpers/fp/eq'
import { MAYA_POOL_ADDRESS, MAYA_PRICE_POOL } from '../../../helpers/poolHelperMaya'
import { AssetWithAmount } from '../../../types/asgardex'
import { InboundAddress } from '../../mayachain/types'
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

export const { toPoolBalance, toPoolData, toPoolsData } = createPoolDataHelpers(CACAO_DECIMAL)

export const { getPricePools, pricePoolSelectorFromRD } = createPricePoolHelpers(() => MAYA_PRICE_POOL, toPoolData)

export const inboundToPoolAddresses = createInboundToPoolAddresses(MAYAChain, () => MAYA_POOL_ADDRESS)

/**
 * Helper to get outbound fees by given `outbound_fee` and `chain`
 *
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
    O.map(bn),
    // Valid BigNumbers only
    O.chain(O.fromPredicate(isValidBN)),
    // Convert fee values to `BaseAmount` to put into `AssetWithAmount`
    O.chain((value) => {
      if (!isSupportedChain(chain)) return O.none

      switch (chain) {
        case BCHChain:
        case GAIAChain:
        case DOGEChain:
        case BSCChain:
        case AVAXChain:
        case BASEChain:
        case LTCChain:
        case XRPChain:
        case TRONChain:
          return O.none
        case BTCChain:
          return O.some({
            amount: baseAmount(value, BTC_DECIMAL),
            asset: AssetBTC
          })
        case DASHChain:
          return O.some({
            amount: baseAmount(value, DASH_DECIMAL),
            asset: AssetDASH
          })
        case ETHChain: {
          return O.some({
            // Conversion of decimal needed: 1e10 (by default in MayaChain) -> 1e18 (ETH)
            amount: convertBaseAmountDecimal(baseAmount(value, CACAO_DECIMAL), ETH_GAS_ASSET_DECIMAL),
            asset: AssetETH
          })
        }
        case THORChain:
          return O.some({
            amount: baseAmount(value, THORCHAIN_DECIMAL),
            asset: AssetRuneNative
          })
        case ADAChain:
          return O.some({
            amount: baseAmount(value, ADA_DECIMALS),
            asset: ADAAsset
          })
        case SOLChain:
          return O.some({
            amount: baseAmount(value, SOL_DECIMALS),
            asset: SOLAsset
          })
        case ARBChain: {
          return O.some({
            // Conversion of decimal needed: 1e10 (by default in MayaChain) -> 1e18 (ARB)
            amount: convertBaseAmountDecimal(baseAmount(value, CACAO_DECIMAL), ARB_GAS_ASSET_DECIMAL),
            asset: AssetAETH
          })
        }
        case ZECChain:
          return O.some({
            amount: baseAmount(value, ZEC_DECIMAL),
            asset: AssetZEC
          })
        // 'MAYAChain can be ignored - fees for asset side only
        case MAYAChain:
          return O.none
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
