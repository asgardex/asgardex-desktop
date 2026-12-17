import * as RD from '@devexperts/remote-data-ts'
import { Network } from '@xchainjs/xchain-client'
import { Health, Network as NetworkInfo } from '@xchainjs/xchain-midgard'
import { function as FP } from 'fp-ts'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'

import { ApiUrls } from '../../../../shared/api/types'
import { isMidgardUsable } from '../../../../shared/midgard/health'
import { eqApiUrls } from '../../../helpers/fp/eq'
import { liveData } from '../../../helpers/rx/liveData'
import { triggerStream } from '../../../helpers/stateHelper'
import { MIDGARD_MAX_RETRY } from '../../const'
import { ErrorId } from '../../wallet/types'
import {
  CheckMidgardUrlHandler,
  HealthLD,
  MidgardStatusLD,
  MidgardUrlLD,
  NetworkInfoLD,
  NetworkInfoRD,
  ValidateNodeLD
} from '../midgardTypes'

/** The part of a protocol's Midgard client that the service uses */
export type MidgardServiceApi = {
  getHealth(): Promise<{ data: Health }>
  getNetworkData(): Promise<{ data: NetworkInfo }>
}

export type MidgardServiceDeps<Api extends MidgardServiceApi> = {
  /** Stored Midgard urls of the protocol */
  storedUrls$: Rx.Observable<ApiUrls>
  /** Current stored Midgard urls of the protocol (or its defaults) */
  getStoredUrls: () => ApiUrls
  storeUrls: (urls: ApiUrls) => void
  /** Used when the stored url of a network is not usable */
  fallbackUrls: ApiUrls
  network$: Rx.Observable<Network>
  getMidgardDefaultApi: (basePath: string) => Api
  /** Ticks of the health re-probe; every 5 minutes by default */
  healthInterval$?: Rx.Observable<number>
}

/**
 * Exponential backoff retry strategy
 * Retries with delays: 1s, 2s, 4s (for 3 retries)
 */
const retryWithBackoff = <T>(maxRetries: number = MIDGARD_MAX_RETRY) =>
  RxOp.retryWhen<T>((errors) =>
    errors.pipe(
      RxOp.scan((retryCount, error) => {
        if (retryCount >= maxRetries) {
          throw error
        }
        return retryCount + 1
      }, 0),
      RxOp.delayWhen((retryCount) => {
        // Exponential backoff: 1s, 2s, 4s, 8s...
        const delayMs = Math.pow(2, retryCount - 1) * 1000
        return Rx.timer(delayMs)
      })
    )
  )

/**
 * Midgard url, health and network info of a protocol (THORChain or MAYAChain)
 */
export const createMidgardService = <Api extends MidgardServiceApi>({
  storedUrls$,
  getStoredUrls,
  storeUrls,
  fallbackUrls,
  network$,
  getMidgardDefaultApi,
  // 5-minute interval used for health-driven fallback re-probing + `healthStatus$`
  healthInterval$ = Rx.timer(0 /* no delay for first value */, 5 * 60 * 1000 /* others are delayed by 5 min  */)
}: MidgardServiceDeps<Api>) => {
  // `TriggerStream` to reload Midgard
  const { stream$: reloadMidgardUrl$, trigger: reloadMidgardUrl } = triggerStream()

  /**
   * Stream of Midgard urls (from storage)
   */
  const getMidgardUrl$ = FP.pipe(
    Rx.combineLatest([storedUrls$, reloadMidgardUrl$]),
    RxOp.map(([urls, _]) => urls),
    RxOp.distinctUntilChanged(eqApiUrls.equals)
  )

  /**
   * Updates Midgard url and stores it persistently
   */
  const setMidgardUrl = (url: string, network: Network) => {
    storeUrls({ ...getStoredUrls(), [network]: url })
  }

  /**
   * Probes a Midgard URL via /v2/health. Resolves true when the database is up and
   * the scanner is in sync or only a few blocks behind, false on any error/timeout.
   */
  const probeMidgardHealth$ = (url: string): Rx.Observable<boolean> =>
    Rx.from(getMidgardDefaultApi(url).getHealth()).pipe(
      RxOp.timeout(8000),
      RxOp.map(({ data }) => isMidgardUsable(data)),
      RxOp.catchError(() => Rx.of(false))
    )

  const fallbackUrlForNetwork = (network: Network): string => fallbackUrls[network] ?? ''

  /**
   * Midgard url with transparent fallback.
   *
   * When a fallback is configured, probe the primary and keep it when it is usable.
   * Switch only when the fallback itself answers. A dead fallback must not replace
   * a reachable primary: `midgard.thorchain.network` does not resolve, and Liquify
   * often reports `inSync: false` while still serving data.
   * `distinctUntilChanged` + `shareReplay(1)` ensures downstream subscribers
   * only see a value change when the resolved URL actually changes.
   */
  const midgardUrl$: MidgardUrlLD = Rx.combineLatest([network$, getMidgardUrl$, healthInterval$]).pipe(
    RxOp.switchMap(([network, midgardUrl]) => {
      const primary = midgardUrl[network]
      const fallback = fallbackUrlForNetwork(network)
      if (!fallback || fallback === primary) return Rx.of(RD.success(primary))
      return probeMidgardHealth$(primary).pipe(
        RxOp.switchMap((ok) => {
          if (ok) return Rx.of(RD.success(primary))
          return probeMidgardHealth$(fallback).pipe(
            RxOp.map((fallbackOk) => RD.success(fallbackOk ? fallback : primary))
          )
        })
      )
    }),
    RxOp.distinctUntilChanged((a, b) => RD.isSuccess(a) && RD.isSuccess(b) && a.value === b.value),
    RxOp.shareReplay(1)
  )

  /**
   * Loads data of `NetworkInfo`
   */
  const loadNetworkInfo$ = (): Rx.Observable<NetworkInfoRD> =>
    FP.pipe(
      midgardUrl$,
      liveData.chain((endpoint) =>
        FP.pipe(
          Rx.from(getMidgardDefaultApi(endpoint).getNetworkData()), // Convert Promise to Observable
          RxOp.map((response) => RD.success(response.data)), // Extract data from AxiosResponse
          RxOp.startWith(RD.pending),
          RxOp.catchError((e: Error) => Rx.of(RD.failure(e))),
          retryWithBackoff(MIDGARD_MAX_RETRY)
        )
      )
    )

  // `TriggerStream` to reload `NetworkInfo`
  const { stream$: reloadNetworkInfo$, trigger: reloadNetworkInfo } = triggerStream()

  /**
   * State of `NetworkInfo`, it will be loaded data by first subscription only
   */
  const networkInfo$: NetworkInfoLD = reloadNetworkInfo$.pipe(
    // start request
    RxOp.switchMap(loadNetworkInfo$),
    // cache it to avoid reloading data by every subscription
    RxOp.shareReplay(1)
  )

  const health$: HealthLD = FP.pipe(
    midgardUrl$,
    liveData.chain((endpoint) =>
      FP.pipe(
        Rx.from(getMidgardDefaultApi(endpoint).getHealth()), // Convert Promise to Observable
        RxOp.map((response) => RD.success(response.data)), // Extract data from AxiosResponse
        RxOp.startWith(RD.pending),
        RxOp.catchError((e: Error) => Rx.of(RD.failure(e)))
      )
    )
  )

  const validateNode$ = (): ValidateNodeLD =>
    health$.pipe(
      liveData.map((_) => true),
      liveData.mapLeft((error) => ({
        errorId: ErrorId.VALIDATE_NODE,
        msg: error?.message ?? error.toString()
      })),
      RxOp.startWith(RD.initial)
    )

  const checkMidgardUrl$: CheckMidgardUrlHandler = (url, intl) =>
    FP.pipe(
      Rx.from(getMidgardDefaultApi(url).getHealth()),
      RxOp.map((result) => {
        if (isMidgardUsable(result.data)) return RD.success(url)

        return RD.failure(
          Error(
            intl?.formatMessage({ id: 'midgard.url.error.unhealthy' }, { endpoint: '/health' }) ||
              'Midgard is unhealthy'
          )
        )
      }),
      RxOp.catchError((_: Error) =>
        Rx.of(
          RD.failure(
            Error(`${intl?.formatMessage({ id: 'midgard.url.error.invalid' })} || 'Midgard can't be accessed'`)
          )
        )
      )
    )

  const healthStatus$: MidgardStatusLD = FP.pipe(
    Rx.combineLatest([midgardUrl$, healthInterval$]),
    RxOp.map(([urlRD, _]) => urlRD),
    liveData.chain((url) => checkMidgardUrl$(url)),
    liveData.map((_) => true)
  )

  return {
    midgardUrl$,
    reloadMidgardUrl,
    setMidgardUrl,
    networkInfo$,
    reloadNetworkInfo,
    validateNode$,
    checkMidgardUrl$,
    healthStatus$
  }
}
