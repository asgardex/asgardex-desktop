import * as RD from '@devexperts/remote-data-ts'
import { Balance, XChainClient } from '@xchainjs/xchain-client'
import { Address, AnyAsset, isTokenAsset } from '@xchainjs/xchain-util'
import { array as A, function as FP, option as O } from 'fp-ts'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'
import { catchError, startWith, map, debounceTime } from 'rxjs/operators'

import { HDMode, WalletBalanceType, WalletType } from '../../../shared/wallet/types'
import { isEvmChain } from '../../helpers/evmHelper'
import { liveData } from '../../helpers/rx/liveData'
import { preserveSuccess } from '../../helpers/rx/preserveSuccess'
import { network$ } from '../app/service'
import { replaceSymbol } from '../evm/utils'
import { getUserAssetsByChain$ } from '../storage/userChainTokens'
import { ApiError, ErrorId, WalletBalance } from '../wallet/types'
import { WalletBalancesLD, XChainClient$ } from './types'

// Currently we have two parameters only for `getBalance` in XChainClient defined,
// but `xchain-btc` has recently added a third parameter `confirmedOnly` and XChainClient needs to be changed in the future,
// @see `xchain-btc` PR 490 https://github.com/xchainjs/xchainjs-lib/pull/490/files#diff-8fc736951c0a12557cfeea25b9e6671889c2bd252e728501d7bd6c914e6cf5b8R105-R107
// Temporary workaround: Override `XChainClient` interface here
export interface XChainClientOverride extends XChainClient {
  getBalance(address: Address, assets?: AnyAsset[], confirmedOnly?: boolean): Promise<Balance[]>
}
/**
 * Observable to request balances by given `XChainClient` and `Address` (optional)
 * `Balances` are mapped into `WalletBalances`
 *
 * If `address` is not set, it tries to get `Address` of `Client` (which can fail).
 *
 * Empty list of balances returned by client will be ignored and not part of `WalletBalances`
 *
 */
const loadBalances$ = <C extends XChainClientOverride>({
  client,
  walletType,
  address,
  assets,
  walletAccount,
  walletIndex,
  hdMode,
  walletBalanceType
}: {
  client: C
  walletType: WalletType
  address?: Address
  assets?: AnyAsset[]
  walletAccount: number
  walletIndex: number
  hdMode: HDMode
  walletBalanceType: WalletBalanceType
}): WalletBalancesLD =>
  FP.pipe(
    address,
    O.fromNullable,
    O.fold(
      // If `address` is not available, get it asynchronously using `getAddressAsync`
      () =>
        Rx.from(client.getAddressAsync(walletIndex)).pipe(
          RxOp.switchMap((walletAddress) =>
            Rx.from(client.getBalance(walletAddress, assets, walletBalanceType === 'confirmed')).pipe(
              map(RD.success),
              liveData.map(
                A.map((balance) => ({
                  ...balance,
                  walletType,
                  walletAddress,
                  walletAccount,
                  walletIndex,
                  hdMode
                }))
              ),
              catchError((error: Error) =>
                Rx.of(RD.failure<ApiError>({ errorId: ErrorId.GET_BALANCES, msg: error.message || 'Unknown error' }))
              ),
              startWith(RD.pending)
            )
          ),
          catchError((error: Error) =>
            Rx.of(RD.failure<ApiError>({ errorId: ErrorId.GET_BALANCES, msg: error.message || 'Unknown error' }))
          ),
          startWith(RD.pending)
        ),
      // If `address` is already provided, use it directly
      (walletAddress) =>
        Rx.from(client.getBalance(walletAddress, assets, walletBalanceType === 'confirmed')).pipe(
          map(RD.success),
          liveData.map(
            A.map((balance) => {
              return {
                ...balance,
                walletType,
                walletAddress,
                walletAccount,
                walletIndex,
                hdMode
              }
            })
          ),
          catchError((error: Error) =>
            Rx.of(RD.failure<ApiError>({ errorId: ErrorId.GET_BALANCES, msg: error.message || 'Unknown error' }))
          ),
          startWith(RD.pending)
        )
    )
  )

/**
 * `shareReplay(1)` that unsubscribes from its source one tick after the last subscriber leaves.
 * Plain `shareReplay(1)` kept every instance (one per unlocked address) subscribed, so one reload sent N requests.
 * The tick keeps the last Success for a reload, which unsubscribes and subscribes again in the same turn.
 */
const shareBalances = <T>(): Rx.MonoTypeOperatorFunction<T> =>
  RxOp.share<T>({
    connector: () => new Rx.ReplaySubject<T>(1),
    resetOnError: true,
    resetOnComplete: false,
    resetOnRefCountZero: () => Rx.timer(0)
  })

type Balances$ = ({
  walletType,
  client$,
  trigger$,
  assets,
  walletAccount,
  walletIndex,
  hdMode,
  walletBalanceType
}: {
  walletType: WalletType
  client$: XChainClient$
  trigger$: Rx.Observable<boolean>
  assets?: AnyAsset[]
  walletAccount: number
  walletIndex: number
  hdMode: HDMode
  walletBalanceType: WalletBalanceType
}) => WalletBalancesLD
/**
 * State of `Balances` loaded by given `XChainClient`
 * It will be reloaded by a next value of given `TriggerStream$`
 *
 * `Balances` is loaded by first subscription only, all other subscriber will use same state.
 * To reload `Balances`, trigger a next value to `trigger$` stream
 *
 * If a client is not available (e.g. by removing keystore), it returns an `initial` state
 */
export const balances$: Balances$ = ({
  walletType,
  client$,
  trigger$,
  assets,
  walletAccount,
  walletIndex,
  hdMode,
  walletBalanceType
}) =>
  // A new network drops the previous scan and unsubscribes an in-flight request,
  // so that request cannot arrive after Pending and be kept as the new network's balance.
  network$.pipe(
    RxOp.switchMap(() =>
      Rx.combineLatest([trigger$.pipe(debounceTime(300)), client$]).pipe(
        RxOp.switchMap(([_, oClient]) => {
          return FP.pipe(
            oClient,
            O.fold(
              // if a client is not available, "reset" state to "initial"
              () => Rx.of(RD.initial),
              // or start request and return state
              (client) =>
                loadBalances$({
                  walletType,
                  client,
                  assets,
                  walletAccount,
                  walletIndex,
                  hdMode,
                  walletBalanceType
                })
            )
          )
        }),
        // A reload's Pending frame used to drop the chain from the wallet total and cover Send.
        preserveSuccess,
        // Pending immediately on the network boundary. The reload hold above does not see this.
        RxOp.startWith(RD.pending)
      )
    ),
    shareBalances() // Prevent duplicate balance requests for the same parameters
  )

type BalancesByAddress$ = ({
  client$,
  trigger$,
  assets,
  walletBalanceType
}: {
  client$: XChainClient$
  trigger$: Rx.Observable<boolean>
  assets?: AnyAsset[]
  walletBalanceType: WalletBalanceType
}) => ({
  address,
  walletType,
  walletAccount,
  walletIndex,
  hdMode
}: {
  address: string
  walletType: WalletType
  walletAccount: number
  walletIndex: number
  hdMode: HDMode
}) => WalletBalancesLD

export const balancesByAddress$: BalancesByAddress$ =
  ({ client$, trigger$, walletBalanceType }) =>
  ({ address, walletType, walletAccount, walletIndex, hdMode }) =>
    network$.pipe(
      RxOp.switchMap(() =>
        Rx.combineLatest([trigger$.pipe(RxOp.debounceTime(300)), client$]).pipe(
          // `switchMap` (as `balances$`): a reload or a new client drops the previous load, so a late result of it
          // can't overwrite the newer one, and its (never completing) user assets stream stops reloading too
          RxOp.switchMap(([_, oClient]) => {
            return FP.pipe(
              oClient,
              O.fold(
                () => Rx.of(RD.initial),
                (client) =>
                  FP.pipe(
                    getUserAssetsByChain$(client.getAssetInfo().asset.chain),
                    // EVM data providers read the native balance themselves and take every listed asset as
                    // `TICKER-0xcontract`: one entry without a contract (e.g. a stored `BSC.BNB`) fails the whole load
                    RxOp.map((assets) =>
                      isEvmChain(client.getAssetInfo().asset.chain) ? assets.filter(isTokenAsset) : assets
                    ),
                    RxOp.switchMap((assets) => {
                      return loadBalances$({
                        client,
                        address,
                        walletType,
                        assets: assets.length === 0 ? undefined : assets, // Use filtered assets
                        walletAccount,
                        walletIndex,
                        walletBalanceType,
                        hdMode
                      }).pipe(
                        liveData.map(
                          FP.flow(
                            A.map((balance: WalletBalance) => {
                              return {
                                ...balance,
                                asset: replaceSymbol(balance.asset)
                              }
                            })
                          )
                        )
                      )
                    })
                  )
              )
            )
          }),
          // Same hold as balances$: keep the last addresses while one of them reloads.
          preserveSuccess,
          RxOp.startWith(RD.pending)
        )
      ),
      shareBalances()
    )
