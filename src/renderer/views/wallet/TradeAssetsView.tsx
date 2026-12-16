import { useCallback, useEffect, useMemo, useState } from 'react'
import * as RD from '@devexperts/remote-data-ts'

import { BaseAmount, Chain } from '@xchainjs/xchain-util'
import { array as A, function as FP, option as O } from 'fp-ts'
import { useObservableState } from 'observable-hooks'
import { useIntl } from 'react-intl'
import * as Rx from 'rxjs'
import * as RxOp from 'rxjs/operators'
import { THORChain, MAYAChain } from '../../../shared/utils/chainIds'

import { WalletType } from '../../../shared/wallet/types'
import { TradeDepositModal } from '../../components/modal/tradeDeposit'
import { WarningView } from '../../components/shared/warning'
import { RefreshButton, Button } from '../../components/uielements/button'
import { Label } from '../../components/uielements/label'
import { Spin } from '../../components/uielements/spin'
import { AssetsNav } from '../../components/wallet/assets'
import { TotalAssetValue } from '../../components/wallet/assets/TotalAssetValue'
import { TradeAssetsTableCollapsable } from '../../components/wallet/assets/TradeAssetsTableCollapsable'
import { ZERO_BASE_AMOUNT } from '../../const'
import { useMayachainContext } from '../../contexts/MayachainContext'
import { useMidgardContext } from '../../contexts/MidgardContext'
import { useMidgardMayaContext } from '../../contexts/MidgardMayaContext'
import { useThorchainContext } from '../../contexts/ThorchainContext'
import { useWalletContext } from '../../contexts/WalletContext'
import { to1e8BaseAmount } from '../../helpers/assetHelper'
import { getPoolPriceValue, RUNE_PRICE_POOL } from '../../helpers/poolHelper'
import { getPoolPriceValue as getPoolPriceValueMaya, MAYA_PRICE_POOL } from '../../helpers/poolHelperMaya'
import { useThorchainMimirHalt } from '../../hooks/useMimirHalt'
import { useNetwork } from '../../hooks/useNetwork'
import { useTradeDepositAddresses } from '../../hooks/useTradeDepositAddresses'
import { TradeAccount } from '../../services/thorchain/types'
import { INITIAL_BALANCES_STATE, DEFAULT_BALANCES_FILTER } from '../../services/wallet/const'
import { ChainBalance, SelectedWalletAsset } from '../../services/wallet/types'
import { useApp } from '../../store/app/hooks'

export const TradeAssetsView = (): JSX.Element => {
  const intl = useIntl()
  const { balancesState$, setSelectedAsset, keystoreService, appWalletService } = useWalletContext()
  const { getTradeAccount$: getTradeAccountThor, reloadTradeAccount: reloadTradeAccountThor } = useThorchainContext()
  const { getTradeAccount$: getTradeAccountMaya, reloadTradeAccount: reloadTradeAccountMaya } = useMayachainContext()
  const { chainBalances$ } = useWalletContext()
  const { network } = useNetwork()
  const { isPrivate, protocol } = useApp()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [showDepositModal, setShowDepositModal] = useState(false)

  // Get chain balances for the modal
  const chainBalances = useObservableState(chainBalances$, [])

  // Get protocol addresses for trade deposit - both keystore and ledger
  const { protocolAddress: thorKeystoreProtocolAddress } = useTradeDepositAddresses({
    protocol: THORChain,
    walletType: WalletType.Keystore
  })

  const { protocolAddress: thorLedgerProtocolAddress } = useTradeDepositAddresses({
    protocol: THORChain,
    walletType: WalletType.Ledger
  })

  const { protocolAddress: mayaKeystoreProtocolAddress } = useTradeDepositAddresses({
    protocol: MAYAChain,
    walletType: WalletType.Keystore
  })

  const { protocolAddress: mayaLedgerProtocolAddress } = useTradeDepositAddresses({
    protocol: MAYAChain,
    walletType: WalletType.Ledger
  })

  const tradeWalletAddresses = useMemo(() => {
    const rows: Array<[Chain, WalletType, O.Option<{ address: string }>]> = [
      [THORChain, WalletType.Keystore, thorKeystoreProtocolAddress],
      [THORChain, WalletType.Ledger, thorLedgerProtocolAddress],
      [MAYAChain, WalletType.Keystore, mayaKeystoreProtocolAddress],
      [MAYAChain, WalletType.Ledger, mayaLedgerProtocolAddress]
    ]
    return rows.flatMap(([protocol, walletType, oAddress]) =>
      FP.pipe(
        oAddress,
        O.map((walletAddress) => [{ protocol, walletType, address: walletAddress.address }]),
        O.getOrElse((): Array<{ protocol: Chain; walletType: WalletType; address: string }> => [])
      )
    )
  }, [mayaKeystoreProtocolAddress, mayaLedgerProtocolAddress, thorKeystoreProtocolAddress, thorLedgerProtocolAddress])

  const {
    service: {
      pools: { poolsState$, selectedPricePool$, pendingPoolsState$ }
    }
  } = useMidgardContext()
  const {
    service: {
      pools: {
        poolsState$: poolsStateMaya$,
        selectedPricePool$: selectedPricePoolMaya$,
        pendingPoolsState$: pendingPoolsStateMaya$
      }
    }
  } = useMidgardMayaContext()

  // Generic function to fetch trade account balances for a given chain
  const useTradeAccountBalanceRD = (
    chain: string,
    walletType: WalletType,
    getTradeAccount: (address: string, walletType: WalletType) => Rx.Observable<RD.RemoteData<Error, TradeAccount[]>>
  ) => {
    return useObservableState(() => {
      return FP.pipe(
        chainBalances$,
        RxOp.map((chainBalances) => chainBalances.filter((chainBalance: ChainBalance) => chainBalance.chain === chain)),
        RxOp.map(O.fromNullable),
        RxOp.switchMap(
          O.fold(
            () => Rx.of(RD.initial),
            (balances) =>
              FP.pipe(
                balances,
                A.findFirst((balance) => balance.walletType === walletType),
                O.fold(
                  () => Rx.of(RD.initial),
                  ({ walletAddress }) =>
                    FP.pipe(
                      walletAddress,
                      O.fold(
                        () => Rx.of(RD.initial),
                        (address) => getTradeAccount(address, walletType)
                      )
                    )
                )
              )
          )
        )
      )
    }, RD.pending)
  }

  // Fetch balances for Thorchain and Mayachain for both wallet types
  const [tradeAccountBalanceThorKeystoreRD] = useTradeAccountBalanceRD(
    THORChain,
    WalletType.Keystore,
    getTradeAccountThor
  )
  const [tradeAccountBalanceThorLedgerRD] = useTradeAccountBalanceRD(THORChain, WalletType.Ledger, getTradeAccountThor)
  const [tradeAccountBalanceMayaKeystoreRD] = useTradeAccountBalanceRD(
    MAYAChain,
    WalletType.Keystore,
    getTradeAccountMaya
  )
  const [tradeAccountBalanceMayaLedgerRD] = useTradeAccountBalanceRD(MAYAChain, WalletType.Ledger, getTradeAccountMaya)

  const [{ loading: loadingBalances }] = useObservableState(
    () => balancesState$(DEFAULT_BALANCES_FILTER),
    INITIAL_BALANCES_STATE
  )

  // Thorchain pool data
  const poolsRD = useObservableState(poolsState$, RD.pending)
  const pendingPoolsThorRD = useObservableState(pendingPoolsState$, RD.pending)
  const selectedPricePool = useObservableState(selectedPricePool$, RUNE_PRICE_POOL)

  // Mayachain pool data
  const poolsMayaRD = useObservableState(poolsStateMaya$, RD.pending)
  const pendingPoolsMayaRD = useObservableState(pendingPoolsStateMaya$, RD.pending)
  const selectedPricePoolMaya = useObservableState(selectedPricePoolMaya$, MAYA_PRICE_POOL)

  const selectAssetHandler = useCallback(
    (selectedAsset: SelectedWalletAsset) => {
      setSelectedAsset(O.some(selectedAsset))
    },
    [setSelectedAsset]
  )

  const poolDetails = useMemo(() => RD.toNullable(poolsRD)?.poolDetails ?? [], [poolsRD])
  const poolsData = useMemo(() => RD.toNullable(poolsRD)?.poolsData ?? {}, [poolsRD])
  const pendingPoolsDetails = useMemo(() => RD.toNullable(pendingPoolsThorRD)?.poolDetails ?? [], [pendingPoolsThorRD])

  const poolDetailsMaya = useMemo(() => RD.toNullable(poolsMayaRD)?.poolDetails ?? [], [poolsMayaRD])
  const poolsDataMaya = useMemo(() => RD.toNullable(poolsMayaRD)?.poolsData ?? {}, [poolsMayaRD])
  const pendingPoolsDetailsMaya = useMemo(
    () => RD.toNullable(pendingPoolsMayaRD)?.poolDetails ?? [],
    [pendingPoolsMayaRD]
  )

  const { mimirHaltRD } = useThorchainMimirHalt()
  const disableRefresh = useMemo(
    () => RD.isPending(poolsRD) || RD.isPending(poolsMayaRD) || loadingBalances || isRefreshing,
    [loadingBalances, poolsRD, poolsMayaRD, isRefreshing]
  )

  const isCompletelyLoaded = useMemo(() => {
    const tradeAccountsLoaded =
      !RD.isPending(tradeAccountBalanceThorKeystoreRD) &&
      !RD.isPending(tradeAccountBalanceThorLedgerRD) &&
      !RD.isPending(tradeAccountBalanceMayaKeystoreRD) &&
      !RD.isPending(tradeAccountBalanceMayaLedgerRD)

    const poolsLoaded = !RD.isPending(poolsRD) && !RD.isPending(poolsMayaRD)
    const balancesLoaded = !loadingBalances
    const notRefreshing = !isRefreshing

    return tradeAccountsLoaded && poolsLoaded && balancesLoaded && notRefreshing
  }, [
    tradeAccountBalanceThorKeystoreRD,
    tradeAccountBalanceThorLedgerRD,
    tradeAccountBalanceMayaKeystoreRD,
    tradeAccountBalanceMayaLedgerRD,
    poolsRD,
    poolsMayaRD,
    loadingBalances,
    isRefreshing
  ])
  // A derivation change reloads that chain's balances and puts them back to pending.
  // The address row updates from the new path. Keep the page up instead of covering it with the spinner.
  const [hasLoadedTradeAssets, setHasLoadedTradeAssets] = useState(false)
  useEffect(() => {
    if (isCompletelyLoaded) setHasLoadedTradeAssets(true)
  }, [isCompletelyLoaded])

  const refreshHandler = useCallback(
    (protocol?: Chain) => {
      setIsRefreshing(true)
      try {
        if (protocol === THORChain) {
          reloadTradeAccountThor()
        } else if (protocol === MAYAChain) {
          reloadTradeAccountMaya()
        } else {
          reloadTradeAccountThor()
          reloadTradeAccountMaya()
        }
      } finally {
        setTimeout(() => setIsRefreshing(false), 1000) // Reset loading state after a short delay
      }
    },
    [reloadTradeAccountThor, reloadTradeAccountMaya]
  )

  // Combine trade account balances from both Thorchain and Mayachain
  const combinedTradeAccountBalances: TradeAccount[] = [
    ...FP.pipe(
      tradeAccountBalanceThorKeystoreRD,
      RD.getOrElse<Error, TradeAccount[]>(() => [])
    ),
    ...FP.pipe(
      tradeAccountBalanceThorLedgerRD,
      RD.getOrElse<Error, TradeAccount[]>(() => [])
    ),
    ...FP.pipe(
      tradeAccountBalanceMayaKeystoreRD,
      RD.getOrElse<Error, TradeAccount[]>(() => [])
    )
  ]

  // Calculate combined balances
  const balances: Record<string, BaseAmount> = FP.pipe(
    combinedTradeAccountBalances,
    A.reduce({} as Record<string, BaseAmount>, (acc, account) => {
      const chainKey = `${account.asset.chain}:${account.walletType}:${account.protocol}`
      const isMayaChain = account.protocol === MAYAChain

      const value = isMayaChain
        ? getPoolPriceValueMaya({
            balance: { asset: account.asset, amount: account.units },
            poolDetails: poolDetailsMaya,
            pricePool: selectedPricePoolMaya
          })
        : getPoolPriceValue({
            balance: { asset: account.asset, amount: account.units },
            poolDetails: poolDetails,
            pricePool: selectedPricePool
          })

      const amount = to1e8BaseAmount(O.getOrElse(() => ZERO_BASE_AMOUNT)(value))

      if (acc[chainKey]) {
        acc[chainKey] = acc[chainKey].plus(amount)
      } else {
        acc[chainKey] = amount
      }

      return acc
    }),
    (result) => (Object.keys(result).length === 0 ? { 'EMPTY:EMPTY': ZERO_BASE_AMOUNT } : result)
  )

  const tradeAccountError = (rd: RD.RemoteData<Error, TradeAccount[]>): O.Option<string> =>
    FP.pipe(
      rd,
      RD.fold(
        () => O.none,
        () => O.none,
        (error) => O.some(error.message),
        () => O.none
      )
    )

  const errorSources: Array<[string, RD.RemoteData<Error, TradeAccount[]>]> = [
    ['thorchain-keystore', tradeAccountBalanceThorKeystoreRD],
    ['thorchain-ledger', tradeAccountBalanceThorLedgerRD],
    ['mayachain-keystore', tradeAccountBalanceMayaKeystoreRD],
    ['mayachain-ledger', tradeAccountBalanceMayaLedgerRD]
  ]
  const errors: Record<string, string> = FP.pipe(
    errorSources,
    A.reduce({} as Record<string, string>, (acc, [source, rd]) =>
      FP.pipe(
        tradeAccountError(rd),
        O.fold(
          () => acc,
          (message) => ({ ...acc, [source]: message })
        )
      )
    )
  )

  // Guard: Trade Assets not yet implemented for Vultisig wallet
  if (appWalletService.getCurrentWalletType() === WalletType.Vultisig) {
    return (
      <>
        <AssetsNav />
        <WarningView subTitle={intl.formatMessage({ id: 'wallet.vultisig.notImplemented' })} />
      </>
    )
  }

  return (
    <>
      <div className="flex w-full justify-between pb-20px">
        <Button
          className="rounded-lg bg-turquoise !p-2 hover:bg-turquoise/80"
          onClick={() => setShowDepositModal(true)}
          disabled={disableRefresh}>
          <Label size="big" color="white">
            {intl.formatMessage({ id: 'wallet.action.deposit' })} Trade Assets
          </Label>
        </Button>
        <RefreshButton onClick={() => refreshHandler()} disabled={disableRefresh} />
      </div>
      <AssetsNav />
      {!hasLoadedTradeAssets && !isCompletelyLoaded ? (
        <div className="flex items-center justify-center py-8">
          <Spin />
        </div>
      ) : (
        <>
          <TotalAssetValue
            balancesByChain={balances}
            errorsByChain={errors}
            emptyLabel={
              combinedTradeAccountBalances.length === 0 && Object.keys(errors).length === 0
                ? intl.formatMessage({ id: 'wallet.balance.tradeAssets.empty' })
                : undefined
            }
            title={intl.formatMessage({ id: 'wallet.balance.total.tradeAssets' })}
            info={intl.formatMessage({ id: 'wallet.balance.total.tradeAssets.info' })}
            hidePrivateData={isPrivate}
          />
          <TradeAssetsTableCollapsable
            chainBalances={chainBalances$}
            disableRefresh={disableRefresh}
            tradeAccountBalances={combinedTradeAccountBalances}
            pricePool={selectedPricePool}
            pricePoolMaya={selectedPricePoolMaya}
            poolDetails={poolDetails}
            poolDetailsMaya={poolDetailsMaya}
            pendingPoolDetails={pendingPoolsDetails}
            pendingPoolDetailsMaya={pendingPoolsDetailsMaya}
            poolsData={poolsData}
            poolsDataMaya={poolsDataMaya}
            selectAssetHandler={selectAssetHandler}
            mimirHalt={mimirHaltRD}
            network={network}
            hidePrivateData={isPrivate}
            refreshHandler={refreshHandler}
            isRefreshing={isRefreshing}
            walletAddresses={tradeWalletAddresses}
          />
        </>
      )}
      <TradeDepositModal
        visible={showDepositModal}
        chainBalances={chainBalances}
        initialProtocol={protocol}
        thorKeystoreProtocolAddress={FP.pipe(
          thorKeystoreProtocolAddress,
          O.fold(
            () => undefined,
            (address) => address.address
          )
        )}
        thorLedgerProtocolAddress={FP.pipe(
          thorLedgerProtocolAddress,
          O.fold(
            () => undefined,
            (address) => address.address
          )
        )}
        mayaKeystoreProtocolAddress={FP.pipe(
          mayaKeystoreProtocolAddress,
          O.fold(
            () => undefined,
            (address) => address.address
          )
        )}
        mayaLedgerProtocolAddress={FP.pipe(
          mayaLedgerProtocolAddress,
          O.fold(
            () => undefined,
            (address) => address.address
          )
        )}
        network={network}
        validatePassword$={keystoreService.validatePassword$}
        onClose={() => setShowDepositModal(false)}
      />
    </>
  )
}
