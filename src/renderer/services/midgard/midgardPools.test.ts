// Characterisation tests for the THOR and MAYA Midgard pools services. Both protocols must keep these
// exact behaviours while their code moves to the shared factory in `./factory` (roadmap item 88).
// Each case runs once per protocol; `expected` holds what differs between them.
import * as RD from '@devexperts/remote-data-ts'
import { assetToString, Chain } from '@xchainjs/xchain-util'
import { option as O } from 'fp-ts'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AssetBTC, AssetCacao, AssetRuneNative } from '../../../shared/utils/asset'
import { MAYAChain, THORChain } from '../../../shared/utils/chainIds'
import { AssetUSDC } from '../../const'
import { ErrorId } from '../wallet/types'
import { createPoolsService as createMayaPoolsService } from './mayaMidgard/pools'
import { createPoolsService as createThorPoolsService } from './thorMidgard/pools'

type AnyRD = RD.RemoteData<unknown, unknown>
type AnyLD = Rx.Observable<AnyRD>
type PoolsService = {
  poolsState$: AnyLD
  pendingPoolsState$: AnyLD
  allPoolDetails$: AnyLD
  setPoolsPeriod: (period: string) => void
  selectedPoolDetail$: AnyLD
  poolStatsDetail$: AnyLD
  getPoolLiquidityHistory$: (p: { interval?: string; from?: number; to?: number }) => AnyLD
  apiGetSwapHistory$: (p: { poolAsset?: unknown; interval?: string; count?: number }) => AnyLD
  apiGetDepthHistory$: (p: { poolAsset: unknown; interval?: string; count?: number }) => AnyLD
  haltedChains$: AnyLD
  pausedLPChains$: AnyLD
  poolAddressesByChain$: (chain: Chain) => AnyLD
  outboundAssetFeeByChain$: (chain: Chain) => AnyLD
  validatePool$: (poolAddress: unknown, chain: Chain) => AnyLD
  setSelectedPricePoolAsset: (asset: unknown) => void
  selectedPricePool$: Rx.Observable<{ asset: never }>
}
type CreatePools = (params: {
  midgardUrl$: Rx.Observable<RD.RemoteData<Error, string>>
  getMidgardDefaultApi: (basePath: string) => unknown
  selectedPoolAsset$: Rx.Observable<O.Option<unknown>>
  loadInboundAddresses$: () => AnyLD
  inboundAddressesShared$: AnyLD
}) => PoolsService

const pool = (asset: string, depth = '100000000') => ({
  asset,
  assetDepth: depth,
  runeDepth: depth,
  assetPrice: '2',
  assetPriceUSD: '3',
  status: 'available'
})

const inbound = [
  {
    chain: 'BTC',
    address: 'bc1-vault',
    router: '',
    halted: false,
    chain_lp_actions_paused: true,
    gas_rate: '10',
    outbound_fee: '1500',
    dust_threshold: '1000'
  },
  {
    chain: 'ETH',
    address: '0x-vault',
    router: '0x-router',
    halted: true,
    chain_lp_actions_paused: false,
    gas_rate: '5',
    outbound_fee: '2000',
    dust_threshold: '0'
  }
]

const protocols = [
  {
    name: 'THOR',
    create: createThorPoolsService as unknown as CreatePools,
    // price pools are sorted by weight: RUNE ranks above BTC, CACAO below it
    pricePools: [assetToString(AssetRuneNative), 'BTC.BTC', assetToString(AssetUSDC)],
    nativePricePool: assetToString(AssetRuneNative),
    protocol: THORChain,
    // THOR sends asset strings to Midgard as they are; MAYA uppercases them (its Midgard rejects EIP-55
    // casing). `midgardUsdc` is also how each Midgard names the pool in its responses.
    midgardUsdc: assetToString(AssetUSDC)
  },
  {
    name: 'MAYA',
    create: createMayaPoolsService as unknown as CreatePools,
    pricePools: ['BTC.BTC', assetToString(AssetCacao), assetToString(AssetUSDC).toUpperCase()],
    nativePricePool: assetToString(AssetCacao),
    protocol: MAYAChain,
    midgardUsdc: assetToString(AssetUSDC).toUpperCase()
  }
] as const

const fakeApi = (usdc: string) => ({
  getPools: vi.fn((status?: string) =>
    Promise.resolve({
      data:
        status === 'staged'
          ? [pool('BTC.BTC')]
          : [pool('BTC.BTC', '200000000'), pool(usdc, '300000000'), pool('XYZ.NOPE')]
    })
  ),
  getPool: vi.fn((asset: string) => Promise.resolve({ data: pool(asset) })),
  getPoolStats: vi.fn(() => Promise.resolve({ data: { asset: 'stats' } })),
  getEarningsHistory: vi.fn(() => Promise.resolve({ data: { meta: { pools: [] } } })),
  getLiquidityHistory: vi.fn(() => Promise.resolve({ data: { liquidity: 'history' } })),
  getSwapHistory: vi.fn(() => Promise.resolve({ data: { swap: 'history' } })),
  getDepthHistory: vi.fn(() => Promise.resolve({ data: { depth: 'history' } }))
})

const setup = ({ create, midgardUsdc }: (typeof protocols)[number], selectedPoolAsset: O.Option<unknown> = O.none) => {
  const api = fakeApi(midgardUsdc)
  const service = create({
    midgardUrl$: Rx.of(RD.success('http://midgard')),
    getMidgardDefaultApi: () => api,
    selectedPoolAsset$: new Rx.BehaviorSubject(selectedPoolAsset),
    loadInboundAddresses$: () => Rx.of(RD.success(inbound)),
    inboundAddressesShared$: Rx.of(RD.success(inbound))
  })
  return { api, service }
}

const firstDone = (stream$: AnyLD) =>
  Rx.firstValueFrom(stream$.pipe(RxOp.filter((rd) => RD.isSuccess(rd) || RD.isFailure(rd))))

const success = async (stream$: AnyLD) => {
  const rd = await firstDone(stream$)
  if (!RD.isSuccess(rd)) throw Error(`expected success, got ${JSON.stringify(rd)}`)
  return rd.value as Record<string, unknown>
}

describe.each(protocols)('services/midgard $name: pools', (expected) => {
  afterEach(() => localStorage.clear())

  it('poolsState$ loads available pools for the 30d period and keeps supported chains only', async () => {
    const { api, service } = setup(expected)
    const state = await success(service.poolsState$)

    expect(api.getPools).toHaveBeenCalledWith('available', '30d')
    expect((state.poolAssets as unknown[]).map((a) => assetToString(a as never))).toEqual([
      'BTC.BTC',
      expected.midgardUsdc
    ])
    expect(Object.keys(state.poolsData as object)).toEqual(['BTC.BTC', expected.midgardUsdc])
    expect((state.assetDetails as Array<{ assetPrice: { toString: () => string } }>)[0].assetPrice.toString()).toBe('2')
    const pricePools = O.toNullable(state.pricePools as O.Option<Array<{ asset: never }>>) ?? []
    expect(pricePools.map(({ asset }) => assetToString(asset))).toEqual(expected.pricePools)
  })

  it('setPoolsPeriod reloads pools for the new period', async () => {
    const { api, service } = setup(expected)
    await success(service.poolsState$)
    service.setPoolsPeriod('7d')
    await success(service.poolsState$)
    expect(api.getPools).toHaveBeenLastCalledWith('available', '7d')
  })

  it('pendingPoolsState$ loads staged pools', async () => {
    const { api, service } = setup(expected)
    const state = await success(service.pendingPoolsState$)
    expect(api.getPools).toHaveBeenCalledWith('staged', '30d')
    expect((state.poolAssets as unknown[]).map((a) => assetToString(a as never))).toEqual(['BTC.BTC'])
  })

  it('allPoolDetails$ loads all pools without a status', async () => {
    const { api, service } = setup(expected)
    const details = (await success(service.allPoolDetails$)) as unknown as Array<{ asset: string }>
    expect(api.getPools).toHaveBeenCalledWith(undefined, '30d')
    expect(details.map(({ asset }) => asset)).toEqual(['BTC.BTC', expected.midgardUsdc])
  })

  it('sends the selected pool to Midgard in the protocol casing', async () => {
    const { api, service } = setup(expected, O.some(AssetUSDC))

    await success(service.selectedPoolDetail$)
    expect(api.getPool).toHaveBeenCalledWith(expected.midgardUsdc, '30d')

    await success(service.poolStatsDetail$)
    expect(api.getPoolStats).toHaveBeenCalledWith(expected.midgardUsdc, 'all')

    await success(service.getPoolLiquidityHistory$({ interval: 'day' }))
    expect(api.getLiquidityHistory).toHaveBeenCalledWith(expected.midgardUsdc, 'day', undefined, undefined, undefined)

    await success(service.apiGetSwapHistory$({ poolAsset: AssetUSDC, interval: 'hour', count: 3 }))
    expect(api.getSwapHistory).toHaveBeenCalledWith(expected.midgardUsdc, 'hour', 3, undefined, undefined)

    await success(service.apiGetDepthHistory$({ poolAsset: AssetUSDC, interval: 'week', count: 2 }))
    expect(api.getDepthHistory).toHaveBeenCalledWith(expected.midgardUsdc, 'week', 2, undefined, undefined)
  })

  it('falls back to the native price pool until pools are loaded, then picks the USD pool', async () => {
    const { service } = setup(expected)
    const [first] = await Rx.firstValueFrom(service.selectedPricePool$.pipe(RxOp.take(1), RxOp.toArray()))
    expect(assetToString(first.asset)).toBe(expected.nativePricePool)
    await success(service.poolsState$)
    const latest = await Rx.firstValueFrom(service.selectedPricePool$)
    expect(assetToString(latest.asset)).toBe(expected.pricePools[2])
  })

  it('stores the selected price pool in the protocol casing', () => {
    const { service } = setup(expected)
    service.setSelectedPricePoolAsset(AssetUSDC)
    expect(localStorage.getItem('asgdx-price-pool')).toBe(expected.midgardUsdc)
  })

  it('reads halted and LP-paused chains from the inbound addresses', async () => {
    const { service } = setup(expected)
    expect(await success(service.haltedChains$)).toEqual(['ETH'])
    expect(await success(service.pausedLPChains$)).toEqual(['BTC'])
  })

  it('pool addresses carry the protocol and its outbound fee', async () => {
    const { service } = setup(expected)
    const btc = await success(service.poolAddressesByChain$('BTC'))
    expect(btc).toMatchObject({ protocol: expected.protocol, chain: 'BTC', address: 'bc1-vault', router: O.none })

    const fee = await success(service.outboundAssetFeeByChain$('BTC'))
    expect(assetToString(fee.asset as never)).toBe(assetToString(AssetBTC))
    expect((fee.amount as { amount: () => { toString: () => string } }).amount().toString()).toBe('1500')

    const missing = await firstDone(service.poolAddressesByChain$('DOGE'))
    expect(RD.isFailure(missing)).toBe(true)
  })

  it('validatePool$ fails for a halted chain and passes for a matching vault', async () => {
    const { service } = setup(expected)

    const halted = await firstDone(service.validatePool$({ address: '0x-vault', router: O.some('0x-router') }, 'ETH'))
    expect(halted).toEqual(
      RD.failure({
        errorId: ErrorId.VALIDATE_POOL,
        msg: 'Trading for pools on ETH chain(s) is halted for maintenance.'
      })
    )

    const ok = await firstDone(
      service.validatePool$({ protocol: expected.protocol, chain: 'BTC', address: 'bc1-vault', router: O.none }, 'BTC')
    )
    expect(ok).toEqual(RD.success(true))
  })
})
