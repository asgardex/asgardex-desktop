import React, { useEffect, useMemo } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { MayaChain } from '@xchainjs/xchain-mayachain-query'

import { function as FP } from 'fp-ts'
import { useObservableState } from 'observable-hooks'
import { useIntl } from 'react-intl'
import { useLocation } from 'react-router-dom'
import { DEFAULT_LOCALE } from '../../../shared/i18n/const'
import { THORChain } from '../../../shared/utils/chainIds'
import { envOrDefault } from '../../../shared/utils/env'
import { Header } from '../../components/header'
import { Sidebar } from '../../components/sidebar'
import { Alert } from '../../components/uielements/alert'
import { BorderButton } from '../../components/uielements/button'
import { TransactionQuickDial } from '../../components/uielements/quickDial'
import { useChainflipContext } from '../../contexts/ChainflipContext'
import { useI18nContext } from '../../contexts/I18nContext'
import { useMayachainContext } from '../../contexts/MayachainContext'
import { useMidgardContext } from '../../contexts/MidgardContext'
import { useMidgardMayaContext } from '../../contexts/MidgardMayaContext'
import { useOneClickContext } from '../../contexts/OneClickContext'
import { useThorchainContext } from '../../contexts/ThorchainContext'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import { useKeystoreIdleLock } from '../../hooks/useKeystoreIdleLock'
import { useKeystoreWallets } from '../../hooks/useKeystoreWallets'
import { useLedgerAddresses } from '../../hooks/useLedgerAddresses'
import { useThorchainMimirHalt } from '../../hooks/useMimirHalt'
import { useMayachainMimirHalt } from '../../hooks/useMimirHaltMaya'
import { useTheme } from '../../hooks/useTheme'
import { noWallet, vultisigCreate, vultisigSecureCreate } from '../../routes/wallet'
import { base as createWalletBase } from '../../routes/wallet/create'
import { base as importWalletBase } from '../../routes/wallet/imports'
import { useApp } from '../../store/app/hooks'
import { ViewRoutes } from '../ViewRoutes'
import HaltedChainsWarning, { getHaltPageContext, HaltBannerSlotProvider } from './AppHaltedChains'
import MidgardErrorAlert from './AppMidgardError'
import { AppUpdateView } from './AppUpdateView'

export const AppView = (): JSX.Element => {
  const intl = useIntl()
  const { protocol } = useApp()
  useKeystoreIdleLock()

  const { locale$ } = useI18nContext()
  const currentLocale = useObservableState(locale$, DEFAULT_LOCALE)

  const location = useLocation()
  // Pools overview draws this under its tab row. Every other page keeps it above the view.
  const haltBannerInPools = getHaltPageContext(location.pathname).isPoolPage
  const { isLight } = useTheme()

  const shouldHideLayout = useMemo(() => {
    const isNoWalletView = location.pathname === noWallet.path()
    const isCreateWalletView = location.pathname.includes(createWalletBase.path())
    const isImportWalletView = location.pathname.includes(importWalletBase.path())
    const isVultisigCreateView =
      location.pathname === vultisigCreate.path() || location.pathname === vultisigSecureCreate.path()

    return isNoWalletView || isCreateWalletView || isImportWalletView || isVultisigCreateView
  }, [location.pathname])

  const isDesktopView = useBreakpoint()?.lg ?? false

  // locale
  useEffect(() => {
    // Needed to update Electron native menu according to the selected locale
    window.apiLang.update(currentLocale)
  }, [currentLocale])

  // Add/remove `dark` selector depending on selected theme (needed for tailwind)
  useEffect(() => {
    if (isLight) {
      document.documentElement.classList.remove('dark')
    } else {
      document.documentElement.classList.add('dark')
    }
  }, [isLight])

  const {
    service: {
      apiEndpoint$,
      reloadApiEndpoint,
      pools: { haltedChains$ },
      healthStatus$
    }
  } = useMidgardContext()
  const {
    service: {
      apiEndpoint$: apiEndpointMaya$,
      reloadApiEndpoint: reloadApiEndpointMaya,
      pools: { haltedChains$: haltedChainsMaya$ },
      healthStatus$: healthStatusMaya$
    }
  } = useMidgardMayaContext()

  const apiEndpointThor = useObservableState(apiEndpoint$, RD.initial)
  const apiEndpointMaya = useObservableState(apiEndpointMaya$, RD.initial)

  const midgardStatusRD = useObservableState(healthStatus$, RD.initial)
  const midgardMayaStatusRD = useObservableState(healthStatusMaya$, RD.initial)

  const haltedChainsThorRD = useObservableState(haltedChains$, RD.initial)
  const haltedChainsMayaRD = useObservableState(haltedChainsMaya$, RD.initial)

  const { walletsPersistentRD, reload: reloadPersistentWallets } = useKeystoreWallets()
  const { ledgerAddressesPersistentRD, reloadPersistentLedgerAddresses } = useLedgerAddresses()

  const { mimirHaltRD: mimirHaltThorRD, confirmedMimirHalt: confirmedMimirHaltThor } = useThorchainMimirHalt()
  const { mimirHaltRD: mimirHaltMayaRD, confirmedMimirHalt: confirmedMimirHaltMaya } = useMayachainMimirHalt()

  // Transaction tracking services
  const { transactionTrackingService: thorchainTransactionTrackingService } = useThorchainContext()
  const { transactionTrackingService: mayachainTransactionTrackingService } = useMayachainContext()
  const { transactionTrackingService: chainflipTransactionTrackingService } = useChainflipContext()
  const { transactionTrackingService: oneClickTransactionTrackingService } = useOneClickContext()

  const renderImportKeystoreWalletsError = useMemo(() => {
    const empty = () => <></>
    return FP.pipe(
      walletsPersistentRD,
      RD.fold(
        empty,
        empty,
        (e) => (
          <Alert
            className="mb-2 lg:mb-10 lg:first:mb-2"
            type="warning"
            title={intl.formatMessage({ id: 'wallet.imports.error.keystore.import' })}
            description={e?.message ?? e.toString()}
            action={
              <BorderButton color="warning" size="medium" onClick={reloadPersistentWallets}>
                {intl.formatMessage({ id: 'common.retry' })}
              </BorderButton>
            }
          />
        ),
        empty
      )
    )
  }, [walletsPersistentRD, reloadPersistentWallets, intl])

  const renderImportLedgerAddressesError = useMemo(() => {
    const empty = () => <></>
    return FP.pipe(
      ledgerAddressesPersistentRD,
      RD.fold(
        empty,
        empty,
        (e) => (
          <Alert
            className="mb-2 lg:mb-10 lg:first:mb-2"
            type="warning"
            title={intl.formatMessage({ id: 'wallet.imports.error.ledger.import' })}
            description={e?.message ?? e.toString()}
            action={
              <BorderButton color="warning" size="medium" onClick={reloadPersistentLedgerAddresses}>
                {intl.formatMessage({ id: 'common.retry' })}
              </BorderButton>
            }
          />
        ),
        empty
      )
    )
  }, [ledgerAddressesPersistentRD, reloadPersistentLedgerAddresses, intl])

  const haltBanner = (
    <HaltedChainsWarning
      poolProtocol={haltBannerInPools ? protocol : undefined}
      protocols={[
        {
          protocol: THORChain,
          haltedChainsRD: haltedChainsThorRD,
          mimirHaltRD: mimirHaltThorRD,
          confirmedMimirHalt: confirmedMimirHaltThor,
          midgardStatusRD: midgardStatusRD
        },
        {
          protocol: MayaChain,
          haltedChainsRD: haltedChainsMayaRD,
          mimirHaltRD: mimirHaltMayaRD,
          confirmedMimirHalt: confirmedMimirHaltMaya,
          midgardStatusRD: midgardMayaStatusRD
        }
      ]}
    />
  )

  return (
    <div className="h-screen bg-bg3 p-0 font-main dark:bg-bg3d">
      {shouldHideLayout ? (
        <ViewRoutes />
      ) : (
        <div className="flex h-full flex-col">
          <div className="flex h-full flex-row bg-bg3 dark:bg-bg3d">
            {isDesktopView && <Sidebar commitHash={envOrDefault($COMMIT_HASH, '')} isDev={$IS_DEV} />}
            <div className="flex w-full flex-col overflow-auto p-4 lg:w-[calc(100vw-240px)] lg:px-12 lg:py-8">
              <AppUpdateView />
              <Header />
              <MidgardErrorAlert apiEndpoint={apiEndpointThor} reloadHandler={reloadApiEndpoint} />
              <MidgardErrorAlert apiEndpoint={apiEndpointMaya} reloadHandler={reloadApiEndpointMaya} />
              {renderImportKeystoreWalletsError}
              {renderImportLedgerAddressesError}
              <HaltBannerSlotProvider value={haltBannerInPools ? haltBanner : null}>
                {!haltBannerInPools && <div className="mb-4 flex flex-col gap-2">{haltBanner}</div>}
                <ViewRoutes />
              </HaltBannerSlotProvider>
            </div>
          </div>

          {/* Transaction Quick Dial - only show on desktop view */}
          {isDesktopView && (
            <TransactionQuickDial
              thorchainTransactionTrackingService={thorchainTransactionTrackingService}
              mayachainTransactionTrackingService={mayachainTransactionTrackingService}
              chainflipTransactionTrackingService={chainflipTransactionTrackingService}
              oneClickTransactionTrackingService={oneClickTransactionTrackingService}
            />
          )}
        </div>
      )}
    </div>
  )
}
