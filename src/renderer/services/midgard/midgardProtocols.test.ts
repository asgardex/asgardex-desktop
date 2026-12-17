// Characterisation tests for the THOR and MAYA Midgard `common`, `actions` and `shares` modules.
// Both protocols must keep these exact behaviours while their code moves to the shared factories in
// `./factory` (roadmap item 88). Each case runs once per protocol.
import * as RD from '@devexperts/remote-data-ts'
import { option as O } from 'fp-ts'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AssetBTC, AssetETH } from '../../../shared/utils/asset'
import { ErrorId } from '../wallet/types'
import { createActionsService as createMayaActionsService } from './mayaMidgard/actions'
import * as mayaCommon from './mayaMidgard/common'
import { createSharesService as createMayaSharesService } from './mayaMidgard/shares'
import { LoadActionsParams, PoolShare } from './midgardTypes'
import { createActionsService as createThorActionsService } from './thorMidgard/actions'
import * as thorCommon from './thorMidgard/common'
import { createSharesService as createThorSharesService } from './thorMidgard/shares'

// The protocol factories are typed against their own generated Midgard clients. The tests hand
// them a minimal fake client, so they go through these loose signatures.
type AnyRD = RD.RemoteData<unknown, unknown>
type CreateActions = (
  url$: Rx.Observable<RD.RemoteData<Error, string>>,
  getApi: (basePath: string) => unknown
) => { getActions$: (p: LoadActionsParams) => Rx.Observable<AnyRD> }
type CreateShares = (
  url$: Rx.Observable<RD.RemoteData<Error, string>>,
  getApi: (basePath: string) => unknown
) => { shares$: (address: string) => Rx.Observable<RD.RemoteData<Error, PoolShare[]>> }

const URL$ = Rx.of(RD.success('http://midgard'))

const collect = <T>(stream$: Rx.Observable<T>, count: number): Promise<T[]> =>
  Rx.firstValueFrom(stream$.pipe(RxOp.take(count), RxOp.toArray()))

const apiAction = {
  date: '1700000000000000000',
  height: '123',
  status: 'success',
  pools: ['BTC.BTC'],
  type: 'addLiquidity',
  in: [{ address: 'bc1-sender', txID: 'IN-TX', coins: [{ asset: 'BTC.BTC', amount: '9925000' }] }],
  out: [],
  metadata: {}
}

describe('services/midgard (THOR and MAYA): common', () => {
  const protocols = [
    ['THOR', thorCommon, mayaCommon],
    ['MAYA', mayaCommon, thorCommon]
  ] as const

  afterEach(() => {
    thorCommon.setSelectedPoolAsset(O.none)
    mayaCommon.setSelectedPoolAsset(O.none)
  })

  it.each(protocols)('%s: selected pool asset and its chain follow setSelectedPoolAsset', async (_, common) => {
    common.setSelectedPoolAsset(O.some(AssetBTC))
    expect(await Rx.firstValueFrom(common.selectedPoolAsset$)).toEqual(O.some(AssetBTC))
    expect(await Rx.firstValueFrom(common.selectedPoolChain$)).toEqual(O.some(AssetBTC.chain))
  })

  it.each(protocols)('%s: setting the same asset again does not emit again', async (_, common) => {
    const emitted: unknown[] = []
    const sub = common.selectedPoolAsset$.subscribe((v) => emitted.push(v))
    common.setSelectedPoolAsset(O.some(AssetETH))
    common.setSelectedPoolAsset(O.some({ ...AssetETH }))
    sub.unsubscribe()
    expect(emitted).toEqual([O.none, O.some(AssetETH)])
  })

  it.each(protocols)('%s: has its own state, separate from the other protocol', async (_, common, other) => {
    common.setSelectedPoolAsset(O.some(AssetBTC))
    expect(await Rx.firstValueFrom(other.selectedPoolAsset$)).toEqual(O.none)
  })
})

describe('services/midgard (THOR and MAYA): actions', () => {
  const protocols = [
    // THOR's client takes an extra `txType` argument (the requested TxType) after `type`.
    ['THOR', createThorActionsService, (requestType: unknown, type: unknown) => [requestType, type]],
    ['MAYA', createMayaActionsService, (requestType: unknown) => [requestType]]
  ] as const

  it.each(protocols)('%s: passes the request to getActions', async (_, create, typeArgs) => {
    const getActions = vi.fn(() => Promise.resolve({ data: { actions: [], count: '0' } }))
    const { getActions$ } = (create as unknown as CreateActions)(URL$, () => ({ getActions }))
    await collect(
      getActions$({
        page: 2,
        itemsPerPage: 10,
        type: 'DEPOSIT',
        addresses: ['a1', 'a2'],
        txid: 'TX',
        asset: 'BTC.BTC'
      }),
      2
    )
    expect(getActions).toHaveBeenCalledWith(
      'a1,a2',
      'TX',
      'BTC.BTC',
      ...typeArgs('addLiquidity', 'DEPOSIT'),
      undefined,
      10,
      20
    )
  })

  it.each(protocols)('%s: emits pending, then the mapped page', async (_, create) => {
    const getActions = () => Promise.resolve({ data: { actions: [apiAction], count: '7' } })
    const { getActions$ } = (create as unknown as CreateActions)(URL$, () => ({ getActions }))
    const [first, second] = await collect(getActions$({ page: 0, itemsPerPage: 5 }), 2)
    expect(RD.isPending(first)).toBe(true)
    expect(RD.isSuccess(second)).toBe(true)
    const page = (second as RD.RemoteSuccess<{ total: number; actions: Array<Record<string, unknown>> }>).value
    expect(page.total).toBe(7)
    expect(page.actions).toHaveLength(1)
    expect(page.actions[0].type).toBe('DEPOSIT')
    expect(page.actions[0].date).toEqual(new Date(1700000000000))
  })

  it.each(protocols)('%s: a failed request becomes an empty page, not an error', async (_, create) => {
    const getActions = () => Promise.reject(new Error('network'))
    const { getActions$ } = (create as unknown as CreateActions)(URL$, () => ({ getActions }))
    const [, second] = await collect(getActions$({ page: 0, itemsPerPage: 5 }), 2)
    expect(second).toEqual(RD.success({ actions: [], total: 0 }))
  })

  it.each(protocols)('%s: an unavailable Midgard URL is a GET_ACTIONS failure', async (_, create) => {
    const { getActions$ } = (create as unknown as CreateActions)(Rx.of(RD.failure(Error('no url'))), () => ({}))
    const result = await Rx.firstValueFrom(getActions$({ page: 0, itemsPerPage: 5 }))
    expect(result).toEqual(RD.failure({ errorId: ErrorId.GET_ACTIONS, msg: 'API is not available' }))
  })
})

describe('services/midgard (THOR and MAYA): shares', () => {
  const protocols = [
    ['THOR', createThorSharesService],
    ['MAYA', createMayaSharesService]
  ] as const

  const memberPools = [
    { pool: 'BTC.BTC', liquidityUnits: '100', runeAddress: 'rune-a', assetAddress: 'bc1-a', assetAdded: '9925000' },
    { pool: 'ETH.ETH', liquidityUnits: '50', runeAddress: '', assetAddress: '0xabc', assetAdded: '3970000' },
    { pool: 'not a pool', liquidityUnits: '1', runeAddress: 'rune-a', assetAddress: 'x', assetAdded: '1' }
  ]

  const sharesOf = async (create: unknown, getMemberDetail: (address: string) => Promise<unknown>) => {
    const { shares$ } = (create as CreateShares)(URL$, () => ({ getMemberDetail }))
    return Rx.firstValueFrom(shares$('member-address').pipe(RxOp.filter((rd) => !RD.isPending(rd))))
  }

  it.each(protocols)('%s: maps member pools to shares and drops invalid pool names', async (_, create) => {
    const getMemberDetail = vi.fn(() => Promise.resolve({ data: { pools: memberPools } }))
    const result = await sharesOf(create, getMemberDetail)
    expect(getMemberDetail).toHaveBeenCalledWith('member-address')
    expect(RD.isSuccess(result)).toBe(true)
    const shares = (result as RD.RemoteSuccess<PoolShare[]>).value
    expect(
      shares.map(({ asset, type, units, runeAddress, assetAddress }) => ({
        pool: `${asset.chain}.${asset.symbol}`,
        type,
        units: units.toString(),
        runeAddress,
        assetAddress
      }))
    ).toEqual([
      { pool: 'BTC.BTC', type: 'sym', units: '100', runeAddress: O.some('rune-a'), assetAddress: O.some('bc1-a') },
      { pool: 'ETH.ETH', type: 'asym', units: '50', runeAddress: O.none, assetAddress: O.some('0xabc') }
    ])
  })

  it.each(protocols)('%s: assetAdded is read in 1e8 units', async (_, create) => {
    const result = await sharesOf(create, () => Promise.resolve({ data: { pools: memberPools } }))
    const [btc] = (result as RD.RemoteSuccess<PoolShare[]>).value
    expect(btc.assetAddedAmount.amount().toString()).toBe('9925000')
    expect(btc.assetAddedAmount.decimal).toBe(8)
  })

  it.each(protocols)('%s: 404 and 503 mean no shares', async (_, create) => {
    for (const status of [404, 503]) {
      const result = await sharesOf(create, () => Promise.reject({ response: { status } }))
      expect(result).toEqual(RD.success([]))
    }
  })

  it.each(protocols)('%s: any other error is a failure', async (_, create) => {
    const result = await sharesOf(create, () => Promise.reject({ response: { status: 500 } }))
    expect(RD.isFailure(result)).toBe(true)
  })
})
