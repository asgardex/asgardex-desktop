import { useState, useEffect } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { Address, BaseAmount, Chain } from '@xchainjs/xchain-util'
import { array as A, function as FP, option as O } from 'fp-ts'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'

import { WalletAddress, WalletType } from '../../shared/wallet/types'
import { isThorChain } from '../helpers/chainHelper'
import { RunePoolProviderRD } from '../services/thorchain/types'
import { LedgerAddress } from '../services/wallet/types'
import { ledgerAddressToWalletAddress } from '../services/wallet/util'

/** The provider fields used here, alike for RUNEPool and CACAOPool providers */
type PoolProviderRD = RD.RemoteData<Error, { address: Address; walletType?: WalletType; depositAmount: BaseAmount }>

/**
 * Pool providers (RUNEPool on THORChain, CACAOPool on MAYAChain) of the user's keystore and Ledger
 * addresses on the protocol's chain, keyed by `<address>.<walletType>`. Only providers with a
 * deposit are kept.
 */
export const useProtocolPoolProviders = <P extends PoolProviderRD>(
  isProtocolChain: (chain: Chain) => boolean,
  userChains$: Rx.Observable<Chain[]>,
  addressByChain$: (chain: Chain) => Rx.Observable<O.Option<WalletAddress>>,
  getLedgerAddress$: (chain: Chain) => Rx.Observable<O.Option<LedgerAddress>>,
  getPoolProvider$: (address: string, type: WalletType) => Rx.Observable<P>,
  enabled = true
) => {
  const [allPoolProviders, setAllPoolProviders] = useState<Record<string, P>>({})

  useEffect(() => {
    if (!enabled) return

    const subscription = userChains$
      .pipe(
        RxOp.switchMap((enabledChains) => {
          const keystoreAddresses$ = FP.pipe(
            enabledChains,
            A.filter((chain) => isProtocolChain(chain)),
            A.map(addressByChain$)
          )
          const ledgerAddresses$ = FP.pipe(
            enabledChains,
            A.filter((chain) => isProtocolChain(chain)),
            A.map((chain) => getLedgerAddress$(chain)),
            A.map(RxOp.map(FP.flow(O.map(ledgerAddressToWalletAddress))))
          )
          const addressStreams = [...keystoreAddresses$, ...ledgerAddresses$]
          if (addressStreams.length === 0) return Rx.of(null)

          return Rx.combineLatest(addressStreams).pipe(
            RxOp.map((addressOptionsArray) => FP.pipe(addressOptionsArray, A.filterMap(FP.identity))),
            RxOp.map((walletAddresses) =>
              walletAddresses.map((walletAddress) => ({
                address: walletAddress.address,
                type: walletAddress.type
              }))
            ),
            RxOp.switchMap((walletAddresses) => {
              if (walletAddresses.length === 0) return Rx.of(null)
              return Rx.combineLatest(
                walletAddresses.map((walletAddress) => getPoolProvider$(walletAddress.address, walletAddress.type))
              )
            })
          )
        })
      )
      .subscribe((poolProviders) => {
        if (!poolProviders) return
        poolProviders.forEach((provider) => {
          if (provider && provider._tag === 'RemoteSuccess' && provider.value.depositAmount.amount().gt(0)) {
            const key = `${provider.value.address}.${provider.value.walletType}`
            setAllPoolProviders((prev) => ({ ...prev, [key]: provider }))
          }
        })
      })

    return () => subscription.unsubscribe()
  }, [enabled, isProtocolChain, userChains$, addressByChain$, getLedgerAddress$, getPoolProvider$])

  return allPoolProviders
}

export const useRunePoolProviders = (
  userChains$: Rx.Observable<Chain[]>,
  addressByChain$: (chain: Chain) => Rx.Observable<O.Option<WalletAddress>>,
  getLedgerAddress$: (chain: Chain) => Rx.Observable<O.Option<LedgerAddress>>,
  getRunePoolProvider$: (address: string, type: WalletType) => Rx.Observable<RunePoolProviderRD>,
  enabled = true
) =>
  useProtocolPoolProviders(isThorChain, userChains$, addressByChain$, getLedgerAddress$, getRunePoolProvider$, enabled)
