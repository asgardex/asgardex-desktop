import * as RD from '@devexperts/remote-data-ts'
import * as Rx from 'rxjs'

import { NodeInfo as NodeInfoMaya } from '../services/mayachain/types'
import { WalletAddressInfo } from '../views/bonds/types'
import { UserNodeFlags, useProtocolNodeInfos } from './useNodeInfos'

export type ExtendedNodeInfoMaya = NodeInfoMaya & UserNodeFlags

type UseMayaNodeInfosParams = {
  addressesFetched: boolean
  mayaWalletAddresses: WalletAddressInfo[]
  userNodes$: Rx.Observable<string[]>
  getNodeInfosMaya$: Rx.Observable<RD.RemoteData<Error, NodeInfoMaya[]>>
}

export const useMayaNodeInfos = ({
  addressesFetched,
  mayaWalletAddresses,
  userNodes$,
  getNodeInfosMaya$
}: UseMayaNodeInfosParams): RD.RemoteData<Error, ExtendedNodeInfoMaya[]> =>
  useProtocolNodeInfos({
    addressesFetched,
    walletAddresses: mayaWalletAddresses,
    userNodes$,
    nodeInfos$: getNodeInfosMaya$
  })
