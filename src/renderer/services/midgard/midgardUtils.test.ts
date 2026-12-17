// Characterisation tests for the THOR and MAYA Midgard pool helpers in `thorMidgard/utils.ts` and
// `mayaMidgard/utils.ts`. Both protocols must keep these exact behaviours while the shared code moves to
// `./factory/utils` (roadmap item 88). Each case runs once per protocol; `expected` holds what differs.
// `getOutboundAssetFeeByChain` is not covered here: it stays separate per protocol.
import * as RD from '@devexperts/remote-data-ts'
import { assetToString } from '@xchainjs/xchain-util'
import { option as O } from 'fp-ts'
import { describe, expect, it } from 'vitest'

import { AssetCacao, AssetETH, AssetRuneNative } from '../../../shared/utils/asset'
import { CACAO_DECIMAL, MAYAChain, THORChain } from '../../../shared/utils/chainIds'
import { AssetUSDC, AssetUSDT, PRICE_POOLS_WHITELIST } from '../../const'
import * as mayaUtils from './mayaMidgard/utils'
import * as thorUtils from './thorMidgard/utils'

type Utils = typeof thorUtils

const protocols = [
  { name: 'THOR', utils: thorUtils, native: AssetRuneNative, protocol: THORChain, decimal: 8 },
  {
    name: 'MAYA',
    utils: mayaUtils as unknown as Utils,
    native: AssetCacao,
    protocol: MAYAChain,
    decimal: CACAO_DECIMAL
  }
] as const

const detail = (asset: string, depth: string, assetPrice = '1') => ({
  asset,
  assetDepth: depth,
  runeDepth: depth,
  assetPrice
})

const details = [
  detail('BTC.BTC', '500', '60000'),
  detail('ETH.ETH', '400', '3000'),
  detail(assetToString(AssetUSDC), '300'),
  detail(assetToString(AssetUSDT), '900'),
  detail('BTC', '1')
]

const inbound = [
  {
    chain: 'BTC',
    address: 'bc1-vault',
    router: '',
    halted: false,
    gas_rate: '10',
    outbound_fee: '1500',
    dust_threshold: '1000'
  },
  {
    chain: 'ETH',
    address: '0x-vault',
    router: '0x-router',
    halted: true,
    gas_rate: '5',
    outbound_fee: '2000',
    dust_threshold: '0'
  }
] as unknown as Parameters<Utils['inboundToPoolAddresses']>[0]

describe.each(protocols)('services/midgard $name: utils', (expected) => {
  const { utils } = expected

  it('builds price pools from the whitelist, the deepest USD pool and the native pool, by weight', () => {
    const pools = utils.getPricePools(details, PRICE_POOLS_WHITELIST)
    expect(pools.map(({ asset }) => assetToString(asset)).sort()).toEqual(
      [assetToString(expected.native), 'BTC.BTC', 'ETH.ETH', assetToString(AssetUSDT)].sort()
    )
    const btc = pools.find(({ asset }) => assetToString(asset) === 'BTC.BTC')
    expect(btc?.poolData.assetBalance.amount().toString()).toBe('500')
    expect(btc?.poolData.assetBalance.decimal).toBe(expected.decimal)
  })

  it('selects a price pool: the asked one, else a USD pool, else the first', () => {
    const pools = utils.getPricePools(details, PRICE_POOLS_WHITELIST)
    expect(assetToString(utils.pricePoolSelector(pools, O.some(AssetETH)).asset)).toBe('ETH.ETH')
    expect(assetToString(utils.pricePoolSelector(pools, O.some(AssetUSDC)).asset)).toBe(assetToString(AssetUSDT))
    const noUsd = utils.getPricePools(details.slice(0, 2), PRICE_POOLS_WHITELIST)
    expect(utils.pricePoolSelector(noUsd, O.none).asset).toEqual(noUsd[0].asset)
  })

  it('falls back to the native price pool while pools are not loaded', () => {
    expect(utils.pricePoolSelectorFromRD(RD.pending, O.some(AssetETH)).asset).toEqual(expected.native)
    const pricePools = utils.getPricePools(details, PRICE_POOLS_WHITELIST)
    const loaded = RD.success({ pricePools: O.some(pricePools) }) as Parameters<Utils['pricePoolSelectorFromRD']>[0]
    expect(assetToString(utils.pricePoolSelectorFromRD(loaded, O.some(AssetETH)).asset)).toBe('ETH.ETH')
  })

  it('reads pool depths with the protocol decimal', () => {
    expect(utils.toPoolBalance('12345').decimal).toBe(expected.decimal)
    const data = utils.toPoolsData(details.slice(0, 2))
    expect(Object.keys(data)).toEqual(['BTC.BTC', 'ETH.ETH'])
    expect(data['BTC.BTC'].dexBalance.amount().toString()).toBe('500')
    expect(data['BTC.BTC'].dexBalance.decimal).toBe(expected.decimal)
    expect(utils.toPoolData(details[1]).assetBalance.decimal).toBe(expected.decimal)
  })

  it('finds pool details by asset, ignoring case, with and without a map', () => {
    const usdcLower = { ...AssetUSDC, symbol: AssetUSDC.symbol.toLowerCase() }
    expect(utils.getPoolDetail(details, usdcLower)).toEqual(O.some(details[2]))
    expect(utils.getPoolDetail(details, AssetCacao)).toEqual(O.none)
    const map = utils.createPoolDetailsMap(details)
    expect(utils.getPoolDetailFromMap(map, usdcLower)).toEqual(O.some(details[2]))
    expect(utils.getPoolDetailFromMap(map, AssetCacao)).toEqual(O.none)
  })

  it('maps inbound addresses to pool addresses of the protocol, native address first', () => {
    const addresses = utils.inboundToPoolAddresses(inbound)
    expect(addresses.map(({ protocol, chain, address }) => [protocol, chain, address])).toEqual([
      [expected.protocol, expected.protocol, ''],
      [expected.protocol, 'BTC', 'bc1-vault'],
      [expected.protocol, 'ETH', '0x-vault']
    ])
    expect(addresses[1]).toMatchObject({ router: O.none, halted: false, gasRate: '10', outboundFee: '1500' })
    expect(addresses[2]).toMatchObject({ router: O.some('0x-router'), halted: true, dustThreshold: '0' })
    expect(utils.getPoolAddressesByChain(addresses, 'ETH')).toEqual(O.some(addresses[2]))
    expect(utils.getPoolAddressesByChain(addresses, 'DOGE')).toEqual(O.none)
  })

  it('maps asset details and periods', () => {
    expect(
      utils.getPoolAssetsDetail(details).map(({ asset, assetPrice }) => [assetToString(asset), assetPrice.toString()])
    ).toEqual([
      ['BTC.BTC', '60000'],
      ['ETH.ETH', '3000'],
      [assetToString(AssetUSDC), '1'],
      [assetToString(AssetUSDT), '1']
    ])
    expect(utils.getPoolAssetDetail(details[4])).toEqual(O.none)
    expect(utils.filterPoolAssets(['BTC.BTC', 'BTC'])).toEqual(['BTC.BTC', 'BTC'])
    expect(
      (['all', '365d', '180d', '100d', '90d', '30d', '7d', '24h', '1h'] as const).map((p) =>
        utils.poolsPeriodToPoolPeriod(p as never)
      )
    ).toEqual(['all', '365d', '180d', '100d', '90d', '30d', '7d', '24h', '1h'])
    expect(() => utils.poolsPeriodToPoolPeriod('2y' as never)).toThrow('Unexpected period: 2y')
  })
})
