import { DefaultApi } from '@xchainjs/xchain-midgard'
import { assetToString } from '@xchainjs/xchain-util'
import * as Rx from 'rxjs'

import { DEFAULT_GET_POOLS_PERIOD } from '../../../const'
import { InboundAddressesLD } from '../../thorchain/types'
import { createPoolsService as createSharedPoolsService, getStoredSelectedPricePoolAsset } from '../factory/pools'
import { MidgardUrlLD, PoolsService, SelectedPoolAsset } from '../midgardTypes'
import {
  getOutboundAssetFeeByChain,
  getPoolAssetDetail,
  getPricePools,
  inboundToPoolAddresses,
  pricePoolSelector,
  pricePoolSelectorFromRD,
  toPoolsData
} from './utils'

const createPoolsService = (params: {
  midgardUrl$: MidgardUrlLD
  getMidgardDefaultApi: (basePath: string) => DefaultApi
  selectedPoolAsset$: Rx.Observable<SelectedPoolAsset>
  loadInboundAddresses$: () => InboundAddressesLD
  inboundAddressesShared$: InboundAddressesLD
}): PoolsService =>
  createSharedPoolsService(params, {
    defaultPoolsPeriod: DEFAULT_GET_POOLS_PERIOD,
    // THORChain's Midgard takes asset strings as they are
    midgardAssetString: assetToString,
    getPoolAssetDetail,
    toPoolsData,
    getPricePools,
    pricePoolSelector,
    pricePoolSelectorFromRD,
    inboundToPoolAddresses,
    getOutboundAssetFeeByChain
  })

export { createPoolsService, getStoredSelectedPricePoolAsset as getSelectedPricePool }
