// Characterisation tests for the THOR and MAYA Midgard action mapping. Both protocols must keep these
// exact behaviours while the code moves to `./factory/action.utils` (roadmap item 88).
import { assetToString } from '@xchainjs/xchain-util'
import { describe, expect, it } from 'vitest'

import { AssetBTC } from '../../../shared/utils/asset'
import * as mayaUtils from './mayaMidgard/action.utils'
import * as thorUtils from './thorMidgard/action.utils'

const apiAction = {
  date: '1700000000000000000',
  height: '123',
  status: 'success',
  pools: ['BTC.BTC'],
  type: 'addLiquidity',
  in: [
    {
      address: 'bc1-sender',
      txID: 'IN-TX',
      coins: [
        { asset: 'BTC.BTC', amount: '9925000' },
        { asset: 'not an asset', amount: '1' }
      ]
    }
  ],
  out: [{ address: 'thor1-out', txID: '', coins: [] }],
  metadata: { addLiquidity: { liquidityUnits: '42' } }
}

describe.each([
  ['THOR', thorUtils],
  ['MAYA', mayaUtils]
] as const)('services/midgard %s: action utils', (_, utils) => {
  it('maps an action: type, date in ms, valid coins only, and keeps the other fields', () => {
    const action = (utils.mapAction as (a: unknown) => Record<string, unknown>)(apiAction)
    expect(action.type).toBe('DEPOSIT')
    expect(action.date).toEqual(new Date(1700000000000))
    expect(action.height).toBe('123')
    expect(action.status).toBe('success')
    expect(action.pools).toEqual(['BTC.BTC'])
    expect(action.metadata).toEqual({ addLiquidity: { liquidityUnits: '42' } })

    const [txIn] = action.in as Array<{
      address: string
      txID: string
      values: Array<{ asset: never; amount: { amount: () => { toString: () => string } } }>
    }>
    expect(txIn.address).toBe('bc1-sender')
    expect(txIn.txID).toBe('IN-TX')
    expect(txIn.values.map(({ asset, amount }) => [assetToString(asset), amount.amount().toString()])).toEqual([
      [assetToString(AssetBTC), '9925000']
    ])
    expect(action.out).toEqual([{ address: 'thor1-out', txID: '', coins: [], values: [] }])
  })

  it('maps tx types from and to Midgard', () => {
    const mapType = (type: string) => (utils.mapAction as (a: unknown) => { type: string })({ ...apiAction, type }).type
    expect(['swap', 'withdraw', 'refund', 'send', 'bond', 'runePoolDeposit', 'unknownThing'].map(mapType)).toEqual([
      'SWAP',
      'WITHDRAW',
      'REFUND',
      'SEND',
      'BOND',
      'RUNEPOOLDEPOSIT',
      'UNKNOWN'
    ])
    expect(
      (['DEPOSIT', 'SWAP', 'WITHDRAW', 'DONATE', 'REFUND', 'SEND', 'BOND', 'ALL', undefined] as const).map((type) =>
        utils.getRequestType(type)
      )
    ).toEqual(['addLiquidity', 'swap', 'withdraw', 'donate', 'refund', 'send', undefined, undefined, undefined])
  })
})
