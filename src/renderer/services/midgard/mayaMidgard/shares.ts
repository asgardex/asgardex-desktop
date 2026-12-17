import { DefaultApi } from '@xchainjs/xchain-mayamidgard'

import { THORCHAIN_DECIMAL } from '../../../helpers/assetHelper'
import { createSharesService as createSharesServiceFactory } from '../factory/shares'
import { MidgardUrlLD } from '../midgardTypes'

// MAYA Midgard reports `assetAdded` in 1e8 for every asset, like THORChain. Only CACAO amounts are
// 1e10 (`CACAO_DECIMAL`); `assetAdded` was read with it before, which made it 100x too small.
export const createSharesService = (
  midgardUrl$: MidgardUrlLD,
  getMidgardDefaultApi: (basePath: string) => DefaultApi
) => createSharesServiceFactory(midgardUrl$, getMidgardDefaultApi, { assetAddedDecimal: THORCHAIN_DECIMAL })
