import { assetFromString, baseAmount } from '@xchainjs/xchain-util'
import { array as A, function as FP, option as O } from 'fp-ts'

import { AssetWithAmount } from '../../../types/asgardex'
import { Tx, TxType } from '../midgardTypes'

/** The `Coin` fields read here, typed alike in THORChain's and MAYAChain's Midgard clients */
type CoinFields = { asset: string; amount: string }

/** The `Transaction` fields read here, typed alike in THORChain's and MAYAChain's Midgard clients */
type TransactionFields = { address: string; txID: string; coins: CoinFields[] }

/** The `Action` fields read here, typed alike in THORChain's and MAYAChain's Midgard clients */
type ActionFields = { date: string; type: string; in: TransactionFields[]; out: TransactionFields[] }

export const getTxType = (apiString: string): TxType => {
  const type = apiString.toUpperCase()
  switch (type) {
    case 'DEPOSIT':
    case 'SWAP':
    case 'WITHDRAW':
    case 'DONATE':
    case 'REFUND':
    case 'SEND':
    case 'RUNEPOOLDEPOSIT':
    case 'RUNEPOOLWITHDRAW':
    case 'BOND':
    case 'UNBOND':
    case 'LEAVE':
    case 'TRADE':
    case 'FAILED':
      return type
    case 'ADDLIQUIDITY':
      return 'DEPOSIT'
  }
  return 'UNKNOWN'
}

/**
 * Midgard's `type` filter for actions of a `TxType`
 * @see https://testnet.midgard.thorchain.info/v2/doc#operation/GetActions
 */
export const getRequestType = (type?: TxType | 'ALL'): string | undefined => {
  switch (type) {
    case 'DEPOSIT': {
      return 'addLiquidity'
    }
    case 'SEND':
    case 'SWAP':
    case 'WITHDRAW':
    case 'DONATE':
    case 'REFUND':
      return type.toLowerCase()
  }
  return
}

export const mapCoin = (coin: CoinFields): O.Option<AssetWithAmount> => {
  const asset = assetFromString(coin.asset)
  return asset ? O.some({ asset, amount: baseAmount(coin.amount) }) : O.none
}

export const mapTransaction = <T extends TransactionFields>(tx: T): T & Tx => ({
  ...tx,
  values: FP.pipe(tx.coins, A.filterMap(mapCoin))
})

/** Maps a Midgard action; fields not named here (height, status, pools, metadata, ...) are kept as they are */
export const mapAction = <T extends ActionFields>(action: T) => ({
  ...action,
  type: getTxType(action.type),
  // backend provides date in nanoseconds so we need to divide it by 1 000 000
  date: new Date(Number(action.date) / 1000 / 1000),
  in: FP.pipe(action.in, A.map(mapTransaction)),
  out: FP.pipe(action.out, A.map(mapTransaction))
})
