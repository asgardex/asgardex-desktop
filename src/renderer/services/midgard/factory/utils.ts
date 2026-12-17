import * as RD from '@devexperts/remote-data-ts'
import {
  assetFromString,
  bnOrZero,
  baseAmount,
  assetToString,
  BaseAmount,
  AnyAsset,
  Chain
} from '@xchainjs/xchain-util'
import { array as A, function as FP, nonEmptyArray as NEA, option as O, predicate as P } from 'fp-ts'

import { optionFromNullableString } from '../../../../shared/utils/fp'
import { isUSDAsset } from '../../../helpers/assetHelper'
import { eqAsset, eqChain } from '../../../helpers/fp/eq'
import { ordPricePool } from '../../../helpers/fp/ord'
import { PricePoolAssets, PricePoolAsset } from '../../../views/pools/Pools.types'
import {
  PoolAssetDetails as PoolAssetsDetail,
  SelectedPricePoolAsset,
  PoolAssetDetail,
  PoolAddress,
  PoolAddresses,
  PoolsDataMap,
  GetPoolsPeriodEnum,
  GetPoolPeriodEnum,
  PricePools,
  PricePool,
  PoolData
} from '../midgardTypes'

/** `PoolDetail` fields read here, typed alike in THORChain's and MAYAChain's Midgard clients */
type PoolAssetFields = { asset: string }
type PoolDepthFields = { asset: string; assetDepth: string; runeDepth: string }

/** Inbound address fields read here, typed alike in THORNode's and MAYANode's clients */
type InboundAddressFields = {
  chain: Chain
  address: string
  router?: string
  halted: boolean
  gas_rate?: string
  outbound_fee?: string
  dust_threshold?: string
}

/**
 * The pool with the most RUNE (or CACAO) depth; the last one wins a tie
 */
export const getDeepestPool = <PD extends { runeDepth: string }>(pools: PD[]): O.Option<PD> =>
  pools.reduce((acc: O.Option<PD>, pool: PD) => {
    const runeDepth = bnOrZero(pool.runeDepth)
    const prev = O.toNullable(acc)
    return runeDepth.isGreaterThanOrEqualTo(bnOrZero(prev?.runeDepth)) ? O.some(pool) : acc
  }, O.none)

/**
 * Selector to get a `PricePool` from a list of `PricePools` by a given `PricePoolAsset`
 *
 * It will always return a `PricePool`:
 * - (1) `PricePool` from list of pools (if available)
 * - (2) OR a USD pool (if available in list of pools)
 * - (3) OR the first pool of the list
 */
export const pricePoolSelector = (pools: PricePools, oAsset: O.Option<PricePoolAsset>): PricePool =>
  FP.pipe(
    oAsset,
    // (1) Check if `PricePool` is available in `PricePools`
    O.chainNullableK((asset) => pools.find((pool) => eqAsset.equals(pool.asset, asset))),
    // (2) If (1) fails, check if USD pool is available in `PricePools`
    O.fold(() => O.fromNullable(pools.find((pool) => isUSDAsset(pool.asset))), O.some),
    // (3) If (2) fails, return the first entry in pools list
    O.getOrElse(() => NEA.head(pools))
  )

/**
 * `PoolData` helpers of a protocol: its Midgard pool depths are read with `decimal`
 */
export const createPoolDataHelpers = (decimal: number) => {
  /**
   * Converts a `BaseAmount` string into a `PoolData` balance
   */
  const toPoolBalance = (baseAmountString: string): BaseAmount => baseAmount(baseAmountString, decimal)

  /**
   * Transforms `PoolDetail` into `PoolData` (provided by `asgardex-util`)
   */
  const toPoolData = ({ assetDepth, runeDepth }: Pick<PoolDepthFields, 'assetDepth' | 'runeDepth'>): PoolData => ({
    assetBalance: toPoolBalance(assetDepth),
    dexBalance: toPoolBalance(runeDepth)
  })

  /**
   * Converts `PoolDetails` to `PoolsDataMap`
   * Keys of the end HasMap is PoolDetails[i].asset
   */
  const toPoolsData = (poolDetails: PoolDepthFields[]): PoolsDataMap =>
    poolDetails.reduce<PoolsDataMap>((acc, cur) => ({ ...acc, [cur.asset]: toPoolData(cur) }), {})

  return { toPoolBalance, toPoolData, toPoolsData }
}

/**
 * Price pool helpers of a protocol: its native price pool is always a price pool and the fallback while pools load.
 * It is read on use, not when the helpers are created: `helpers/poolHelper*` and the protocol `utils` import each
 * other, so the constant is not defined yet while the protocol `utils` module loads.
 */
export const createPricePoolHelpers = (
  getNativePricePool: () => PricePool,
  toPoolData: (detail: Pick<PoolDepthFields, 'assetDepth' | 'runeDepth'>) => PoolData
) => {
  const getPricePools = <PD extends PoolDepthFields>(details: PD[], whitelist: PricePoolAssets): PricePools => {
    const oUSDPricePool: O.Option<PricePool> = FP.pipe(
      whitelist,
      A.filter(isUSDAsset),
      (usdAssets) =>
        details.filter((detail) =>
          usdAssets.find((asset) => detail.asset.toLowerCase() === assetToString(asset).toLowerCase())
        ),
      getDeepestPool,
      O.chain((detail) =>
        FP.pipe(
          assetFromString(detail.asset),
          O.fromNullable,
          O.map((asset) => ({
            asset,
            poolData: toPoolData(detail)
          }))
        )
      )
    )

    const pricePoolAssets: PricePoolAssets = FP.pipe(whitelist, A.filter(P.not(isUSDAsset)))

    return FP.pipe(
      details,
      // filter details for using assets in whitelist only
      A.filterMap((detail) => {
        const asset = pricePoolAssets.find((asset) => detail.asset === assetToString(asset))
        return asset ? O.some(detail) : O.none
      }),
      // Map `PoolDetail` -> `PricePool`
      A.filterMap((detail: PD): O.Option<PricePool> =>
        FP.pipe(
          assetFromString(detail.asset),
          O.fromNullable,
          O.map((asset) => ({
            asset,
            poolData: toPoolData(detail)
          }))
        )
      ),
      // Add USD price pool (if available)
      (pricePools) =>
        FP.pipe(
          oUSDPricePool,
          O.map((usdPricePool) => [...pricePools, usdPricePool]),
          O.getOrElse(() => pricePools)
        ),
      // Add the protocol's native price pool
      A.append(getNativePricePool()),
      // sort by weights
      NEA.sort(ordPricePool),
      // reverse to start with hihger weight
      NEA.reverse
    )
  }

  /**
   * Similar to `pricePoolSelector`, but taking `PoolsStateRD` instead of `PoolsState`
   */
  const pricePoolSelectorFromRD = (
    poolsRD: RD.RemoteData<Error, { pricePools: O.Option<PricePools> }>,
    selectedPricePoolAsset: SelectedPricePoolAsset
  ): PricePool =>
    FP.pipe(
      RD.toOption(poolsRD),
      O.chain((pools) => pools.pricePools),
      O.map((pricePools) => pricePoolSelector(pricePools, selectedPricePoolAsset)),
      O.getOrElse(getNativePricePool)
    )

  return { getPricePools, pricePoolSelectorFromRD }
}

/**
 * Maps a protocol's inbound addresses to its `PoolAddresses`, with its native pool address first
 * (read on use, see `createPricePoolHelpers`)
 */
export const createInboundToPoolAddresses =
  (protocol: Chain, getNativePoolAddress: () => PoolAddress) =>
  (addresses: InboundAddressFields[]): PoolAddresses =>
    FP.pipe(
      addresses,
      A.map(({ address, router, chain, halted, gas_rate, outbound_fee, dust_threshold }) => ({
        protocol,
        chain,
        address,
        router: optionFromNullableString(router),
        halted,
        gasRate: gas_rate,
        outboundFee: outbound_fee,
        dustThreshold: dust_threshold
      })),
      // Add "empty" native "pool address" - we never had such pool, but do need it to calculate tx
      A.prepend(getNativePoolAddress())
    )

/**
 * Creates a normalized key for asset lookups (case-insensitive)
 */
const createAssetKey = (chain: string, symbol: string, ticker: string): string =>
  `${chain.toUpperCase()}:${symbol.toUpperCase()}:${ticker.toUpperCase()}`

/**
 * Creates a Map from PoolDetails for O(1) lookups
 * Use this when performing multiple lookups on the same details array
 */
export const createPoolDetailsMap = <PD extends PoolAssetFields>(details: PD[]): Map<string, PD> => {
  const map = new Map<string, PD>()

  for (const detail of details) {
    const parsed = assetFromString(detail.asset)
    if (parsed) {
      const key = createAssetKey(parsed.chain, parsed.symbol, parsed.ticker)
      map.set(key, detail)
    }
  }

  return map
}

/**
 * Gets a `PoolDetail` by given Asset from a pre-built Map (O(1) lookup)
 */
export const getPoolDetailFromMap = <PD>(detailsMap: Map<string, PD>, asset: AnyAsset): O.Option<PD> => {
  const key = createAssetKey(asset.chain, asset.symbol, asset.ticker)
  return O.fromNullable(detailsMap.get(key))
}

/**
 * Gets a `PoolDetail by given Asset
 * It returns `None` if no `PoolDetail` has been found
 * Adjusted to handle synth assets
 *
 * Note: For repeated lookups on the same details array, use createPoolDetailsMap + getPoolDetailFromMap for O(1) performance
 */
export const getPoolDetail = <PD extends PoolAssetFields>(details: PD[], asset: AnyAsset): O.Option<PD> => {
  const key = createAssetKey(asset.chain, asset.symbol, asset.ticker)

  for (const detail of details) {
    const parsed = assetFromString(detail.asset)
    if (parsed) {
      const detailKey = createAssetKey(parsed.chain, parsed.symbol, parsed.ticker)
      if (detailKey === key) {
        return O.some(detail)
      }
    }
  }

  return O.none
}

/**
 * Filter out mini tokens from pool assets
 */
export const filterPoolAssets = (poolAssets: string[]) => {
  return poolAssets.filter((poolAsset) => assetFromString(poolAsset) || { symbol: '' })
}

export const getPoolAddressesByChain = (addresses: PoolAddresses, chain: Chain): O.Option<PoolAddress> =>
  FP.pipe(
    addresses,
    A.findFirst((address) => eqChain.equals(address.chain, chain))
  )

export const getPoolAssetDetail = ({
  asset: assetString,
  assetPrice
}: {
  asset: string
  assetPrice: string
}): O.Option<PoolAssetDetail> =>
  FP.pipe(
    assetString,
    assetFromString,
    O.fromNullable,
    O.map((asset) => ({
      asset,
      assetPrice: bnOrZero(assetPrice)
    }))
  )

export const getPoolAssetsDetail: (_: Array<{ asset: string; assetPrice: string }>) => PoolAssetsDetail = (
  poolDetails
) => FP.pipe(poolDetails, A.filterMap(getPoolAssetDetail))
export const poolsPeriodToPoolPeriod = (period: GetPoolsPeriodEnum): GetPoolPeriodEnum => {
  switch (period) {
    case GetPoolsPeriodEnum.All:
      return GetPoolPeriodEnum.All
    case GetPoolsPeriodEnum._365d:
      return GetPoolPeriodEnum._365d
    case GetPoolsPeriodEnum._180d:
      return GetPoolPeriodEnum._180d
    case GetPoolsPeriodEnum._100d:
      return GetPoolPeriodEnum._100d
    case GetPoolsPeriodEnum._90d:
      return GetPoolPeriodEnum._90d
    case GetPoolsPeriodEnum._30d:
      return GetPoolPeriodEnum._30d
    case GetPoolsPeriodEnum._7d:
      return GetPoolPeriodEnum._7d
    case GetPoolsPeriodEnum._24h:
      return GetPoolPeriodEnum._24h
    case GetPoolsPeriodEnum._1h:
      return GetPoolPeriodEnum._1h
    default:
      throw new Error(`Unexpected period: ${period}`)
  }
}
