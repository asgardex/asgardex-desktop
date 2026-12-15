import { THORChain } from '../../../shared/utils/chainIds'
import { network$ } from '../app/service'
import {
  reloadBalances,
  balances$,
  getBalanceByAddress$,
  reloadBalances$,
  resetReloadBalances,
  enhancedClient$
} from './balances'
import {
  client$,
  clientState$,
  address$,
  addressUI$,
  explorerUrl$,
  clientUrl$,
  reloadClientUrl,
  setThornodeRpcUrl,
  setThornodeApiUrl
} from './common'
import { createFeesService } from './fees'
import { createInteractService$ } from './interact'
import { createThornodeService$ } from './thornode'
import { createTransactionService } from './transaction'
import { createTransactionTrackingService } from './transactionTracking'

const {
  thornodeUrl$,
  reloadThornodeUrl,
  getNodeInfos$,
  reloadNodeInfos,
  thorchainVersion$,
  reloadThorchainConstants,
  thorchainConstantsState$,
  thorchainLastblockState$,
  reloadThorchainLastblock,
  inboundAddressesShared$,
  loadInboundAddresses$,
  reloadInboundAddresses,
  mimir$,
  reloadMimir,
  getLiquidityProviders,
  reloadLiquidityProviders,
  getSaverProvider$,
  reloadSaverProvider,
  getRunePoolProvider$,
  reloadRunePoolProvider,
  getTxStatus$,
  reloadTxStatus,
  apiGetThorchainPool$,
  getThorchainPool$,
  reloadThorchainPool,
  getTradeAccount$,
  reloadTradeAccount,
  getTcyClaim$,
  reloadTcyClaim,
  getTcyStaker$,
  reloadTcyStaker,
  getReferenceMemo$,
  checkReferenceMemo$,
  getActiveVaultAddresses$,
  getTxStatusOnce$
} = createThornodeService$(network$, clientUrl$)

const { txs$, tx$, txStatus$, subscribeTx, resetTx, sendTx, txRD$, sendPoolTx$ } = createTransactionService(
  enhancedClient$,
  network$,
  clientUrl$
)
const { reloadFees, fees$ } = createFeesService({ client$: enhancedClient$, chain: THORChain })
const interact$ = createInteractService$(sendPoolTx$, txStatus$)
const transactionTrackingService = createTransactionTrackingService(getTxStatus$)

export {
  thornodeUrl$,
  reloadThornodeUrl,
  inboundAddressesShared$,
  reloadInboundAddresses,
  loadInboundAddresses$,
  client$,
  clientState$,
  clientUrl$,
  reloadClientUrl,
  setThornodeRpcUrl,
  setThornodeApiUrl,
  address$,
  addressUI$,
  explorerUrl$,
  reloadBalances,
  reloadBalances$,
  resetReloadBalances,
  balances$,
  getBalanceByAddress$,
  txs$,
  tx$,
  txStatus$,
  reloadFees,
  fees$,
  subscribeTx,
  resetTx,
  sendTx,
  txRD$,
  sendPoolTx$,
  interact$,
  getNodeInfos$,
  reloadNodeInfos,
  thorchainVersion$,
  reloadThorchainConstants,
  thorchainConstantsState$,
  thorchainLastblockState$,
  reloadThorchainLastblock,
  mimir$,
  reloadMimir,
  getLiquidityProviders,
  reloadLiquidityProviders,
  getSaverProvider$,
  reloadSaverProvider,
  getRunePoolProvider$,
  reloadRunePoolProvider,
  getTxStatus$,
  reloadTxStatus,
  apiGetThorchainPool$,
  getThorchainPool$,
  reloadThorchainPool,
  getTradeAccount$,
  reloadTradeAccount,
  getTcyClaim$,
  reloadTcyClaim,
  getReferenceMemo$,
  checkReferenceMemo$,
  getActiveVaultAddresses$,
  getTxStatusOnce$,
  getTcyStaker$,
  reloadTcyStaker,
  transactionTrackingService
}
