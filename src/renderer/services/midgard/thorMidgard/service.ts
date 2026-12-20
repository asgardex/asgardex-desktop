import { Network } from '@xchainjs/xchain-client'
import { Configuration, MidgardApi } from '@xchainjs/xchain-midgard'
import { function as FP, option as O } from 'fp-ts'
import * as Rx from 'rxjs'

import { DEFAULT_MIDGARD_URLS, FALLBACK_MIDGARD_URLS } from '../../../../shared/midgard/const'
import { triggerStream, TriggerStream$ } from '../../../helpers/stateHelper'
import { network$ } from '../../app/service'
import { getStorageState, modifyStorage, midgard$ } from '../../storage/common'
import { inboundAddressesShared$, loadInboundAddresses$ } from '../../thorchain'
import { createMidgardService } from '../factory/service'
import {
  CheckMidgardUrlHandler,
  MidgardStatusLD,
  MidgardUrlLD,
  NetworkInfoLD,
  SelectedPoolAsset,
  ValidateNodeLD
} from '../midgardTypes'
import { createActionsService } from './actions'
import { selectedPoolAsset$, setSelectedPoolAsset } from './common'
import { createPoolsService } from './pools'
import { createSharesService } from './shares'

/**
 * Helper to get `DefaultApi` instance for Midgard using custom basePath
 */
const getMidgardDefaultApi = (basePath: string) =>
  new MidgardApi(
    new Configuration({
      basePath
    })
  )

const midgard = createMidgardService({
  storedUrls$: midgard$,
  getStoredUrls: () =>
    FP.pipe(
      getStorageState(),
      O.map(({ midgard: midgardUrls }) => midgardUrls),
      O.getOrElse(() => DEFAULT_MIDGARD_URLS)
    ),
  storeUrls: (midgardUrls) => modifyStorage(O.some({ midgard: midgardUrls })),
  fallbackUrls: FALLBACK_MIDGARD_URLS,
  network$,
  getMidgardDefaultApi
})

const { midgardUrl$ } = midgard

// `TriggerStream` to reload chart data handled on view (not service) level only
export const { stream$: reloadChartDataUI$, trigger: reloadChartDataUI } = triggerStream()

export const { checkMidgardUrl$ } = midgard

type MidgardService = {
  networkInfo$: NetworkInfoLD
  reloadNetworkInfo: FP.Lazy<void>
  setSelectedPoolAsset: (p: SelectedPoolAsset) => void
  selectedPoolAsset$: Rx.Observable<SelectedPoolAsset>
  reloadChartDataUI: FP.Lazy<void>
  reloadChartDataUI$: TriggerStream$
  apiEndpoint$: MidgardUrlLD
  reloadApiEndpoint: FP.Lazy<void>
  setMidgardUrl: (url: string, network: Network) => void
  checkMidgardUrl$: CheckMidgardUrlHandler
  pools: ReturnType<typeof createPoolsService>
  shares: ReturnType<typeof createSharesService>
  actions: ReturnType<typeof createActionsService>
  healthStatus$: MidgardStatusLD
  validateNode$: () => ValidateNodeLD
}
/**
 * Service object with all "public" functions and observables we want to provide
 */
export const service: MidgardService = {
  networkInfo$: midgard.networkInfo$,
  reloadNetworkInfo: midgard.reloadNetworkInfo,
  reloadChartDataUI,
  reloadChartDataUI$,
  setSelectedPoolAsset,
  selectedPoolAsset$,
  apiEndpoint$: midgardUrl$,
  reloadApiEndpoint: midgard.reloadMidgardUrl,
  setMidgardUrl: midgard.setMidgardUrl,
  checkMidgardUrl$,
  healthStatus$: midgard.healthStatus$,
  validateNode$: midgard.validateNode$,
  pools: createPoolsService({
    midgardUrl$,
    getMidgardDefaultApi,
    selectedPoolAsset$,
    loadInboundAddresses$,
    inboundAddressesShared$
  }),
  shares: createSharesService(midgardUrl$, getMidgardDefaultApi),
  actions: createActionsService(midgardUrl$, getMidgardDefaultApi)
}
