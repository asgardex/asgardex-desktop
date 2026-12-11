import { useCallback, useEffect, useMemo, useState } from 'react'
import * as RD from '@devexperts/remote-data-ts'
import { ArrowPathIcon, ChartBarIcon, PencilSquareIcon, QrCodeIcon } from '@heroicons/react/24/outline'
import { Balance, Network } from '@xchainjs/xchain-client'

import { PoolDetails as PoolDetailsMaya } from '@xchainjs/xchain-mayamidgard'
import { PoolDetails } from '@xchainjs/xchain-midgard'

import {
  Address,
  AnyAsset,
  AssetAmount,
  assetFromString,
  assetToString,
  BaseAmount,
  baseToAsset,
  Chain,
  formatAssetAmountCurrency
} from '@xchainjs/xchain-util'
import clsx from 'clsx'
import { function as FP, option as O } from 'fp-ts'
import { useObservableState } from 'observable-hooks'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router-dom'
import * as Rx from 'rxjs'

import { DEFAULT_EVM_HD_MODE } from '../../../../shared/evm/types'
import { chainToString, EnabledChain } from '../../../../shared/utils/chain'
import { AssetRuneNative, THORChain, AssetCacao, MAYAChain } from '../../../../shared/utils/chainIds'
import { isKeystoreWallet } from '../../../../shared/utils/guard'
import { HDMode, WalletType } from '../../../../shared/wallet/types'
import { CHAIN_WEIGHTS_THOR, ZERO_BASE_AMOUNT } from '../../../const'
import { useChainContext } from '../../../contexts/ChainContext'
import { useWalletContext } from '../../../contexts/WalletContext'
import { truncateAddress } from '../../../helpers/addressHelper'
import { isCacaoAsset, isRuneNativeAsset, isUSDAsset } from '../../../helpers/assetHelper'
import { getChainAsset } from '../../../helpers/chainHelper'
import { logger } from '../../../helpers/logger'
import { Action, getTradeMemo } from '../../../helpers/memoHelper'
import { getDeepestPool, getPoolPriceValue } from '../../../helpers/poolHelper'
import {
  getPoolPriceValue as getPoolPriceValueMaya,
  getDeepestPool as getDeepestPoolM
} from '../../../helpers/poolHelperMaya'
import { hiddenString } from '../../../helpers/stringHelper'
import { useOpenExplorerTxUrl } from '../../../hooks/useOpenExplorerTxUrl'
import { useSubscriptionState } from '../../../hooks/useSubscriptionState'
import * as poolsRoutes from '../../../routes/pools'
import { INITIAL_WITHDRAW_STATE } from '../../../services/chain/const'
import { TradeWithdrawParams, WithdrawState } from '../../../services/chain/types'
import { PoolsDataMap, PricePool } from '../../../services/midgard/midgardTypes'
import { MimirHaltRD, TradeAccount } from '../../../services/thorchain/types'
import { ChainBalances, isKeystoreMode, SelectedWalletAsset } from '../../../services/wallet/types'
import { walletTypeToI18n } from '../../../services/wallet/util'
import { useApp } from '../../../store/app/hooks'
import { ConfirmationModal, LedgerConfirmationModal, WalletPasswordConfirmationModal } from '../../modal/confirmation'
import { UnifiedTxModal, getDepositTimerValue } from '../../modal/tx'
import { KeystoreHDSettingsPanel } from '../../settings/KeystoreHDSettingsPanel'
import { AppColumnDef, Table } from '../../table'
import { AssetIcon } from '../../uielements/assets/assetIcon'
import { AssetLabel } from '../../uielements/assets/assetLabel'
import { ChainIcon } from '../../uielements/assets/chainIcon/ChainIcon'
import { Action as ActionButtonAction, ActionButton } from '../../uielements/button/ActionButton'
import { IconButton } from '../../uielements/button/IconButton'
import { Collapse } from '../../uielements/collapse'
import { WalletTypeLabel } from '../../uielements/common'
import { CopyLabel, Label } from '../../uielements/label'
import { QRCodeModal } from '../../uielements/qrCodeModal/QRCodeModal'

export type TradeWalletBalance = Balance & {
  walletAddress: Address
  walletType: WalletType
  walletAccount: number
  walletIndex: number
  hdMode: HDMode
  protocol: Chain
}
export type TradeWalletBalances = TradeWalletBalance[]

const loadingColumns: AppColumnDef<TradeWalletBalance>[] = [{ id: 'loading', header: '', cell: () => null }]

type Props = {
  chainBalances: Rx.Observable<ChainBalances>
  disableRefresh: boolean
  tradeAccountBalances: TradeAccount[]
  pricePool: PricePool
  pricePoolMaya: PricePool
  poolsData: PoolsDataMap
  poolsDataMaya: PoolsDataMap
  poolDetails: PoolDetails
  poolDetailsMaya: PoolDetailsMaya
  pendingPoolDetails: PoolDetails
  pendingPoolDetailsMaya: PoolDetailsMaya
  selectAssetHandler: (asset: SelectedWalletAsset) => void
  mimirHalt: MimirHaltRD
  network: Network
  hidePrivateData: boolean
  refreshHandler: (protocol?: Chain) => void
  isRefreshing: boolean
  /** Addresses to show for wallets that have no trade-account rows. */
  walletAddresses?: Array<{
    protocol: Chain
    walletType: WalletType
    address: Address
  }>
}

type AssetAddressMap = Record<string, O.Option<string>>

export const TradeAssetsTableCollapsable = ({
  chainBalances: chainBalances$,
  disableRefresh,
  tradeAccountBalances,
  pricePool,
  pricePoolMaya,
  poolsData,
  poolsDataMaya,
  poolDetails,
  poolDetailsMaya,
  network,
  hidePrivateData,
  refreshHandler,
  isRefreshing,
  walletAddresses = []
}: Props) => {
  const intl = useIntl()
  const navigate = useNavigate()
  const { setProtocol } = useApp()

  const { tradeWithdraw$ } = useChainContext()
  const {
    appWalletService,
    keystoreService: { validatePassword$ }
  } = useWalletContext()
  const appWalletState = useObservableState(appWalletService.appWalletState$)
  const canEditKeystoreHd = !!appWalletState && isKeystoreMode(appWalletState)
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null)
  const [showQRModal, setShowQRModal] = useState<O.Option<{ asset: AnyAsset; address: Address }>>(O.none)

  const [assetToAddress, setAssetToAddress] = useState<AssetAddressMap>({})

  useEffect(() => {
    const subscription = chainBalances$.subscribe((chainBalances) => {
      const addressMap: AssetAddressMap = {}
      chainBalances.forEach(({ balances, walletAddress, walletType }) => {
        if (balances._tag === 'RemoteSuccess') {
          balances.value.forEach(({ asset }) => {
            addressMap[`${asset.chain.toUpperCase()}.${walletType}`] = walletAddress
          })
        }
      })
      setAssetToAddress(addressMap)
    })
    return () => subscription.unsubscribe()
  }, [chainBalances$])

  type ModalState = 'confirm' | 'deposit' | 'none'
  const [showPasswordModal, setShowPasswordModal] = useState<ModalState>('none')
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState<ModalState>('none')
  const [showLedgerModal, setShowLedgerModal] = useState<ModalState>('none')

  const { openExplorerTxUrl: openRuneExplorerTxUrl, getExplorerTxUrl: getRuneExplorerTxUrl } = useOpenExplorerTxUrl(
    O.some(THORChain)
  )
  const { openExplorerTxUrl: openMayaExplorerTxUrl, getExplorerTxUrl: getMayaExplorerTxUrl } = useOpenExplorerTxUrl(
    O.some(MAYAChain)
  )

  const {
    state: tradeWithdrawState,
    reset: resetTradeWithdrawState,
    subscribe: subscribeTradeWithdrawState
  } = useSubscriptionState<WithdrawState>(INITIAL_WITHDRAW_STATE)

  const [oTradeWithdrawParams, setTradeWithdrawParams] = useState<O.Option<TradeWithdrawParams>>(O.none)

  const onCloseTxModal = useCallback(() => {
    resetTradeWithdrawState()
  }, [resetTradeWithdrawState])

  const onFinishTxModal = useCallback(() => {
    onCloseTxModal()
  }, [onCloseTxModal])

  const [withdrawStartTime, setWithdrawStartTime] = useState<number>(0)

  const renderWithdrawConfirm = useMemo(() => {
    if (showWithdrawConfirm === 'none') return <></>

    const onClose = () => setShowWithdrawConfirm('none')

    const onSuccess = () => {
      FP.pipe(
        oTradeWithdrawParams,
        O.map((params) => params.walletType),
        O.fold(
          () => logger.warn('No wallet type available'),
          (walletType) => {
            if (walletType === WalletType.Ledger) {
              setShowLedgerModal('deposit')
            } else {
              setShowPasswordModal('deposit')
            }
          }
        )
      )
    }

    const content = () =>
      FP.pipe(
        oTradeWithdrawParams,
        O.map((params) => (
          <div key={params.walletAddress}>
            <div className="flex-col">
              <div className="m-2 flex items-center justify-between">
                <div className="flex items-center">
                  <AssetIcon className="shrink-0" size="small" asset={params.asset} network={network} />
                  <AssetLabel className="mx-2 shrink-0" asset={params.asset} />
                </div>
                <span className="shrink-0 text-16 text-text0 dark:text-text0d">
                  {formatAssetAmountCurrency({
                    asset: params.asset,
                    amount: baseToAsset(params.amount),
                    trimZeros: true
                  })}
                </span>
              </div>
              <div className="mx-3 mt-5 flex flex-col">
                <span className="m-0 font-main text-[14px] text-gray2 dark:text-gray2d">
                  {intl.formatMessage({ id: 'common.memo' })}
                </span>
                <div className="truncate font-main text-[14px] text-text0 dark:text-text0d">{params.memo}</div>
              </div>
            </div>
          </div>
        )),
        O.toNullable
      )

    return (
      <ConfirmationModal
        visible
        title={intl.formatMessage({ id: 'common.withdraw' })}
        content={content()}
        onSuccess={onSuccess}
        onClose={onClose}
      />
    )
  }, [intl, network, oTradeWithdrawParams, showWithdrawConfirm])

  const withdrawAssetWithAmount = useMemo(
    () =>
      FP.pipe(
        oTradeWithdrawParams,
        O.fold(
          () => ({ asset: AssetRuneNative, amount: ZERO_BASE_AMOUNT }),
          (params) => ({ asset: params.asset, amount: params.amount })
        )
      ),
    [oTradeWithdrawParams]
  )

  const withdrawStepDescriptions = useMemo(
    () => [
      intl.formatMessage({ id: 'common.tx.healthCheck' }),
      intl.formatMessage({ id: 'common.tx.sendingAsset' }, { assetTicker: withdrawAssetWithAmount.asset.ticker }),
      intl.formatMessage({ id: 'common.tx.checkResult' })
    ],
    [intl, withdrawAssetWithAmount.asset.ticker]
  )

  const submitTradeWithdrawTx = useCallback(() => {
    FP.pipe(
      oTradeWithdrawParams,
      O.map((params) => {
        setWithdrawStartTime(Date.now())
        subscribeTradeWithdrawState(tradeWithdraw$(params))
        return true
      })
    )
  }, [oTradeWithdrawParams, subscribeTradeWithdrawState, tradeWithdraw$])

  const renderWithdrawTxModal = useMemo(() => {
    const { withdraw: withdrawRD, withdrawTx } = tradeWithdrawState
    if (RD.isInitial(withdrawRD)) return <></>

    const txModalTitle = FP.pipe(
      withdrawRD,
      RD.fold(
        () => 'common.withdraw',
        () => 'common.tx.sending',
        () => 'common.tx.checkResult',
        () => 'common.tx.success'
      ),
      (id) => intl.formatMessage({ id })
    )

    const oTxHash = RD.toOption(withdrawTx)

    const oProtocol = FP.pipe(
      oTradeWithdrawParams,
      O.map((params) => params.protocol)
    )

    const explorerTxUrl = FP.pipe(
      oProtocol,
      O.map((protocol) => (protocol === THORChain ? getRuneExplorerTxUrl : getMayaExplorerTxUrl)),
      O.getOrElse(() => getRuneExplorerTxUrl)
    )

    const openExplorerTxUrl = FP.pipe(
      oProtocol,
      O.map((protocol) => (protocol === THORChain ? openRuneExplorerTxUrl : openMayaExplorerTxUrl)),
      O.getOrElse(() => openRuneExplorerTxUrl)
    )

    return (
      <UnifiedTxModal
        title={txModalTitle}
        onClose={onCloseTxModal}
        onFinish={onFinishTxModal}
        startTime={withdrawStartTime}
        txRD={withdrawRD}
        timerValue={getDepositTimerValue(withdrawRD)}
        txConfig={{
          type: 'deposit',
          asset: withdrawAssetWithAmount,
          steps: { current: tradeWithdrawState.step, total: tradeWithdrawState.stepsTotal },
          stepDescriptions: withdrawStepDescriptions
        }}
        txHash={oTxHash}
        getExplorerTxUrl={explorerTxUrl}
        openExplorerTxUrl={openExplorerTxUrl}
        network={network}
      />
    )
  }, [
    tradeWithdrawState,
    oTradeWithdrawParams,
    onCloseTxModal,
    onFinishTxModal,
    withdrawStartTime,
    intl,
    withdrawAssetWithAmount,
    withdrawStepDescriptions,
    openRuneExplorerTxUrl,
    openMayaExplorerTxUrl,
    getRuneExplorerTxUrl,
    getMayaExplorerTxUrl,
    network
  ])

  const renderLedgerConfirmationModal = useMemo(() => {
    if (showLedgerModal === 'none') return <></>

    const onClose = () => setShowLedgerModal('none')
    const onSuccess = () => {
      if (showLedgerModal === 'deposit') submitTradeWithdrawTx()
      setShowLedgerModal('none')
    }

    const chainAsString = FP.pipe(
      oTradeWithdrawParams,
      O.map((params) => chainToString(params.protocol === THORChain ? THORChain : MAYAChain)),
      O.getOrElse(() => chainToString(THORChain))
    )
    const txtNeedsConnected = intl.formatMessage({ id: 'ledger.needsconnected' }, { chain: chainAsString })

    return (
      <LedgerConfirmationModal
        onSuccess={onSuccess}
        onClose={onClose}
        visible
        chain={FP.pipe(
          oTradeWithdrawParams,
          O.map((params) => (params.protocol === THORChain ? THORChain : MAYAChain)),
          O.getOrElse(() => chainToString(THORChain))
        )}
        network={network}
        description1={txtNeedsConnected}
        addresses={O.none}
      />
    )
  }, [intl, network, showLedgerModal, submitTradeWithdrawTx, oTradeWithdrawParams])

  const renderPasswordConfirmationModal = useMemo(() => {
    if (showPasswordModal === 'none') return <></>

    const onSuccess = () => {
      if (showPasswordModal === 'deposit') submitTradeWithdrawTx()
      setShowPasswordModal('none')
    }
    const onClose = () => setShowPasswordModal('none')

    return (
      <WalletPasswordConfirmationModal onSuccess={onSuccess} onClose={onClose} validatePassword$={validatePassword$} />
    )
  }, [showPasswordModal, submitTradeWithdrawTx, validatePassword$])

  const getAddressForAsset = (symbol: string, assetToAddress: AssetAddressMap): string =>
    O.getOrElse(() => 'Address not found')(assetToAddress[symbol] || O.none)

  const renderActionColumn = useCallback(
    ({
      asset,
      amount,
      walletType,
      walletAddress,
      walletAccount,
      walletIndex,
      hdMode,
      protocol
    }: TradeWalletBalance) => {
      const normalizedAssetString = `${asset.chain}.${asset.symbol}`
      const poolsDataToUse = protocol === MAYAChain ? poolsDataMaya : poolsData
      const hasActivePool = FP.pipe(O.fromNullable(poolsDataToUse[normalizedAssetString]), O.isSome)

      const deepestPoolAsset =
        protocol === MAYAChain
          ? FP.pipe(
              getDeepestPoolM(poolDetailsMaya),
              O.chain(({ asset }) => O.fromNullable(assetFromString(asset))),
              O.toNullable
            )
          : FP.pipe(
              getDeepestPool(poolDetails),
              O.chain(({ asset }) => O.fromNullable(assetFromString(asset))),
              O.toNullable
            )

      const createAction = (labelId: string, callback: () => void) => ({
        label: intl.formatMessage({ id: labelId }),
        callback: () => {
          setProtocol(protocol)
          callback()
        }
      })

      const targetAsset =
        deepestPoolAsset && deepestPoolAsset.chain === asset.chain && deepestPoolAsset.symbol === asset.symbol
          ? protocol === MAYAChain
            ? AssetCacao
            : AssetRuneNative
          : deepestPoolAsset

      const actions: ActionButtonAction[] = []

      if (targetAsset && hasActivePool) {
        actions.push(
          createAction('common.trade', () =>
            navigate(
              poolsRoutes.swap.path({
                source: assetToString(asset),
                target:
                  isRuneNativeAsset(targetAsset) || isCacaoAsset(targetAsset)
                    ? assetToString(targetAsset)
                    : `${targetAsset.chain}~${targetAsset.symbol}`,
                sourceWalletType: walletType,
                targetWalletType: walletType,
                recipient: walletAddress
              })
            )
          )
        )
        actions.push(
          createAction('pools.chart', () => navigate(poolsRoutes.detail.path({ asset: assetToString(asset) })))
        )
      }
      if (targetAsset && hasActivePool) {
        actions.push(
          createAction('common.withdraw', () => {
            setTradeWithdrawParams(
              O.some({
                asset,
                amount,
                walletAddress,
                walletType,
                walletAccount,
                walletIndex,
                network,
                memo: getTradeMemo(
                  Action.withdraw,
                  getAddressForAsset(`${asset.chain.toUpperCase()}.${walletType}`, assetToAddress)
                ),
                protocol,
                hdMode
              })
            )
            setShowWithdrawConfirm('confirm')
          })
        )
      }

      return (
        <div className="flex w-max shrink-0 justify-end">
          <ActionButton className="!w-auto" size="normal" actions={actions} />
        </div>
      )
    },
    [poolsDataMaya, poolsData, poolDetailsMaya, poolDetails, intl, setProtocol, navigate, network, assetToAddress]
  )

  const renderBalance = useCallback(
    (row: TradeWalletBalance) => {
      const { asset, amount, protocol } = row
      const assetAmount = baseToAsset(amount)
      // For very small amounts, use more decimal places to avoid scientific notation
      const getDecimalPlaces = (amount: AssetAmount) => {
        const num = amount.amount().toNumber()
        if (num === 0) return 0
        if (num < 0.000001) return 8 // Show 8 decimals for very small amounts
        if (num < 0.001) return 6 // Show 6 decimals for small amounts
        return 3 // Default 3 decimals
      }
      const balance = formatAssetAmountCurrency({
        amount: assetAmount,
        asset,
        decimal: getDecimalPlaces(assetAmount),
        trimZeros: true
      })
      const formatPrice = (priceOption: O.Option<BaseAmount>, pricePoolAsset: AnyAsset) => {
        if (O.isSome(priceOption)) {
          return formatAssetAmountCurrency({
            amount: baseToAsset(priceOption.value),
            asset: pricePoolAsset,
            decimal: isUSDAsset(pricePoolAsset) ? 2 : 4
          })
        }
        return null
      }
      const priceOption =
        protocol === MAYAChain
          ? getPoolPriceValueMaya({
              balance: { asset, amount },
              poolDetails: poolDetailsMaya,
              pricePool: pricePoolMaya
            })
          : getPoolPriceValue({
              balance: { asset, amount },
              poolDetails,
              pricePool
            })
      const price = formatPrice(priceOption, protocol === MAYAChain ? pricePoolMaya.asset : pricePool.asset)
      return (
        <div className="flex shrink-0 flex-col items-end justify-center font-main whitespace-nowrap">
          <div className="text-16 text-text0 dark:text-text0d">{hidePrivateData ? hiddenString : balance}</div>
          <div className="text-14 text-gray2 dark:text-gray2d">{hidePrivateData ? hiddenString : price}</div>
        </div>
      )
    },
    [hidePrivateData, poolDetails, poolDetailsMaya, pricePool, pricePoolMaya]
  )

  const renderAssetsTable = useCallback(
    ({ tableData, loading }: { tableData: TradeWalletBalances; loading?: boolean }) => {
      const sortedTableData = [...tableData].sort((a, b) => {
        const weightA = CHAIN_WEIGHTS_THOR[a.asset.chain as EnabledChain] ?? Infinity
        const weightB = CHAIN_WEIGHTS_THOR[b.asset.chain as EnabledChain] ?? Infinity
        return weightA - weightB
      })
      const showRows = !loading && !isRefreshing && sortedTableData.length > 0
      if (!showRows) {
        return (
          <Table
            columns={loadingColumns}
            data={sortedTableData}
            hideHeader
            hideVerticalBorder
            loading={loading || isRefreshing}
          />
        )
      }

      return (
        <div className="overflow-x-auto rounded-b-lg">
          <div className="w-max min-w-full">
            {sortedTableData.map((row) => (
              <div
                className="flex h-16 w-full items-center gap-3 border-t border-solid border-gray0/40 bg-bg1 px-2 hover:bg-bg-hover dark:border-gray0d/40 dark:bg-bg1d"
                key={`${row.protocol}.${row.walletType}.${row.walletAddress}.${assetToString(row.asset)}`}>
                <div className="mx-2 flex min-w-0 flex-1 items-center space-x-2">
                  <AssetIcon asset={row.asset} size="normal" network={network} />
                  <div className="flex min-w-0 flex-col">
                    <Label className="!text-16 !leading-[18px]" textTransform="uppercase" weight="bold">
                      {row.asset.ticker}
                    </Label>
                    <Label color="primary" weight="bold">
                      {row.protocol}
                    </Label>
                  </div>
                </div>
                {renderBalance(row)}
                {renderActionColumn(row)}
              </div>
            ))}
          </div>
        </div>
      )
    },
    [isRefreshing, network, renderActionColumn, renderBalance]
  )

  const renderGroupedBalances = useCallback(
    ({ balances }: { balances: TradeAccount[] }) => {
      if (!balances || balances.length === 0) {
        return renderAssetsTable({ tableData: [], loading: true })
      }

      const keystoreAccounts = balances.filter((account) => account.walletType === WalletType.Keystore)
      const ledgerAccounts = balances.filter((account) => account.walletType === WalletType.Ledger)

      // Group accounts by protocol for each wallet type
      const groupByProtocol = (accounts: TradeAccount[]): Record<string, TradeAccount[]> =>
        accounts.reduce(
          (acc, account) => {
            const protocol = account.protocol.toLowerCase()
            acc[protocol] = [...(acc[protocol] || []), account]
            return acc
          },
          {} as Record<string, TradeAccount[]>
        )

      const keystoreByProtocol = groupByProtocol(keystoreAccounts)
      const ledgerByProtocol = groupByProtocol(ledgerAccounts)

      return (
        <>
          {Object.entries(keystoreByProtocol).map(
            ([protocol, accounts]) =>
              accounts.length > 0 && (
                <div key={`keystore-${protocol}`}>
                  {renderAssetsTable({
                    tableData: accounts.map((account) => ({
                      asset: account.asset,
                      amount: account.units,
                      walletAddress: account.owner,
                      walletType: account.walletType,
                      walletIndex: 0,
                      walletAccount: 0,
                      hdMode: DEFAULT_EVM_HD_MODE,
                      protocol: account.protocol
                    })),
                    loading: isRefreshing
                  })}
                </div>
              )
          )}
          {Object.entries(ledgerByProtocol).map(
            ([protocol, accounts]) =>
              accounts.length > 0 && (
                <div key={`ledger-${protocol}`}>
                  {renderAssetsTable({
                    tableData: accounts.map((account) => ({
                      asset: account.asset,
                      amount: account.units,
                      walletAddress: account.owner,
                      walletType: account.walletType,
                      walletIndex: 0,
                      walletAccount: 0,
                      hdMode: DEFAULT_EVM_HD_MODE,
                      protocol: account.protocol
                    })),
                    loading: isRefreshing
                  })}
                </div>
              )
          )}
        </>
      )
    },
    [renderAssetsTable, isRefreshing]
  )

  const renderGroupHeader = useCallback(
    (protocol: string, walletType: string, fullWalletAddress: string, assetCount: number) => {
      const chain = protocol === MAYAChain ? MAYAChain : THORChain
      const rowKey = `${protocol}.${walletType}`
      const showHdEdit = canEditKeystoreHd && isKeystoreWallet(walletType as WalletType)
      const truncatedWalletAddress = fullWalletAddress ? truncateAddress(fullWalletAddress, chain, network) : ''
      const assetLabel = intl.formatMessage({ id: assetCount === 1 ? 'common.asset' : 'common.assets' })
      const editLabel = intl.formatMessage({ id: 'wallet.assets.editChain' }, { chain })
      const chainAsset = getChainAsset(chain)

      return {
        identity: (
          <div className="flex min-w-0 flex-row items-center space-x-2 bg-bg0 py-1 dark:bg-bg0d">
            <ChainIcon chain={chain} />
            <Label className="!w-auto" textTransform="uppercase">
              {chainToString(chain)}
            </Label>
            {!isKeystoreWallet(walletType as WalletType) && (
              <WalletTypeLabel className="border border-solid border-gray0 bg-bg2 dark:border-gray0d dark:bg-bg2d">
                {walletTypeToI18n(walletType as WalletType, intl)}
              </WalletTypeLabel>
            )}
            <Label className="!w-auto" color="gray" textTransform="uppercase">
              {`(${assetCount} ${assetLabel})`}
            </Label>
          </div>
        ),
        controls: showHdEdit ? (
          <div className="flex shrink-0 items-center gap-2 bg-bg0 py-1 dark:bg-bg0d">
            <button
              type="button"
              title={editLabel}
              aria-label={editLabel}
              className={clsx(
                'flex cursor-pointer items-center rounded-lg border border-solid p-1',
                'text-text2 hover:bg-bg2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise',
                'dark:text-text2d dark:hover:bg-bg2d',
                editingRowKey === rowKey ? 'border-turquoise' : 'border-gray1 dark:border-gray1d'
              )}
              onClick={() => setEditingRowKey((current) => (current === rowKey ? null : rowKey))}>
              <PencilSquareIcon className="h-5 w-5 text-text0 dark:text-text0d" />
            </button>
          </div>
        ) : undefined,
        trailing: (
          <div className="flex items-center justify-end space-x-2 bg-bg0 py-1 pr-2 dark:bg-bg0d">
            <Label className="flex items-center text-text0 dark:text-text0d" color="gray" textTransform="none">
              {hidePrivateData ? hiddenString : truncatedWalletAddress}
            </Label>
            <div className="flex items-center justify-end space-x-2">
              <IconButton
                onClick={(e) => {
                  e.stopPropagation()
                }}>
                <CopyLabel iconClassName="!text-text2 dark:!text-text2d" textToCopy={fullWalletAddress} />
              </IconButton>
              <IconButton
                disabled={disableRefresh}
                onClick={(e) => {
                  e.stopPropagation()
                  refreshHandler(protocol)
                }}>
                <ArrowPathIcon className="ease h-5 w-5 text-text0 group-hover:rotate-180 dark:text-text0d" />
              </IconButton>
              <IconButton
                onClick={(e) => {
                  e.stopPropagation()
                  setShowQRModal(O.some({ asset: chainAsset, address: fullWalletAddress }))
                }}>
                <QrCodeIcon className="ease h-5 w-5 text-text0 group-hover:rotate-180 dark:text-text0d" />
              </IconButton>
              <IconButton
                onClick={(e) => {
                  e.stopPropagation()
                  navigate(poolsRoutes.detail.path({ asset: assetToString(chainAsset) }))
                }}>
                <ChartBarIcon className="ease h-5 w-5 text-text0 dark:text-text0d" />
              </IconButton>
            </div>
          </div>
        ),
        extra:
          showHdEdit && editingRowKey === rowKey ? (
            <div className="border-t border-gray0/70 px-4 py-2 dark:border-gray0d">
              <KeystoreHDSettingsPanel key={chain} chain={chain} network={network} />
            </div>
          ) : undefined
      }
    },
    [canEditKeystoreHd, disableRefresh, editingRowKey, hidePrivateData, intl, navigate, network, refreshHandler]
  )

  const renderContent = useCallback(() => {
    const balancesByChainAndWalletType: Record<string, TradeAccount[]> = (tradeAccountBalances ?? []).reduce(
      (acc, account) => {
        const key = `${account.protocol}.${account.walletType}`
        acc[key] = [...(acc[key] || []), account]
        return acc
      },
      {} as Record<string, TradeAccount[]>
    )

    const balanceCards = Object.entries(balancesByChainAndWalletType).map(([key, balances]) => {
      const [protocol, walletType] = key.split('.')
      const fullWalletAddress = balances[0]?.owner ?? ''

      const header = renderGroupHeader(protocol, walletType, fullWalletAddress, balances.length)
      return (
        <Collapse
          className="bg-bg0 dark:bg-bg0d"
          isOpen
          header={header.identity}
          controls={header.controls}
          trailing={header.trailing}
          extra={header.extra}
          key={key}>
          {renderGroupedBalances({ balances })}
        </Collapse>
      )
    })

    const addressCards = walletAddresses
      .filter((row) => !balancesByChainAndWalletType[`${row.protocol}.${row.walletType}`])
      .map((row) => {
        const header = renderGroupHeader(row.protocol, row.walletType, row.address, 0)
        return (
          <Collapse
            className="bg-bg0 dark:bg-bg0d"
            header={header.identity}
            controls={header.controls}
            trailing={header.trailing}
            extra={header.extra}
            key={`address-${row.protocol}.${row.walletType}`}>
            {null}
          </Collapse>
        )
      })

    return (
      <>
        {balanceCards}
        {addressCards}
      </>
    )
  }, [renderGroupedBalances, renderGroupHeader, tradeAccountBalances, walletAddresses])

  return (
    <div className="mt-2 space-y-2">
      {renderContent()}
      {renderWithdrawConfirm}
      {renderPasswordConfirmationModal}
      {renderWithdrawTxModal}
      {renderLedgerConfirmationModal}
      {FP.pipe(
        showQRModal,
        O.fold(
          () => null,
          ({ asset, address }) => (
            <QRCodeModal
              asset={asset}
              address={address}
              network={network}
              visible
              onCancel={() => setShowQRModal(O.none)}
              onOk={() => setShowQRModal(O.none)}
            />
          )
        )
      )}
    </div>
  )
}
