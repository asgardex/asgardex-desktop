import { Address, AnyAsset, Asset, assetToString, baseAmount } from '@xchainjs/xchain-util'
import { array as A, function as FP, option as O } from 'fp-ts'

import { eqAsset, eqOAddress } from '../../../helpers/fp/eq'
import { PoolShare, PoolShares } from '../midgardTypes'

/**
 * Midgard can split one LP position over two member rows: the addressed row that recorded the add, and a
 * row with no addresses and negative units that recorded the withdrawals. Only their sum matches the node.
 * Adds each row without addresses to the pool's `sym` row (or its first addressed row), then leaves out
 * every position with no units left.
 */
export const netMemberShares = (shares: PoolShares): PoolShares => {
  const hasAddress = ({ runeAddress, assetAddress }: PoolShare) => O.isSome(runeAddress) || O.isSome(assetAddress)
  const netted = shares.filter(hasAddress).map((share) => ({ ...share }))

  for (const share of shares.filter((share) => !hasAddress(share))) {
    const samePool = netted.filter(({ asset }) => eqAsset.equals(asset, share.asset))
    const target = samePool.find(({ type }) => type === 'sym') ?? samePool[0]
    if (target) {
      target.units = target.units.plus(share.units)
      target.assetAddedAmount = baseAmount(
        target.assetAddedAmount.amount().plus(share.assetAddedAmount.amount()),
        target.assetAddedAmount.decimal
      )
    } else {
      netted.push({ ...share })
    }
  }

  return netted.filter(({ units }) => units.gt(0))
}

/**
 * Combines 'asym` + `sym` `Poolshare`'s of an `Asset` into a single `Poolshare` for this `Asset`
 *
 * @returns `PoolShares` List of combined `PoolShare` items for each `Asset`
 *
 * Uses Map for O(1) lookups instead of O(n) array search, reducing overall complexity from O(n²) to O(n)
 */
export const combineShares = (shares: PoolShares): PoolShares => {
  const shareMap = new Map<string, PoolShare>()

  for (const share of shares) {
    const key = assetToString(share.asset)
    const existing = shareMap.get(key)

    if (existing) {
      existing.units = share.units.plus(existing.units)
      existing.assetAddedAmount = baseAmount(share.assetAddedAmount.amount().plus(existing.assetAddedAmount.amount()))
      existing.type = 'all'
    } else {
      shareMap.set(key, { ...share, type: 'all' })
    }
  }

  return Array.from(shareMap.values())
}

/**
 * Combines 'asym` + `sym` `Poolshare`'s into a single `Poolshare` by given `Asset` only
 *
 * @returns `O.Option<PoolShare>`  If `Poolshare`'s for given `Asset` exists, it combinens its `PoolShare`. If not, it returns `O.none`
 */
export const combineSharesByAsset = (shares: PoolShares, asset: Asset): O.Option<PoolShare> =>
  FP.pipe(
    shares,
    // filter shares for given asset
    A.filter(({ asset: poolAsset }) => eqAsset.equals(asset, poolAsset)),
    // merge shares
    A.reduce<PoolShare, O.Option<PoolShare>>(O.none, (oAcc, cur) => {
      return FP.pipe(
        oAcc,
        O.map((acc): PoolShare => ({
          ...acc,
          units: cur.units.plus(acc.units),
          assetAddedAmount: baseAmount(cur.assetAddedAmount.amount().plus(acc.assetAddedAmount.amount())),
          assetAddress: acc.assetAddress,
          runeAddress: O.isSome(acc.runeAddress) ? acc.runeAddress : cur.runeAddress,
          type: 'all'
        })),
        O.getOrElse<PoolShare>(() => ({ ...cur, type: 'all' })),
        O.some
      )
    })
  )

/**
 * Filters 'asym` or `sym` `Poolshare`'s by given `Asset`
 */
export const getSharesByAssetAndType = ({
  shares,
  asset,
  type
}: {
  shares: PoolShares
  asset: AnyAsset
  type: 'sym' | 'asym'
}): O.Option<PoolShare> => {
  return FP.pipe(
    shares,
    A.filter(({ asset: sharesAsset, type: sharesType }) => {
      const assetMatch = eqAsset.equals(asset, sharesAsset)
      const typeMatch = type === sharesType
      return assetMatch && typeMatch
    }),
    A.head
  )
}

/**
 * Filters `sym` `Poolshare`'s by given asset `Address`
 */
export const getSymSharesByAddress = (shares: PoolShares, assetAddress: Address): PoolShares =>
  FP.pipe(
    shares,
    A.filter(
      ({ type, assetAddress: oAssetAddress }) =>
        eqOAddress.equals(oAssetAddress, O.some(assetAddress)) && type === 'sym'
    )
  )
