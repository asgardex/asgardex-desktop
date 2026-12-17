import { useMemo } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { AssetAETH } from '@xchainjs/xchain-arbitrum'
import { Network } from '@xchainjs/xchain-client'
import { AssetETH } from '@xchainjs/xchain-ethereum'
import { MayachainQuery } from '@xchainjs/xchain-mayachain-query'
import { Chain } from '@xchainjs/xchain-util'
import { function as FP, option as O } from 'fp-ts'

import { AssetBTC, AssetCacao, MAYAChain, THORChain } from '../../../../../../shared/utils/chainIds'
import { HDMode, WalletType } from '../../../../../../shared/wallet/types'
import { AssetUSDC } from '../../../../../const'
import { FeeRD } from '../../../../../services/chain/types'
import { GetExplorerTxUrl, OpenExplorerTxUrl } from '../../../../../services/clients'
import { WalletAddress$ } from '../../../../../services/clients/types'
import { InteractStateHandler, MayachainLastblockRD } from '../../../../../services/mayachain/types'
import { ValidatePasswordHandler, WalletBalance } from '../../../../../services/wallet/types'
import { NameForm, NameProtocol } from './NameForm'

type Props = {
  walletType: WalletType
  walletAccount: number
  walletIndex: number
  hdMode: HDMode
  balance: WalletBalance
  interactMaya$: InteractStateHandler
  openExplorerTxUrl: OpenExplorerTxUrl
  getExplorerTxUrl: GetExplorerTxUrl
  validatePassword$: ValidatePasswordHandler
  mayachainQuery: MayachainQuery
  network: Network
  fee: FeeRD
  reloadFeesHandler: FP.Lazy<void>
  mayachainLastblockRD: MayachainLastblockRD
  addressByChain$: (chain: Chain) => WalletAddress$
}

/** MAYANames on MAYAChain, paid in CACAO */
export const MAYANameForm = ({ mayachainQuery, mayachainLastblockRD, interactMaya$, ...props }: Props) => {
  const protocol: NameProtocol = useMemo(
    () => ({
      chain: MAYAChain,
      chainLabel: 'MAYA',
      feeAsset: AssetCacao,
      preferredAssets: [
        { asset: AssetBTC, label: 'BTC' },
        { asset: AssetETH, label: 'ETH' },
        { asset: AssetUSDC, label: 'USDC' }
      ],
      aliasChains: [
        { chain: AssetAETH.chain, label: 'ARB' },
        { chain: AssetBTC.chain, label: 'BTC' },
        { chain: AssetETH.chain, label: 'ETH' },
        { chain: THORChain, label: 'RUNE' }
      ],
      ownerPlaceholder: 'maya1... or any chain address',
      messages: {
        name: 'common.mayaname',
        registrationSpecifics: 'common.mayanameRegistrationSpecifics',
        check: 'deposit.interact.actions.checkMayaname',
        isUpdate: 'common.isUpdateMayaname',
        buy: 'deposit.interact.actions.buyMayaname'
      },
      getNameDetails: (name) => mayachainQuery.getMAYANameDetails(name),
      getNamesByOwner: (owner) => mayachainQuery.getMAYANamesByOwner(owner),
      estimateName: async (params) => {
        const quote = await mayachainQuery.estimateMAYAName(params)
        return quote ? { memo: quote.memo, amount: quote.value.baseAmount } : undefined
      }
    }),
    [mayachainQuery]
  )

  const currentBlock = useMemo(
    () =>
      FP.pipe(
        mayachainLastblockRD,
        RD.toOption,
        O.chain((blocks) => O.fromNullable(blocks.find((b) => b.mayachain))),
        O.map((b) => b.mayachain),
        O.toUndefined
      ),
    [mayachainLastblockRD]
  )

  return <NameForm {...props} interact$={interactMaya$} currentBlock={currentBlock} protocol={protocol} />
}
