import { DefaultApi } from '@xchainjs/xchain-midgard'

import { THORCHAIN_DECIMAL } from '../../../helpers/assetHelper'
import { createSharesService as createSharesServiceFactory } from '../factory/shares'
import { MidgardUrlLD } from '../midgardTypes'

// Midgard reports `assetAdded` in 1e8 for every asset
export const createSharesService = (
  midgardUrl$: MidgardUrlLD,
  getMidgardDefaultApi: (basePath: string) => DefaultApi
) => createSharesServiceFactory(midgardUrl$, getMidgardDefaultApi, { assetAddedDecimal: THORCHAIN_DECIMAL })
