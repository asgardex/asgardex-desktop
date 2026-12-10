import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { ArrowPathIcon, ChartBarIcon, PencilSquareIcon, QrCodeIcon } from '@heroicons/react/24/outline'
import { Balance, Network } from '@xchainjs/xchain-client'
import { AssetETH } from '@xchainjs/xchain-ethereum'

import {
  Address,
  AnyAsset,
  Asset,
  AssetAmount,
  assetToString,
  BaseAmount,
  baseToAsset,
  Chain,
  formatAssetAmountCurrency,
  isSecuredAsset,
  isSynthAsset,
  TokenAsset as XTokenAsset,
  Asset as XAsset
} from '@xchainjs/xchain-util'
import clsx from 'clsx'
import { function as FP, option as O } from 'fp-ts'
import { useObservableState } from 'observable-hooks'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import {
  chainToString,
  DEFAULT_ENABLED_CHAINS,
  EnabledChain,
  isChainOfMaya,
  isChainOfThor
} from '../../../../shared/utils/chain'
import { isTCYAsset, THORChain, AssetCacao, MAYAChain, AssetBTC, BTCChain } from '../../../../shared/utils/chainIds'
import { isKeystoreWallet } from '../../../../shared/utils/guard'
import { isEvmHdScanChain, isUtxoStandardHdScanChain } from '../../../../shared/utils/keystoreHdScan'
import { WalletType } from '../../../../shared/wallet/types'
import { DEFAULT_WALLET_TYPE, ZERO_BASE_AMOUNT } from '../../../const'
import { useChainflipContext } from '../../../contexts/ChainflipContext'
import { useWalletContext } from '../../../contexts/WalletContext'
import { truncateAddress } from '../../../helpers/addressHelper'
import {
  assetChainQualifier,
  isBtcAsset,
  isBtcSecuredAsset,
  isCacaoAsset,
  isRuneNativeAsset,
  isUSDAsset
} from '../../../helpers/assetHelper'
import { getChainAsset } from '../../../helpers/chainHelper'
import { isEvmChain } from '../../../helpers/evmHelper'
import { logger } from '../../../helpers/logger'
import { disableTradingActions, getPoolPriceValue } from '../../../helpers/poolHelper'
import {
  disableTradingActions as disableTradingActionsMaya,
  getPoolPriceValue as getPoolPriceValueM
} from '../../../helpers/poolHelperMaya'
import { hiddenString, noDataString } from '../../../helpers/stringHelper'
import { useBreakpoint } from '../../../hooks/useBreakpoint'
import * as poolsRoutes from '../../../routes/pools'
import { cAssetToXAsset, isChainflipSupportedAsset } from '../../../services/chainflip/utils'
import { WalletBalancesRD } from '../../../services/clients'
import { MimirHalt as MimirHaltMaya } from '../../../services/mayachain/types'
import { PoolDetails as PoolDetailsMaya } from '../../../services/midgard/mayaMidgard/types'
import { PoolDetails, PoolsDataMap, PricePool } from '../../../services/midgard/midgardTypes'
import { addChain, removeChain } from '../../../services/storage/userChains'
import { MimirHalt, MimirHaltRD } from '../../../services/thorchain/types'
import { reloadBalancesByChain } from '../../../services/wallet'
import {
  ApiError,
  ChainBalance,
  ChainBalances,
  isKeystoreMode,
  isStandaloneLedgerMode,
  SelectedWalletAsset,
  WalletBalance,
  WalletBalances
} from '../../../services/wallet/types'
import { walletTypeToI18n } from '../../../services/wallet/util'
import { useApp } from '../../../store/app/hooks'
import { GECKO_MAP } from '../../../types/generated/geckoMap'
import { KeystoreHDSettingsPanel } from '../../settings/KeystoreHDSettingsPanel'
import { ErrorView } from '../../shared/error/'
import { AppColumnDef, Table } from '../../table'
import { AssetIcon } from '../../uielements/assets/assetIcon'
import { ChainIcon } from '../../uielements/assets/chainIcon/ChainIcon'
import { Action as ActionButtonAction, ActionButton } from '../../uielements/button/ActionButton'
import { IconButton } from '../../uielements/button/IconButton'
import { SwitchButton } from '../../uielements/button/SwitchButton'
import { Collapse } from '../../uielements/collapse'
import { WalletTypeLabel, AssetSynthLabel, AssetSecuredLabel } from '../../uielements/common'
import { InfoIcon } from '../../uielements/info'
import { CopyLabel, Label } from '../../uielements/label'
import { QRCodeModal } from '../../uielements/qrCodeModal/QRCodeModal'

export type AssetAction = 'send' | 'deposit'

/** Same chains the wallet-settings row edits with KeystoreHDSettingsPanel. */
const chainSupportsHdEdit = (chain: Chain): boolean =>
  isEvmHdScanChain(chain) ||
  isUtxoStandardHdScanChain(chain) ||
  chain === THORChain ||
  chain === MAYAChain ||
  chain === BTCChain

const chainRowKey = (chain: Chain, walletType: WalletType, hdMode: string) => `${chain}-${walletType}-${hdMode}`

const disabledChainKey = (chain: Chain) => `disabled:${chain}`

const isIndexEntry = (item: unknown): item is number | string =>
  typeof item === 'number' || (typeof item === 'string' && /^\d+$/.test(item))

/**
 * Older builds stored row indexes. They are kept aside here and mapped to row keys
 * once every enabled chain has a row, so a partly loaded list does not shift them.
 */
const readOpenPanelKeys = (cached: string | null): { keys: string[]; legacyIndexes: number[] | null } => {
  const empty = { keys: [] as string[], legacyIndexes: null }
  if (!cached) return empty
  try {
    const parsed: unknown = JSON.parse(cached)
    if (!Array.isArray(parsed)) return empty
    if (parsed.length > 0 && parsed.every(isIndexEntry)) {
      const legacyIndexes = parsed.map((item) => (typeof item === 'number' ? item : Number.parseInt(item, 10)))
      return { keys: [], legacyIndexes }
    }
    return {
      keys: parsed.filter((item): item is string => typeof item === 'string'),
      legacyIndexes: null
    }
  } catch (error) {
    logger.error('Failed to parse openPanelKeys from localStorage:', error)
    return empty
  }
}

const ChainEditButton = ({
  label,
  active,
  iconClassName,
  onClick
}: {
  label: string
  active: boolean
  iconClassName: string
  onClick: () => void
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    className={clsx(
      'flex cursor-pointer items-center rounded-lg border border-solid p-1',
      'text-text2 hover:bg-bg2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise',
      'dark:text-text2d dark:hover:bg-bg2d',
      active ? 'border-turquoise' : 'border-gray1 dark:border-gray1d'
    )}
    onClick={(event) => {
      event.stopPropagation()
      onClick()
    }}>
    <PencilSquareIcon className={iconClassName} />
  </button>
)

type GetPoolPriceValueFnThor = (params: {
  balance: Balance
  poolDetails: PoolDetails
  pricePool: PricePool
}) => O.Option<BaseAmount>

type GetPoolPriceValueFnMaya = (params: {
  balance: Balance
  poolDetails: PoolDetailsMaya
  pricePool: PricePool
}) => O.Option<BaseAmount>

type Props = {
  disableRefresh: boolean
  chainBalances: ChainBalances
  geckoPrice: Record<string, { usd: number }>
  pricePool: PricePool
  mayaPricePool: PricePool
  poolDetails: PoolDetails
  poolDetailsMaya: PoolDetailsMaya
  pendingPoolDetails: PoolDetails
  pendingPoolsDetailsMaya: PoolDetailsMaya
  poolsData: PoolsDataMap
  poolsDataMaya: PoolsDataMap
  selectAssetHandler: (asset: SelectedWalletAsset) => void
  assetHandler: (asset: SelectedWalletAsset, action: AssetAction) => void
  network: Network
  mimirHalt: MimirHaltRD
  mimirHaltThor: MimirHalt
  mimirHaltMaya: MimirHaltMaya
  haltedChainsThor: Chain[]
  haltedChainsMaya: Chain[]
  hidePrivateData: boolean
  disabledChains: EnabledChain[]
}

export const AssetsTableCollapsable = memo(function AssetsTableCollapsable(props: Props): JSX.Element {
  const {
    disableRefresh,
    chainBalances = [],
    geckoPrice: geckoPriceData,
    pricePool,
    mayaPricePool,
    poolDetails,
    poolDetailsMaya,
    pendingPoolDetails,
    poolsData,
    poolsDataMaya,
    selectAssetHandler,
    assetHandler,
    network,
    mimirHaltThor,
    mimirHaltMaya,
    haltedChainsThor,
    haltedChainsMaya,
    hidePrivateData,
    disabledChains
  } = props

  const { setProtocol } = useApp()
  const intl = useIntl()
  const navigate = useNavigate()
  const isXLargeView = useBreakpoint()?.xl ?? false

  // Get app wallet state to check for standalone ledger mode
  const { appWalletService } = useWalletContext()
  const appWalletState = useObservableState(appWalletService.appWalletState$)
  const isStandaloneLedger = appWalletState && isStandaloneLedgerMode(appWalletState)
  const canEditKeystoreHd = !!appWalletState && isKeystoreMode(appWalletState)
  const [editingRowKey, setEditingRowKey] = useState<string | null>(null)
  // SwitchButton keeps its own on/off state. Bumping this remounts the chain switches
  // so they show the saved state again when saving the chain list fails.
  const [chainSwitchRevision, setChainSwitchRevision] = useState(0)
  const onChainToggleFailed = useCallback((error: unknown) => {
    logger.error('Failed to save enabled chains:', error)
    setChainSwitchRevision((revision) => revision + 1)
  }, [])

  // Chainflip asset list (RD) — used to gate swap fallback to actually supported assets,
  // not just chains. Failure is treated as no Chainflip support so swap UI still works.
  const { getAssetsData$ } = useChainflipContext()
  const [chainflipAssetsRD] = useObservableState(() => getAssetsData$(), RD.success([]))
  const chainflipAssets: ReadonlyArray<AnyAsset> = useMemo(
    () =>
      FP.pipe(
        RD.toOption(chainflipAssetsRD),
        O.map((data) => data.map(cAssetToXAsset).filter((a): a is XAsset | XTokenAsset => a !== null)),
        O.getOrElse<ReadonlyArray<AnyAsset>>(() => [])
      ),
    [chainflipAssetsRD]
  )

  const [showQRModal, setShowQRModal] = useState<O.Option<{ asset: Asset; address: Address }>>(O.none)

  // Memoized event handler to prevent propagation - reusable across components
  const stopPropagation = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
  }, [])

  const legacyOpenIndexes = useRef<number[] | null>(null)
  const [openPanelKeys, setOpenPanelKeys] = useState<string[]>(() => {
    const stored = readOpenPanelKeys(localStorage.getItem('openPanelKeys'))
    legacyOpenIndexes.current = stored.legacyIndexes
    return stored.keys
  })

  const [collapseAll, setCollapseAll] = useState<boolean>(false)

  // Runs before the migration effect. While legacy indexes are still pending, skip the
  // write so an empty key list does not replace the stored indexes.
  useEffect(() => {
    if (legacyOpenIndexes.current) return
    if (openPanelKeys.length === 0) setCollapseAll(true)
    if (openPanelKeys.length === chainBalances.length && chainBalances.length > 0) setCollapseAll(false)

    localStorage.setItem('openPanelKeys', JSON.stringify(openPanelKeys))
  }, [openPanelKeys, chainBalances.length])

  // Every enabled chain has a row once its balances have left RD.initial.
  const allChainsLoaded = useMemo(() => {
    const enabled = (Object.keys(DEFAULT_ENABLED_CHAINS) as EnabledChain[]).filter(
      (chain) => !disabledChains.includes(chain)
    )
    return enabled.length > 0 && enabled.every((chain) => chainBalances.some((row) => row.chain === chain))
  }, [chainBalances, disabledChains])

  useEffect(() => {
    if (!legacyOpenIndexes.current || !allChainsLoaded) return
    const migrated = legacyOpenIndexes.current.flatMap((index) => {
      const row = chainBalances[index]
      return row ? [chainRowKey(row.chain, row.walletType, row.hdMode)] : []
    })
    legacyOpenIndexes.current = null
    setOpenPanelKeys(migrated)
  }, [allChainsLoaded, chainBalances])

  // Forget open rows only for chains the user turned off. Rows that are missing because
  // they are still loading (or re-deriving) keep their saved open state.
  useEffect(() => {
    if (disabledChains.length === 0) return
    setOpenPanelKeys((prev) => {
      const next = prev.filter((key) => !disabledChains.some((chain) => key.startsWith(`${chain}-`)))
      return next.length === prev.length ? prev : next
    })
  }, [disabledChains])

  const handleRefreshClick = (chain: Chain, walletType: WalletType) => {
    const lazyReload = reloadBalancesByChain(chain, walletType)
    lazyReload()
  }

  // store previous data of asset data to render these while reloading
  const previousAssetsTableData = useRef<WalletBalances[]>([])

  const toggleOne = useCallback((key: string) => {
    legacyOpenIndexes.current = null
    setOpenPanelKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]))
  }, [])

  const handleCollapseAll = useCallback(() => {
    legacyOpenIndexes.current = null
    if (collapseAll) {
      const keys = chainBalances.map((row) => chainRowKey(row.chain, row.walletType, row.hdMode))
      setOpenPanelKeys(keys)
      localStorage.setItem('openPanelKeys', JSON.stringify(keys))
    } else {
      setOpenPanelKeys([])
      localStorage.setItem('openPanelKeys', JSON.stringify([]))
    }
    setCollapseAll((prev) => !prev)
  }, [chainBalances, collapseAll])

  const getBalance = useCallback(
    ({ asset, amount }: WalletBalance) => {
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
      let price: string = noDataString // Default to "no data" string

      // Helper function to format price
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

      // Helper function to get price from pool details
      const getPriceThor = (
        getPoolPriceValueFn: GetPoolPriceValueFnThor,
        poolDetails: PoolDetails,
        pricePool: PricePool
      ) => {
        const priceOption = getPoolPriceValueFn({
          balance: { asset, amount },
          poolDetails,
          pricePool
        })
        return formatPrice(priceOption, pricePool.asset)
      }

      const getPriceMaya = (
        getPoolPriceValueFn: GetPoolPriceValueFnMaya,
        poolDetails: PoolDetailsMaya,
        pricePool: PricePool
      ) => {
        const priceOption = getPoolPriceValueFn({
          balance: { asset, amount },
          poolDetails,
          pricePool
        })
        return formatPrice(priceOption, pricePool.asset)
      }

      // USD Asset case
      if (isUSDAsset(asset)) {
        price = balance.toString()
      } else {
        const geckoPrice = geckoPriceData[GECKO_MAP?.[asset.symbol.toUpperCase()]]?.usd
        const isThorchainNonEmpty = poolDetails.length !== 0
        const isMayachainNonEmpty = poolDetailsMaya.length !== 0

        if (isChainOfMaya(asset.chain) && isChainOfThor(asset.chain)) {
          // Chain is supported by both MAYA and THOR, prioritize THOR
          price =
            (isThorchainNonEmpty && getPriceThor(getPoolPriceValue, poolDetails as PoolDetails, pricePool)) ||
            (isMayachainNonEmpty &&
              getPriceMaya(getPoolPriceValueM, poolDetailsMaya as PoolDetailsMaya, mayaPricePool)) ||
            (geckoPrice && formatPrice(O.some(amount.times(geckoPrice)), pricePool.asset)) ||
            price
        } else if (isChainOfMaya(asset.chain)) {
          // Chain is supported only by MAYA
          price =
            (isMayachainNonEmpty &&
              getPriceMaya(getPoolPriceValueM, poolDetailsMaya as PoolDetailsMaya, mayaPricePool)) ||
            (geckoPrice && formatPrice(O.some(amount.times(geckoPrice)), mayaPricePool.asset)) ||
            price
        } else if (isChainOfThor(asset.chain)) {
          // Chain is supported only by THOR
          price =
            (isThorchainNonEmpty && getPriceThor(getPoolPriceValue, poolDetails as PoolDetails, pricePool)) ||
            (geckoPrice && formatPrice(O.some(amount.times(geckoPrice)), pricePool.asset)) ||
            price
        } else {
          // Handle pending pool details
          const priceOptionFromPendingPoolDetails = getPoolPriceValue({
            balance: { asset, amount },
            poolDetails: pendingPoolDetails,
            pricePool
          })
          price = formatPrice(priceOptionFromPendingPoolDetails, pricePool.asset) || price
        }
      }
      return {
        balance,
        price
      }
    },
    [geckoPriceData, mayaPricePool, pendingPoolDetails, poolDetails, poolDetailsMaya, pricePool]
  )

  const onRowHandler = useCallback(
    (walletBalance: WalletBalance) => {
      const { price } = getBalance(walletBalance)
      const { asset, walletAccount, walletAddress, walletIndex, walletType, hdMode } = walletBalance

      selectAssetHandler({ asset, walletAccount, walletAddress, walletIndex, walletType, hdMode, price })
    },
    [getBalance, selectAssetHandler]
  )

  const renderActionColumn = useCallback(
    ({ asset, walletAddress, walletAccount, walletIndex, walletType, hdMode }: WalletBalance) => {
      const walletAsset: SelectedWalletAsset = { asset, walletAddress, walletAccount, walletIndex, walletType, hdMode }
      const normalizedAssetString = assetToString(asset).toUpperCase()
      const hasActivePool: boolean = FP.pipe(
        O.fromNullable(poolsData[normalizedAssetString]),
        O.alt(() => O.fromNullable(poolsDataMaya[normalizedAssetString])),
        O.isSome
      )

      const createAction = (labelId: string, callback: () => void) => ({
        label: intl.formatMessage({ id: labelId }),
        callback
      })

      const actions: ActionButtonAction[] = [
        createAction('wallet.action.send', () => assetHandler(walletAsset, 'send'))
      ]

      // Swap-button visibility intentionally does NOT depend on Midgard pool data.
      // Midgard is analytics; the source of truth for routability is the THOR/MAYA
      // node quote at swap time. Targets are constant so the button is always
      // reachable — SwapView surfaces the actual node-side error when a route fails.
      // The orange ("warning") color below still signals halt state because that
      // comes from mimir + inbound_addresses (node-side, not Midgard).

      // Sensible defaults: pair against BTC (or ETH when the asset is BTC) so the
      // swap form opens on a meaningful pair regardless of pool data availability.
      const defaultSwapTargetAsset = isBtcAsset(asset) ? AssetETH : AssetBTC

      // Route-availability for orange color. Chain-level check + mimir + inbound
      // halt state. Special cases: RUNE is routable on both THOR (native) and
      // MAYA (via the THOR.RUNE pool); CACAO is routable on MAYA as its reference asset.
      const isThorRoutable = isChainOfThor(asset.chain) || isRuneNativeAsset(asset)
      const isMayaRoutable = isChainOfMaya(asset.chain) || isCacaoAsset(asset) || isRuneNativeAsset(asset)
      const thorRouteOpen =
        isThorRoutable &&
        !disableTradingActions({ chain: asset.chain, haltedChains: haltedChainsThor, mimirHalt: mimirHaltThor })
      const mayaRouteOpen =
        isMayaRoutable &&
        !disableTradingActionsMaya({ chain: asset.chain, haltedChains: haltedChainsMaya, mimirHalt: mimirHaltMaya })
      const chainflipRouteOpen = isChainflipSupportedAsset(asset, chainflipAssets)
      const hasViableRoute = thorRouteOpen || mayaRouteOpen || chainflipRouteOpen
      // 'impaired' renders the swap button with an amber outline + hover pulse
      // and a tooltip explaining the route may not work — the button stays
      // clickable so the user can still reach SwapView and see the real error.
      const swapActionColor: 'impaired' | undefined = hasViableRoute ? undefined : 'impaired'
      const swapActionTitle = hasViableRoute ? undefined : intl.formatMessage({ id: 'halt.swap.routeImpaired' })

      const pushSwapAction = (source: string, target: string) => {
        actions.push({
          ...createAction('common.swap', () =>
            navigate(
              poolsRoutes.swap.path({
                source,
                target,
                sourceWalletType: walletType,
                targetWalletType: DEFAULT_WALLET_TYPE,
                sourceHdMode: hdMode
              })
            )
          ),
          color: swapActionColor,
          title: swapActionTitle
        })
      }

      if (isRuneNativeAsset(asset)) {
        pushSwapAction(assetToString(asset), assetToString(AssetBTC))
      }
      if (isRuneNativeAsset(asset) && !isStandaloneLedger) {
        actions.push(
          createAction('common.trade', () => {
            setProtocol(THORChain)
            navigate(
              poolsRoutes.swap.path({
                source: assetToString(asset),
                target: `${AssetBTC.chain}~${AssetBTC.symbol}`,
                sourceWalletType: walletType,
                targetWalletType: DEFAULT_WALLET_TYPE
              })
            )
          })
        )
      }

      if (isCacaoAsset(asset)) {
        pushSwapAction(assetToString(asset), assetToString(AssetBTC))
      }
      if (isCacaoAsset(asset) && !isStandaloneLedger) {
        actions.push(
          createAction('common.trade', () => {
            setProtocol(MAYAChain)
            navigate(
              poolsRoutes.swap.path({
                source: assetToString(asset),
                target: `${AssetBTC.chain}~${AssetBTC.symbol}`,
                sourceWalletType: walletType,
                targetWalletType: DEFAULT_WALLET_TYPE
              })
            )
          })
        )
      }

      if (isSynthAsset(asset)) {
        pushSwapAction(`${asset.chain}/${asset.symbol}`, assetToString(AssetCacao))
      }

      if (!isSynthAsset(asset) && !isCacaoAsset(asset) && !isRuneNativeAsset(asset) && !isSecuredAsset(asset)) {
        pushSwapAction(assetToString(asset), assetToString(defaultSwapTargetAsset))
      }
      if (isSecuredAsset(asset)) {
        // Secured-asset target keeps its `CHAIN-SYMBOL` URL form pointing at a
        // safe default (ETH-ETH when source is BTC-secured, otherwise BTC-BTC).
        const securedTarget = isBtcSecuredAsset(asset)
          ? `${AssetETH.chain}-${AssetETH.symbol}`
          : `${AssetBTC.chain}-${AssetBTC.symbol}`
        pushSwapAction(assetToString(asset), securedTarget)
      }

      if (hasActivePool && !isStandaloneLedger) {
        actions.push(
          createAction('common.add', () => {
            setProtocol(isChainOfThor(asset.chain) && !isRuneNativeAsset(asset) ? THORChain : MAYAChain)
            navigate(
              poolsRoutes.deposit.path({
                asset: assetToString(asset),
                assetWalletType: walletType,
                dexWalletType: DEFAULT_WALLET_TYPE
              })
            )
          })
        )
      }

      if ((isRuneNativeAsset(asset) || isCacaoAsset(asset) || isTCYAsset(asset)) && !isStandaloneLedger) {
        actions.push(createAction('wallet.action.deposit', () => assetHandler(walletAsset, 'deposit')))
      }

      return (
        <div className="flex justify-center">
          <ActionButton size="normal" actions={actions} />
        </div>
      )
    },
    [
      poolsData,
      poolsDataMaya,
      intl,
      assetHandler,
      navigate,
      setProtocol,
      isStandaloneLedger,
      chainflipAssets,
      mimirHaltThor,
      mimirHaltMaya,
      haltedChainsThor,
      haltedChainsMaya
    ]
  )

  const columns: AppColumnDef<WalletBalance>[] = useMemo(
    () => [
      {
        accessorKey: 'asset',
        header: intl.formatMessage({ id: 'common.pool' }),
        cell: ({ row }) => {
          const { asset } = row.original
          const chainId = assetChainQualifier(asset)
          return (
            <div className="flex items-center space-x-4 pl-4">
              <AssetIcon asset={asset} size="normal" network={network} />
              <div className="flex flex-col">
                <Label className="!text-16 !leading-[18px]" textTransform="uppercase" weight="bold">
                  {asset.ticker}
                </Label>
                {chainId && (
                  <Label color="input" textTransform="uppercase" weight="bold">
                    {chainId}
                  </Label>
                )}
                {isSynthAsset(asset) && (
                  <AssetSynthLabel className="mt-0.5 px-1 text-[10px] leading-[12px]">synth</AssetSynthLabel>
                )}
                {isSecuredAsset(asset) && (
                  <AssetSecuredLabel className="mt-0.5 px-1 text-[10px] leading-[12px]">secured</AssetSecuredLabel>
                )}
              </div>
            </div>
          )
        }
      },
      {
        accessorKey: 'balance',
        header: '',
        cell: ({ row }) => {
          const { balance, price } = getBalance(row.original)

          return (
            <div className="flex flex-col items-end justify-center font-main">
              <div className="text-16 text-text0 dark:text-text0d">{hidePrivateData ? hiddenString : balance}</div>
              <div className="text-14 text-gray2 dark:text-gray2d">{hidePrivateData ? hiddenString : price}</div>
            </div>
          )
        }
      },
      {
        accessorKey: 'action',
        header: '',
        cell: ({ row }) => renderActionColumn(row.original),
        size: isXLargeView ? 150 : 250
      }
    ],
    [getBalance, hidePrivateData, intl, isXLargeView, network, renderActionColumn]
  )

  const renderAssetsTable = useCallback(
    ({ tableData, loading = false }: { tableData: WalletBalances; loading?: boolean }) => {
      return (
        <Table
          columns={columns}
          data={tableData}
          hideHeader
          hideVerticalBorder
          loading={loading}
          onClickRow={onRowHandler}
        />
      )
    },
    [columns, onRowHandler]
  )

  const renderBalances = useCallback(
    ({ balancesRD, index, chain }: { balancesRD: WalletBalancesRD; index: number; chain: Chain }) => {
      return FP.pipe(
        balancesRD,
        RD.fold(
          () => renderAssetsTable({ tableData: [], loading: false }),
          () => {
            const data = previousAssetsTableData.current[index] ?? []
            return renderAssetsTable({
              tableData: data,
              loading: true
            })
          },
          ({ msg }: ApiError) => {
            return <ErrorView className="rounded-none border-t border-gray0/40 dark:border-gray0d/40" title={msg} />
          },
          (balances) => {
            // Check if balances array is empty
            if (balances.length === 0) {
              // Mock data to show at least one asset with zero baseAmount
              balances = [
                {
                  asset: getChainAsset(chain),
                  amount: ZERO_BASE_AMOUNT,
                  walletAddress: 'mock-address',
                  walletType: WalletType.Keystore,
                  walletAccount: 0,
                  walletIndex: 0,
                  hdMode: 'default'
                }
              ]
            }

            const sortedBalances = balances.sort((a, b) => b.amount.amount().minus(a.amount.amount()).toNumber())
            previousAssetsTableData.current[index] = sortedBalances
            return renderAssetsTable({
              tableData: sortedBalances,
              loading: false
            })
          }
        )
      )
    },
    [renderAssetsTable]
  )

  const clearEditForChain = useCallback((chain: Chain) => {
    setEditingRowKey((current) => {
      if (current === disabledChainKey(chain) || current?.startsWith(`${chain}-`)) return null
      return current
    })
  }, [])

  const renderHdEditor = useCallback(
    (chain: Chain, className: string) => (
      <div className={className}>
        <KeystoreHDSettingsPanel key={chain} chain={chain} network={network} />
      </div>
    ),
    [network]
  )

  const renderHeader = useCallback(
    (
      { chain, walletType, walletAddress: oWalletAddress, balances: balancesRD, hdMode }: ChainBalance,
      isOpen: boolean
    ) => {
      const rowKey = chainRowKey(chain, walletType, hdMode)
      const showHdEdit = canEditKeystoreHd && isKeystoreWallet(walletType) && chainSupportsHdEdit(chain)
      const walletAddress = FP.pipe(
        oWalletAddress,
        O.getOrElse(() => intl.formatMessage({ id: 'wallet.errors.address.invalid' }))
      )

      const balanceError = RD.isFailure(balancesRD) ? balancesRD.error.msg : undefined
      const assetsTxt =
        balanceError ??
        FP.pipe(
          balancesRD,
          RD.fold(
            () => '',
            () => intl.formatMessage({ id: 'common.loading' }),
            () => '',
            (balances) => {
              const nonZeroBalances = balances.filter((balance: Balance) => balance.amount.gt(0))
              const length = nonZeroBalances.length
              const i18nKey = length === 1 ? 'common.asset' : 'common.assets'
              return `(${length} ${intl.formatMessage({ id: i18nKey })})`
            }
          )
        )
      const editLabel = intl.formatMessage({ id: 'wallet.assets.editChain' }, { chain })
      return {
        identity: (
          <div className="flex min-w-0 flex-row items-center space-x-2 bg-bg0 py-1 dark:bg-bg0d">
            {!isOpen && <ChainIcon chain={chain} />}
            <Label className="!w-auto" textTransform="uppercase">
              {chainToString(chain)}
            </Label>
            {!isKeystoreWallet(walletType) && (
              <WalletTypeLabel className="border border-solid border-gray0 bg-bg2 dark:border-gray0d dark:bg-bg2d">
                {walletTypeToI18n(walletType, intl)}
              </WalletTypeLabel>
            )}
            {hdMode === 'p2tr' && (
              <WalletTypeLabel className="border border-solid border-gray0 bg-bg2 dark:border-gray0d dark:bg-bg2d">
                {intl.formatMessage({ id: 'common.taproot' })}
              </WalletTypeLabel>
            )}
            <Label
              className="flex !w-auto min-w-0 items-center space-x-2"
              color={balanceError ? 'error' : 'gray'}
              textTransform={balanceError ? 'none' : 'uppercase'}>
              <span className={balanceError ? 'max-w-72 truncate' : undefined} title={balanceError}>
                {assetsTxt}
              </span>
              {isEvmChain(chain) && (
                <InfoIcon tooltip={intl.formatMessage({ id: 'wallet.evmToken.tooltip' })} color="primary" />
              )}
            </Label>
          </div>
        ),
        controls: (
          <div className="flex shrink-0 items-center gap-2 bg-bg0 py-1 dark:bg-bg0d">
            <SwitchButton
              key={chainSwitchRevision}
              active
              label={intl.formatMessage({ id: 'wallet.assets.disableChain' }, { chain })}
              onChange={(enabled) => {
                if (enabled) return
                clearEditForChain(chain)
                removeChain(chain).catch(onChainToggleFailed)
              }}
            />
            {showHdEdit && (
              <ChainEditButton
                label={editLabel}
                active={editingRowKey === rowKey}
                iconClassName="h-5 w-5 text-text0 dark:text-text0d"
                onClick={() => setEditingRowKey((current) => (current === rowKey ? null : rowKey))}
              />
            )}
          </div>
        ),
        trailing: (
          <div className="flex items-center justify-end space-x-2 bg-bg0 py-1 pr-2 dark:bg-bg0d">
            <Label className="flex items-center text-text0 dark:text-text0d" color="gray" textTransform="none">
              {hidePrivateData ? hiddenString : truncateAddress(walletAddress, chain, network)}
            </Label>
            <div className="flex items-center justify-end space-x-2">
              <IconButton onClick={stopPropagation}>
                <CopyLabel iconClassName="!text-text2 dark:!text-text2d" textToCopy={walletAddress} />
              </IconButton>
              <IconButton
                disabled={disableRefresh}
                onClick={(e) => {
                  e.stopPropagation()
                  handleRefreshClick(chain, walletType)
                }}>
                <ArrowPathIcon className="ease h-5 w-5 text-text0 group-hover:rotate-180 dark:text-text0d" />
              </IconButton>
              <IconButton
                onClick={(e) => {
                  e.stopPropagation()
                  setShowQRModal(O.some({ asset: getChainAsset(chain), address: walletAddress }))
                }}>
                <QrCodeIcon className="ease h-5 w-5 text-text0 group-hover:rotate-180 dark:text-text0d" />
              </IconButton>
              <IconButton
                onClick={(e) => {
                  e.stopPropagation()
                  navigate(poolsRoutes.detail.path({ asset: assetToString(getChainAsset(chain)) }))
                }}>
                <ChartBarIcon className="ease h-5 w-5 text-text0 dark:text-text0d" />
              </IconButton>
            </div>
          </div>
        )
      }
    },
    [
      canEditKeystoreHd,
      chainSwitchRevision,
      clearEditForChain,
      disableRefresh,
      editingRowKey,
      hidePrivateData,
      intl,
      navigate,
      network,
      onChainToggleFailed,
      stopPropagation
    ]
  )

  const renderPanel = useCallback(
    ({ chain, walletAddress: oWalletAddress, balances: balancesRD }: ChainBalance, key: number) => {
      if (O.isNone(oWalletAddress) && RD.isInitial(balancesRD)) {
        return null
      }

      return renderBalances({
        balancesRD,
        index: key,
        chain
      })
    },
    [renderBalances]
  )

  const closeQrModal = useCallback(() => setShowQRModal(O.none), [setShowQRModal])

  const renderQRCodeModal = useMemo(() => {
    return FP.pipe(
      showQRModal,
      O.map(({ asset, address }) => (
        <QRCodeModal
          key="qr-modal"
          asset={asset}
          address={address}
          network={network}
          visible={true}
          onCancel={closeQrModal}
          onOk={closeQrModal}
        />
      )),
      O.getOrElse(() => <></>)
    )
  }, [showQRModal, network, closeQrModal])

  const editingDisabledChain = disabledChains.find((chain) => editingRowKey === disabledChainKey(chain))

  return (
    <>
      <div className="flex w-full flex-col gap-2">
        <div className="flex w-full items-start justify-between gap-2">
          <div
            className="my-2 shrink-0 cursor-pointer rounded-md border border-solid border-turquoise bg-bg0 px-2 py-1 text-14 text-text2 dark:border-gray1d dark:bg-bg0d dark:text-text2d"
            onClick={handleCollapseAll}>
            {openPanelKeys.length === 0
              ? intl.formatMessage({ id: 'common.expandAll' })
              : intl.formatMessage({ id: 'common.collapseAll' })}
          </div>
          {disabledChains.length > 0 ? (
            <div className="my-2 flex min-w-0 flex-wrap items-center justify-end gap-2 text-14 text-text2 dark:text-text2d">
              <p className="text-warning0 dark:text-warning0d">{intl.formatMessage({ id: 'common.disabledChains' })}</p>
              {disabledChains.map((chain) => {
                const rowKey = disabledChainKey(chain)
                const showHdEdit = canEditKeystoreHd && chainSupportsHdEdit(chain)
                return (
                  <span key={chain} className="flex items-center gap-1 rounded bg-gray0 px-2 py-1 dark:bg-gray0d">
                    <span className="text-text0 dark:text-text0d">{chain}</span>
                    <SwitchButton
                      key={chainSwitchRevision}
                      active={false}
                      label={intl.formatMessage({ id: 'wallet.assets.enableChain' }, { chain })}
                      onChange={(enabled) => {
                        if (!enabled) return
                        clearEditForChain(chain)
                        addChain(chain).catch(onChainToggleFailed)
                      }}
                    />
                    {showHdEdit && (
                      <ChainEditButton
                        label={intl.formatMessage({ id: 'wallet.assets.editChain' }, { chain })}
                        active={editingRowKey === rowKey}
                        iconClassName="h-4 w-4 text-text0 dark:text-text0d"
                        onClick={() => setEditingRowKey((current) => (current === rowKey ? null : rowKey))}
                      />
                    )}
                  </span>
                )
              })}
            </div>
          ) : (
            <></>
          )}
        </div>
        {editingDisabledChain
          ? renderHdEditor(
              editingDisabledChain,
              'rounded-lg border border-solid border-gray0 bg-bg0 px-4 py-2 dark:border-gray0d dark:bg-bg0d'
            )
          : null}
      </div>

      <div className="space-y-2">
        {chainBalances.map((chainBalance, index) => {
          const rowKey = chainRowKey(chainBalance.chain, chainBalance.walletType, chainBalance.hdMode)
          const isOpen = openPanelKeys.includes(rowKey)
          const showRowEditor =
            editingRowKey === rowKey &&
            canEditKeystoreHd &&
            isKeystoreWallet(chainBalance.walletType) &&
            chainSupportsHdEdit(chainBalance.chain)

          const headerParts = renderHeader(chainBalance, isOpen)
          return (
            <Collapse
              key={rowKey}
              className="bg-bg0 dark:bg-bg0d"
              header={headerParts.identity}
              controls={headerParts.controls}
              trailing={headerParts.trailing}
              extra={
                showRowEditor
                  ? renderHdEditor(chainBalance.chain, 'border-t border-gray0/70 px-4 py-2 dark:border-gray0d')
                  : undefined
              }
              isOpen={isOpen}
              onToggle={() => toggleOne(rowKey)}>
              {renderPanel(chainBalance, index)}
              {renderQRCodeModal}
            </Collapse>
          )
        })}
      </div>
    </>
  )
})
