import { useMemo } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { Network } from '@xchainjs/xchain-client'
import { ThorchainQuery, ThornameDetails } from '@xchainjs/xchain-thorchain-query'
import { Chain } from '@xchainjs/xchain-util'
import { function as FP, option as O } from 'fp-ts'

import { AssetAVAX, AssetBTC, AssetDOGE, AssetETH, AssetRuneNative } from '../../../../../../shared/utils/asset'
import { THORChain } from '../../../../../../shared/utils/chainIds'
import { HDMode, WalletType } from '../../../../../../shared/wallet/types'
import { AssetUSDC, AssetUSDT } from '../../../../../const'
import { FeeRD } from '../../../../../services/chain/types'
import { GetExplorerTxUrl, OpenExplorerTxUrl } from '../../../../../services/clients'
import { WalletAddress$ } from '../../../../../services/clients/types'
import { InteractStateHandler, ThorchainLastblockRD } from '../../../../../services/thorchain/types'
import { ValidatePasswordHandler, WalletBalance } from '../../../../../services/wallet/types'
import { NameForm, NameProtocol } from './NameForm'

/**
 * THORNode extends an existing name by the RUNE paid and rejects an update whose memo expiry is
 * above the current one ("cannot artificially inflate expire block height"). Since xchainjs #1805
 * (xchain-thorchain-query 5.0.0) the quote writes the target height into update memos, so drop it.
 * Memo: `~:name:chain:address:owner:preferredAsset:expiry`, trailing empty fields trimmed.
 */
export const withoutUpdateExpiry = (memo: string): string => {
  const fields = memo.split(':')
  if (fields.length < 7) return memo
  fields[6] = ''
  return fields.join(':').replace(/:+$/, '')
}

type Props = {
  walletType: WalletType
  walletAccount: number
  walletIndex: number
  hdMode: HDMode
  balance: WalletBalance
  interact$: InteractStateHandler
  openExplorerTxUrl: OpenExplorerTxUrl
  getExplorerTxUrl: GetExplorerTxUrl
  validatePassword$: ValidatePasswordHandler
  thorchainQuery: ThorchainQuery
  network: Network
  fee: FeeRD
  reloadFeesHandler: FP.Lazy<void>
  thorchainLastblock: ThorchainLastblockRD
  addressByChain$: (chain: Chain) => WalletAddress$
}

/** THORNames on THORChain, paid in RUNE */
export const THORNameForm = ({ thorchainQuery, thorchainLastblock, ...props }: Props) => {
  const protocol: NameProtocol = useMemo(
    () => ({
      chain: THORChain,
      chainLabel: 'THOR',
      feeAsset: AssetRuneNative,
      preferredAssets: [
        { asset: AssetBTC, label: 'BTC' },
        { asset: AssetETH, label: 'ETH' },
        { asset: AssetUSDT, label: 'USDT' },
        { asset: AssetUSDC, label: 'USDC' }
      ],
      aliasChains: [
        { chain: AssetAVAX.chain, label: 'AVAX' },
        { chain: AssetBTC.chain, label: 'BTC' },
        { chain: AssetETH.chain, label: 'ETH' },
        { chain: AssetDOGE.chain, label: 'DOGE' }
      ],
      ownerPlaceholder: 'thor1... or any chain address',
      messages: {
        name: 'common.thorname',
        registrationSpecifics: 'common.thornameRegistrationSpecifics',
        check: 'deposit.interact.actions.checkThorname',
        isUpdate: 'common.isUpdateThorname',
        buy: 'deposit.interact.actions.buyThorname'
      },
      getNameDetails: (name) => thorchainQuery.getThornameDetails(name),
      // Midgard's reverse lookup gives the names; THORNode gives their details. Names that fail are left out.
      getNamesByOwner: async (owner) => {
        const names =
          await thorchainQuery.thorchainCache.midgardQuery.midgardCache.midgard.getTHORNameReverseLookup(owner)
        if (!names || names.length === 0) return []
        const results = await Promise.allSettled(names.map((n) => thorchainQuery.getThornameDetails(n)))
        return results
          .filter((r): r is PromiseFulfilledResult<ThornameDetails> => r.status === 'fulfilled')
          .map((r) => r.value)
          .filter((d) => d && !d.error?.length)
      },
      estimateName: async (params) => {
        const quote = await thorchainQuery.estimateThorname(params)
        if (!quote) return undefined
        const memo = params.isUpdate ? withoutUpdateExpiry(quote.memo) : quote.memo
        return { memo, amount: quote.value.baseAmount }
      }
    }),
    [thorchainQuery]
  )

  const currentBlock = useMemo(
    () =>
      FP.pipe(
        thorchainLastblock,
        RD.toOption,
        O.chain((blocks) => O.fromNullable(blocks.find((b) => b.thorchain))),
        O.map((b) => b.thorchain),
        O.toUndefined
      ),
    [thorchainLastblock]
  )

  return <NameForm {...props} currentBlock={currentBlock} protocol={protocol} />
}
