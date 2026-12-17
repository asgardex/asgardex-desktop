import { DefaultApi } from '@xchainjs/xchain-mayamidgard'
import { AnyAsset, assetToString } from '@xchainjs/xchain-util'
import * as Rx from 'rxjs'

import { DEFAULT_GET_POOLS_PERIOD_MAYA } from '../../../const'
import { InboundAddressesLD } from '../../mayachain/types'
import { createPoolsService as createSharedPoolsService, getStoredSelectedPricePoolAsset } from '../factory/pools'
import { MidgardUrlLD, SelectedPoolAsset } from '../midgardTypes'
import { PoolsService } from './types'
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
    defaultPoolsPeriod: DEFAULT_GET_POOLS_PERIOD_MAYA,
    // MAYAChain's Midgard stores asset identifiers fully uppercase and rejects EIP-55 checksum casing with
    // HTTP 400. ETH token assets are EIP-55 internally (via ethers.getAddress), so uppercase them here.
    midgardAssetString: (asset: AnyAsset) => assetToString(asset).toUpperCase(),
    getPoolAssetDetail,
    toPoolsData,
    getPricePools,
    pricePoolSelector,
    pricePoolSelectorFromRD,
    inboundToPoolAddresses,
    getOutboundAssetFeeByChain
  })

export { createPoolsService, getStoredSelectedPricePoolAsset as getSelectedPricePool }
