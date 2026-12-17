import { useEffect, useState, useMemo } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { Address } from '@xchainjs/xchain-util'
import { array as A, function as FP } from 'fp-ts'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'

import { NodeInfo as NodeInfoThor } from '../services/thorchain/types'
import { WalletAddressInfo } from '../views/bonds/types'

/** The node fields used here, alike for THORChain and MAYAChain nodes */
type NodeInfoFields = {
  address: Address
  bondProviders: { providers: Array<{ bondAddress: Address }> }
}

export type UserNodeFlags = {
  isUserStoredNodeAddress: boolean
  isUserBondProvider: boolean
}

export type ExtendedNodeInfoThor = NodeInfoThor & UserNodeFlags

type UseProtocolNodeInfosParams<N> = {
  addressesFetched: boolean
  walletAddresses: WalletAddressInfo[]
  userNodes$: Rx.Observable<string[]>
  nodeInfos$: Rx.Observable<RD.RemoteData<Error, N[]>>
}

/**
 * The nodes of one protocol the user cares about: nodes they stored, and nodes one of their wallet
 * addresses bonds to. Addresses are matched case-insensitively.
 */
export const useProtocolNodeInfos = <N extends NodeInfoFields>({
  addressesFetched,
  walletAddresses,
  userNodes$,
  nodeInfos$: protocolNodeInfos$
}: UseProtocolNodeInfosParams<N>): RD.RemoteData<Error, Array<N & UserNodeFlags>> => {
  const [nodeInfos, setNodeInfos] = useState<RD.RemoteData<Error, Array<N & UserNodeFlags>>>(RD.initial)

  const walletAddressSet = useMemo(
    () => new Set(walletAddresses.map((addr) => addr.address.toLowerCase())),
    [walletAddresses]
  )

  const nodeInfos$ = useMemo(() => {
    if (!addressesFetched) return Rx.of(RD.initial)

    return FP.pipe(
      Rx.combineLatest([userNodes$, protocolNodeInfos$.pipe(RxOp.startWith(RD.initial))]),
      RxOp.switchMap(([userNodes, protocolNodeInfos]) => {
        const normalizedUserNodes = userNodes.map((node) => node.toLowerCase())

        return Rx.of(
          FP.pipe(
            protocolNodeInfos,
            RD.map((data: N[]) =>
              FP.pipe(
                data,
                A.map((nodeInfo) => {
                  const isUserStoredNodeAddress = normalizedUserNodes.includes(nodeInfo.address.toLowerCase())
                  const isUserBondProvider = nodeInfo.bondProviders.providers.some((provider) =>
                    walletAddressSet.has(provider.bondAddress.toLowerCase())
                  )

                  return {
                    ...nodeInfo,
                    isUserStoredNodeAddress,
                    isUserBondProvider
                  }
                }),
                A.filter((nodeInfo) => nodeInfo.isUserStoredNodeAddress || nodeInfo.isUserBondProvider)
              )
            )
          )
        )
      }),
      RxOp.startWith(RD.initial),
      RxOp.shareReplay(1)
    )
  }, [addressesFetched, userNodes$, protocolNodeInfos$, walletAddressSet])

  useEffect(() => {
    const subscription = nodeInfos$.subscribe(setNodeInfos)
    return () => subscription.unsubscribe()
  }, [nodeInfos$])

  return nodeInfos
}

type UseThorNodeInfosParams = {
  addressesFetched: boolean
  thorWalletAddresses: WalletAddressInfo[]
  userNodes$: Rx.Observable<string[]>
  getNodeInfosThor$: Rx.Observable<RD.RemoteData<Error, NodeInfoThor[]>>
}

export const useThorNodeInfos = ({
  addressesFetched,
  thorWalletAddresses,
  userNodes$,
  getNodeInfosThor$
}: UseThorNodeInfosParams): RD.RemoteData<Error, ExtendedNodeInfoThor[]> =>
  useProtocolNodeInfos({
    addressesFetched,
    walletAddresses: thorWalletAddresses,
    userNodes$,
    nodeInfos$: getNodeInfosThor$
  })
