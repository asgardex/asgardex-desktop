// Midgard can split one LP position over two member rows: the addressed row that recorded the add and a
// row with no addresses and negative units that recorded the withdrawals. Only their sum matches the node.
// Real MAYA examples (2026-12-17): ETH.ETH +809248469757585 / -809248469757585 with 0 units on MAYANode,
// and +104797709315657 / -104787229544725 with 10479770932 units on MAYANode.
// `shares$` nets such rows into the position and leaves out positions with no units.
import * as RD from '@devexperts/remote-data-ts'
import * as Rx from 'rxjs'
import { describe, expect, it } from 'vitest'

import { createSharesService as createMayaSharesService } from './mayaMidgard/shares'
import { PoolShare } from './midgardTypes'
import { createSharesService as createThorSharesService } from './thorMidgard/shares'

type MemberPool = {
  pool: string
  liquidityUnits: string
  runeAddress: string
  assetAddress: string
  assetAdded: string
}

const row = (pool: string, liquidityUnits: string, runeAddress = '', assetAddress = '', assetAdded = '0') => ({
  pool,
  liquidityUnits,
  runeAddress,
  assetAddress,
  assetAdded
})

const loadShares = async (create: unknown, pools: MemberPool[]) => {
  const api = { getMemberDetail: () => Promise.resolve({ data: { pools } }) }
  const { shares$ } = (
    create as (
      url$: unknown,
      getApi: unknown
    ) => { shares$: (a: string) => Rx.Observable<RD.RemoteData<Error, PoolShare[]>> }
  )(Rx.of(RD.success('http://midgard')), () => api)
  const result = await Rx.firstValueFrom(shares$('rune-addr').pipe(Rx.filter(RD.isSuccess)))
  return result.value.map(({ asset, units, type }) => [`${asset.chain}.${asset.symbol}`, type, units.toString()])
}

describe.each([
  ['THOR', createThorSharesService],
  ['MAYA', createMayaSharesService]
])('%s shares$: member units', (_, create) => {
  it('leaves out a position whose withdrawals cancel its add', async () => {
    const shares = await loadShares(create, [
      row('ETH.ETH', '-809248469757585'),
      row('ETH.ETH', '809248469757585', 'rune-addr', 'asset-addr', '547720976'),
      row('BTC.BTC', '5678', 'rune-addr', '')
    ])
    expect(shares).toEqual([['BTC.BTC', 'asym', '5678']])
  })

  it('keeps what is left of a partly withdrawn position, whichever row comes first', async () => {
    expect(
      await loadShares(create, [
        row('ETH.ETH', '104797709315657', 'rune-addr', 'asset-addr'),
        row('ETH.ETH', '-104787229544725')
      ])
    ).toEqual([['ETH.ETH', 'sym', '10479770932']])
    expect(
      await loadShares(create, [
        row('ETH.ETH', '-104787229544725'),
        row('ETH.ETH', '104797709315657', 'rune-addr', 'asset-addr')
      ])
    ).toEqual([['ETH.ETH', 'sym', '10479770932']])
  })

  it('nets the withdrawals into the sym position when the pool also has an asym one', async () => {
    expect(
      await loadShares(create, [
        row('ETH.ETH', '300', 'rune-addr', ''),
        row('ETH.ETH', '-1000'),
        row('ETH.ETH', '1000', 'rune-addr', 'asset-addr')
      ])
    ).toEqual([['ETH.ETH', 'asym', '300']])
  })

  it('leaves out rows with no units left, and keeps positive rows as they are', async () => {
    expect(
      await loadShares(create, [
        row('ETH.ETH', '-1234', 'rune-addr', 'asset-addr'),
        row('BNB.BNB', '0', 'rune-addr', ''),
        row('BTC.BTC', '5678', 'rune-addr', 'asset-addr')
      ])
    ).toEqual([['BTC.BTC', 'sym', '5678']])
  })
})
