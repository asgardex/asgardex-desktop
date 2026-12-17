import { Chain } from '@xchainjs/xchain-util'
import { option as O } from 'fp-ts'
import * as Rx from 'rxjs'

import { WalletAddress, WalletType } from '../../shared/wallet/types'
import { isMayaChain } from '../helpers/chainHelper'
import { CacaoPoolProviderRD } from '../services/mayachain/types'
import { LedgerAddress } from '../services/wallet/types'
import { useProtocolPoolProviders } from './useAllRunePoolProviders'

export const useCacaoPoolProviders = (
  userChains$: Rx.Observable<Chain[]>,
  addressByChain$: (chain: Chain) => Rx.Observable<O.Option<WalletAddress>>,
  getLedgerAddress$: (chain: Chain) => Rx.Observable<O.Option<LedgerAddress>>,
  getCacaoPoolProvider$: (address: string, type: WalletType) => Rx.Observable<CacaoPoolProviderRD>,
  enabled = true
) =>
  useProtocolPoolProviders(isMayaChain, userChains$, addressByChain$, getLedgerAddress$, getCacaoPoolProvider$, enabled)
