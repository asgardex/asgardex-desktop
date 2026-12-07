import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { Listbox, ListboxButton, ListboxOption, ListboxOptions } from '@headlessui/react'
import { CheckIcon, ChevronDownIcon, PlusCircleIcon } from '@heroicons/react/24/outline'
import clsx from 'clsx'
import { array as A, function as FP, option as O } from 'fp-ts'
import { useIntl } from 'react-intl'
import { useNavigate } from 'react-router-dom'

import { WalletType } from '../../../../shared/wallet/types'
import { createScopedLogger } from '../../../helpers/logger'
import { truncateMiddle } from '../../../helpers/stringHelper'

const logger = createScopedLogger('HeaderLock')
import * as walletRoutes from '../../../routes/wallet'
import { KeystoreState, Wallet } from '../../../services/wallet/types'
import { LockIcon, UnlockIcon } from '../../icons'
import { BaseButton } from '../../uielements/button'
import { Tooltip } from '../../uielements/tooltip'
import { VultisigMark } from './VultisigMark'

// Phase D → 4F: Props simplified to use unified wallet API from appWalletService
export type Props = {
  keystoreState: KeystoreState
  lockHandler: FP.Lazy<void>
  isLocked: boolean
  // Phase D → 4F: Unified wallet props
  allWallets: Wallet[]
  activeWallet: O.Option<Wallet>
  /** Standalone Ledger mode. Label is Ledger and the keystore lock is hidden. */
  ledgerMode: boolean
  selectWallet: (wallet: Wallet) => Promise<void>
}

export const HeaderLock = (props: Props): JSX.Element => {
  const {
    keystoreState: _keystoreState, // kept for potential future use
    lockHandler: onPress,
    isLocked,
    // Phase D: Unified wallet props from appWalletService
    allWallets,
    activeWallet: oSelectedWallet,
    ledgerMode,
    selectWallet
  } = props

  const intl = useIntl()
  const navigate = useNavigate()

  const hasWallets = allWallets.length > 0

  const [selectError, setSelectError] = useState(false)
  const [walletMenuKey, setWalletMenuKey] = useState(0)
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (errorTimerRef.current) clearTimeout(errorTimerRef.current)
    }
  }, [])

  // Phase D → 4F: Selection handler simplified - just calls unified selectWallet
  const handleWalletChange = useCallback(
    (wallet: Wallet) => {
      setSelectError(false)
      selectWallet(wallet).catch((error) => {
        logger.error('Failed to select wallet:', error)
        setSelectError(true)
        if (errorTimerRef.current) clearTimeout(errorTimerRef.current)
        errorTimerRef.current = setTimeout(() => setSelectError(false), 5000)
      })
    },
    [selectWallet]
  )

  // Remount closes the uncontrolled Listbox. A ListboxOption would call selectWallet.
  const openAddWallet = useCallback(() => {
    setWalletMenuKey((key) => key + 1)
    navigate(walletRoutes.noWallet.path())
  }, [navigate])

  const renderWallets = useMemo(() => {
    if (O.isNone(oSelectedWallet) && !ledgerMode) return <></>

    const selectedWallet = O.toUndefined(oSelectedWallet)
    const label = ledgerMode
      ? intl.formatMessage({ id: 'common.ledger' })
      : selectedWallet
        ? truncateMiddle(selectedWallet.name, { start: 3, end: 3, max: 6 })
        : ''
    const vultisigSelected = !ledgerMode && selectedWallet?.type === WalletType.Vultisig

    return (
      <div className="ease z-10 flex h-[25px] items-center rounded-full bg-bg0 drop-shadow dark:bg-gray0d">
        {!ledgerMode && (
          <div
            className="ease rounded-full border-4 border-bg0 bg-bg0 dark:border-gray0d dark:bg-gray0d"
            onClick={() => onPress()}>
            {vultisigSelected ? (
              <VultisigMark className="h-[28px] w-[28px] cursor-pointer" />
            ) : isLocked ? (
              <LockIcon className="h-[28px] w-[28px] cursor-pointer" />
            ) : (
              <UnlockIcon className="h-[28px] w-[28px] cursor-pointer" />
            )}
          </div>
        )}
        {selectedWallet ? (
          <Listbox
            key={walletMenuKey}
            by={(a, b) => !!a && !!b && a.type === b.type && a.id === b.id}
            onChange={(wallet) => {
              if (wallet) handleWalletChange(wallet)
            }}
            value={ledgerMode ? null : selectedWallet}>
            <div className="relative">
              <ListboxButton
                as="div"
                className={clsx(
                  'group flex cursor-pointer items-center',
                  'font-main text-14 text-text1 dark:text-text1d',
                  ledgerMode ? 'px-10px' : 'pr-10px pl-5px',
                  'transition duration-300 ease-in-out'
                )}>
                {({ open }) => (
                  <>
                    <span className="flex w-full items-center">{label}</span>
                    <ChevronDownIcon
                      className={clsx('ease h-20px w-20px group-hover:rotate-180', { 'rotate-180': open })}
                    />
                  </>
                )}
              </ListboxButton>
              <ListboxOptions
                className={clsx(
                  'absolute top-[35px] left-[-100px]',
                  'z-[2000] mt-1 max-h-60 w-[200px]',
                  'overflow-auto bg-bg0 dark:bg-bg0d',
                  'drop-shadow-lg focus:outline-hidden',
                  'rounded-md border border-solid border-gray0 dark:border-gray0d'
                )}>
                {FP.pipe(
                  allWallets,
                  A.map((wallet) => {
                    const selected =
                      !ledgerMode && wallet.type === selectedWallet.type && wallet.id === selectedWallet.id
                    return (
                      <ListboxOption
                        disabled={selected}
                        className={clsx(
                          'flex items-center select-none',
                          'px-20px py-10px',
                          'font-main text-14 text-text1 dark:text-text1d',
                          selected
                            ? 'cursor-disabled text-gray2 dark:text-gray2d'
                            : 'cursor-pointer hover:bg-gray0 hover:text-gray2 dark:hover:bg-gray0d dark:hover:text-gray2d'
                        )}
                        key={`${wallet.type}-${wallet.id}`}
                        value={wallet}>
                        <span className="flex min-w-0 flex-1 items-center">
                          <span className="truncate">{truncateMiddle(wallet.name, { start: 9, end: 9, max: 20 })}</span>
                          {wallet.type === WalletType.Vultisig && (
                            <span className="ml-auto pl-2">
                              <VultisigMark className="h-4 w-4 shrink-0" />
                            </span>
                          )}
                        </span>
                        <CheckIcon
                          className={clsx('ml-2 h-20px w-20px shrink-0 text-turquoise', !selected && 'invisible')}
                        />
                      </ListboxOption>
                    )
                  })
                )}
                <div className="sticky bottom-0 border-t border-solid border-gray0 bg-bg0 dark:border-gray0d dark:bg-bg0d">
                  <button
                    type="button"
                    className={clsx(
                      'flex w-full cursor-pointer items-center gap-2',
                      'px-20px py-10px',
                      'font-main text-14 text-text1 dark:text-text1d',
                      'hover:bg-gray0 hover:text-gray2 dark:hover:bg-gray0d dark:hover:text-gray2d'
                    )}
                    onClick={openAddWallet}>
                    <PlusCircleIcon className="h-20px w-20px shrink-0" />
                    {intl.formatMessage({ id: 'wallet.add.label' })}
                  </button>
                </div>
              </ListboxOptions>
            </div>
          </Listbox>
        ) : (
          <span className="px-10px font-main text-14 text-text1 dark:text-text1d">{label}</span>
        )}
      </div>
    )
  }, [
    allWallets,
    handleWalletChange,
    intl,
    isLocked,
    ledgerMode,
    openAddWallet,
    oSelectedWallet,
    onPress,
    walletMenuKey
  ])

  const renderAddWallet = useMemo(
    () => (
      <Tooltip title={intl.formatMessage({ id: 'wallet.add.label' })}>
        <BaseButton className="!p-0 text-warning0" onClick={() => navigate(walletRoutes.noWallet.path())}>
          <PlusCircleIcon className="ml-5px h-[28px] w-[28px]" />
        </BaseButton>
      </Tooltip>
    ),
    [intl, navigate]
  )

  return (
    <div className="relative flex justify-center">
      {ledgerMode || hasWallets ? renderWallets : renderAddWallet}
      {selectError && (
        <span
          className={clsx(
            'absolute top-[30px] right-0 z-[2000] whitespace-nowrap',
            'rounded-md bg-bg0 px-10px py-5px drop-shadow-lg dark:bg-bg0d',
            'border border-solid border-error0 dark:border-error0d',
            'text-12 font-main text-error0 dark:text-error0d'
          )}>
          {intl.formatMessage({ id: 'wallet.select.error' })}
        </span>
      )}
    </div>
  )
}
