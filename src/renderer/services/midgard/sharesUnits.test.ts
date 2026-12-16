// `shares$` must never hand out negative liquidity units: every LP Shares value (ownership, asset,
// rune, price, total) is derived from them, so a negative member value from Midgard would be shown
// as a negative position. Negative units are displayed as 0; positive units pass through unchanged.
import * as RD from '@devexperts/remote-data-ts'
import * as Rx from 'rxjs'
import { describe, expect, it } from 'vitest'

import { createSharesService as createMayaSharesService } from './mayaMidgard/shares'
import { PoolShare } from './midgardTypes'
import { createSharesService as createThorSharesService } from './thorMidgard/shares'

const memberPools = [
  { pool: 'ETH.ETH', liquidityUnits: '-1234', runeAddress: 'rune-addr', assetAddress: 'asset-addr', assetAdded: '0' },
  { pool: 'BTC.BTC', liquidityUnits: '5678', runeAddress: 'rune-addr', assetAddress: '', assetAdded: '0' }
]

describe('services/midgard shares$: liquidity units are never negative', () => {
  it.each([
    ['THOR', createThorSharesService],
    ['MAYA', createMayaSharesService]
  ])('%s: negative units become 0, positive units are unchanged', async (_, create) => {
    const api = { getMemberDetail: () => Promise.resolve({ data: { pools: memberPools } }) }
    const { shares$ } = (
      create as (
        url$: unknown,
        getApi: unknown
      ) => { shares$: (a: string) => Rx.Observable<RD.RemoteData<Error, PoolShare[]>> }
    )(Rx.of(RD.success('http://midgard')), () => api)

    const result = await Rx.firstValueFrom(shares$('rune-addr').pipe(Rx.filter(RD.isSuccess)))

    const units = result.value.map(({ asset, units }) => [`${asset.chain}.${asset.symbol}`, units.toString()])
    expect(units).toEqual([
      ['ETH.ETH', '0'],
      ['BTC.BTC', '5678']
    ])
  })
})
