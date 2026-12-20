// Tests for the Midgard url, health and network info service shared by THORChain and MAYAChain
// (`./factory/service`). MAYA used stricter, older rules until it moved to this factory (roadmap item 88):
// it switched to a fallback without checking it, rejected a Midgard a few blocks behind, and reported
// an unhealthy Midgard as a success. The cases marked "MAYA change" cover those differences.
import * as RD from '@devexperts/remote-data-ts'
import { Network } from '@xchainjs/xchain-client'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiUrls } from '../../../shared/api/types'
import { ErrorId } from '../wallet/types'
import { createMidgardService } from './factory/service'

const PRIMARY = 'https://primary'
const FALLBACK = 'https://fallback'

const healthy = { database: true, inSync: true, scannerHeight: '100', lastThorNode: { height: 100 } }
const lagging = { database: true, inSync: false, scannerHeight: '80', lastThorNode: { height: 100 } }
const farBehind = { database: true, inSync: false, scannerHeight: '10', lastThorNode: { height: 100 } }
const noDatabase = { database: false, inSync: true, scannerHeight: '100', lastThorNode: { height: 100 } }

type HealthReply = typeof healthy | 'down'

const urls = (mainnet: string): ApiUrls => ({ mainnet, stagenet: 'https://stagenet', testnet: 'https://testnet' })

const setup = ({
  health,
  fallback = FALLBACK,
  networkData = () => Promise.resolve({ data: { bondingAPY: '0.1' } })
}: {
  health: Record<string, HealthReply>
  fallback?: string
  networkData?: () => Promise<{ data: unknown }>
}) => {
  let stored = urls(PRIMARY)
  const storedUrls$ = new Rx.BehaviorSubject(stored)
  const getHealth = vi.fn((url: string) =>
    health[url] === 'down' || health[url] === undefined
      ? Promise.reject(new Error(`${url} is down`))
      : Promise.resolve({ data: health[url] })
  )
  const getNetworkData = vi.fn(networkData)
  const service = createMidgardService({
    storedUrls$,
    getStoredUrls: () => stored,
    storeUrls: (next) => {
      stored = next
      storedUrls$.next(next)
    },
    fallbackUrls: { mainnet: fallback, stagenet: '', testnet: '' },
    network$: Rx.of(Network.Mainnet),
    // a fake client: only the two calls the service makes
    getMidgardDefaultApi: (url: string) => ({ getHealth: () => getHealth(url), getNetworkData }) as never,
    healthInterval$: Rx.of(0)
  })
  return { service, getHealth, getNetworkData, getStored: () => stored }
}

const firstSuccess = <E, A>(stream$: Rx.Observable<RD.RemoteData<E, A>>) =>
  Rx.firstValueFrom(stream$.pipe(RxOp.filter(RD.isSuccess)))

const firstDone = <E, A>(stream$: Rx.Observable<RD.RemoteData<E, A>>) =>
  Rx.firstValueFrom(stream$.pipe(RxOp.filter((rd) => RD.isSuccess(rd) || RD.isFailure(rd))))

describe('services/midgard: shared Midgard service', () => {
  afterEach(() => vi.useRealTimers())

  describe('midgardUrl$', () => {
    it('keeps a healthy primary without asking the fallback', async () => {
      const { service, getHealth } = setup({ health: { [PRIMARY]: healthy, [FALLBACK]: healthy } })
      expect(await firstSuccess(service.midgardUrl$)).toEqual(RD.success(PRIMARY))
      expect(getHealth).not.toHaveBeenCalledWith(FALLBACK)
    })

    it('keeps a primary a few blocks behind (MAYA change: it used to switch)', async () => {
      const { service } = setup({ health: { [PRIMARY]: lagging, [FALLBACK]: healthy } })
      expect(await firstSuccess(service.midgardUrl$)).toEqual(RD.success(PRIMARY))
    })

    it('switches to a healthy fallback when the primary is down or far behind', async () => {
      for (const primary of ['down', farBehind, noDatabase] as HealthReply[]) {
        const { service } = setup({ health: { [PRIMARY]: primary, [FALLBACK]: healthy } })
        expect(await firstSuccess(service.midgardUrl$)).toEqual(RD.success(FALLBACK))
      }
    })

    it('keeps the primary when the fallback is down too (MAYA change: it used to switch to it)', async () => {
      const { service } = setup({ health: { [PRIMARY]: 'down', [FALLBACK]: 'down' } })
      expect(await firstSuccess(service.midgardUrl$)).toEqual(RD.success(PRIMARY))
    })

    it('uses the primary without probing when no fallback is configured', async () => {
      const { service, getHealth } = setup({ health: {}, fallback: '' })
      expect(await firstSuccess(service.midgardUrl$)).toEqual(RD.success(PRIMARY))
      expect(getHealth).not.toHaveBeenCalled()
    })

    it('follows a url set by the user', async () => {
      const { service, getStored } = setup({ health: { 'https://custom': healthy }, fallback: '' })
      service.setMidgardUrl('https://custom', Network.Mainnet)
      expect(getStored()).toEqual(urls('https://custom'))
      expect(await firstSuccess(service.midgardUrl$)).toEqual(RD.success('https://custom'))
    })
  })

  describe('checkMidgardUrl$', () => {
    it('accepts a healthy or slightly lagging Midgard (MAYA change: lagging was rejected)', async () => {
      const { service } = setup({ health: { [PRIMARY]: healthy, [FALLBACK]: lagging } })
      expect(await firstDone(service.checkMidgardUrl$(PRIMARY))).toEqual(RD.success(PRIMARY))
      expect(await firstDone(service.checkMidgardUrl$(FALLBACK))).toEqual(RD.success(FALLBACK))
    })

    it('rejects an unhealthy or unreachable Midgard', async () => {
      const { service } = setup({ health: { [PRIMARY]: farBehind, [FALLBACK]: 'down' } })
      expect(await firstDone(service.checkMidgardUrl$(PRIMARY))).toEqual(RD.failure(Error('Midgard is unhealthy')))
      expect(RD.isFailure(await firstDone(service.checkMidgardUrl$(FALLBACK)))).toBe(true)
    })
  })

  describe('healthStatus$', () => {
    it('is true for a usable Midgard', async () => {
      const { service } = setup({ health: { [PRIMARY]: healthy }, fallback: '' })
      expect(await firstDone(service.healthStatus$)).toEqual(RD.success(true))
    })

    it('fails for an unhealthy Midgard (MAYA change: it was a success(false), shown as online)', async () => {
      const { service } = setup({ health: { [PRIMARY]: farBehind }, fallback: '' })
      expect(RD.isFailure(await firstDone(service.healthStatus$))).toBe(true)
    })
  })

  describe('validateNode$', () => {
    it('passes when Midgard answers and fails with VALIDATE_NODE when it does not', async () => {
      const ok = setup({ health: { [PRIMARY]: healthy }, fallback: '' })
      expect(await firstDone(ok.service.validateNode$())).toEqual(RD.success(true))

      const down = setup({ health: { [PRIMARY]: 'down' }, fallback: '' })
      expect(await firstDone(down.service.validateNode$())).toEqual(
        RD.failure({ errorId: ErrorId.VALIDATE_NODE, msg: `${PRIMARY} is down` })
      )
    })
  })

  describe('networkInfo$', () => {
    it('loads network info from the resolved url', async () => {
      const { service, getNetworkData } = setup({ health: { [PRIMARY]: healthy }, fallback: '' })
      expect(await firstDone(service.networkInfo$)).toEqual(RD.success({ bondingAPY: '0.1' }))
      expect(getNetworkData).toHaveBeenCalledTimes(1)
    })

    // The error is caught before the retry step, so a failed request is not retried (THOR and MAYA alike)
    it('ends as a failure after one failing request', async () => {
      const { service, getNetworkData } = setup({
        health: { [PRIMARY]: healthy },
        fallback: '',
        networkData: () => Promise.reject(new Error('boom'))
      })
      expect(await firstDone(service.networkInfo$)).toEqual(RD.failure(Error('boom')))
      expect(getNetworkData).toHaveBeenCalledTimes(1)
    })
  })
})
