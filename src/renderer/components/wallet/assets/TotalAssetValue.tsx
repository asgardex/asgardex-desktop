import { useEffect, useMemo, useState } from 'react'

import { MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from '@heroicons/react/24/outline'
import {
  BaseAmount,
  CryptoAmount,
  assetAmount,
  assetToBase,
  baseToAsset,
  formatAssetAmountCurrency
} from '@xchainjs/xchain-util'
import clsx from 'clsx'
import { useIntl } from 'react-intl'

import { WalletType } from '../../../../shared/wallet/types'
import { AssetUSDC } from '../../../const'
import { hiddenString } from '../../../helpers/stringHelper'
import { walletTypeToI18n } from '../../../services/wallet/util'
import { BaseButton } from '../../uielements/button'
import { PieChart } from '../../uielements/charts'
import { InfoIcon } from '../../uielements/info'
import { Label } from '../../uielements/label'

type Props = {
  balancesByChain: Record<string, BaseAmount>
  /** Fetch errors to list under the total, keyed by source (e.g. `thorchain-keystore`). */
  errorsByChain?: Record<string, string>
  /** Shown under the total when there is nothing to list, such as an empty trade account. */
  emptyLabel?: string
  title: string
  info?: string
  hidePrivateData: boolean
}

const isWalletType = (value: string): value is WalletType =>
  value === WalletType.Keystore || value === WalletType.Ledger || value === WalletType.Vultisig

export const TotalAssetValue = (props: Props): JSX.Element => {
  const { balancesByChain, errorsByChain = {}, emptyLabel, title, info, hidePrivateData } = props
  const intl = useIntl()
  const [showDetails, setShowDetails] = useState<boolean>(false)
  // Clip while the panel is moving so the height animation can hide it, then
  // release so the chart tooltip is not cut off once it is open.
  const [clipChart, setClipChart] = useState(true)
  const chartData = useMemo(() => {
    // Keys are `chain`, `chain:walletType` (wallet), `chain:walletType:protocol` (trade)
    // or `chain:ticker` (pool shares). Keep every part except the wallet type in the
    // name, and add the wallet type only where two rows would otherwise read the same.
    const rows = Object.entries(balancesByChain).map(([key, balance]) => {
      const parts = key.split(':')
      const walletType = parts.slice(1).find(isWalletType)
      const base = parts.filter((part) => part !== walletType).join(' ')
      const amount = parseFloat(baseToAsset(balance).amount().toFixed(2))
      return {
        base,
        walletType,
        value: hidePrivateData ? 0 : parseFloat(amount.toFixed(amount < 1 ? 2 : 0))
      }
    })
    const baseCount = rows.reduce<Record<string, number>>((counts, row) => {
      counts[row.base] = (counts[row.base] ?? 0) + 1
      return counts
    }, {})

    return rows.map(({ base, walletType, value }) => {
      const typeLabel = baseCount[base] > 1 && walletType ? walletTypeToI18n(walletType, intl) : ''
      return { name: typeLabel ? `${base} ${typeLabel}` : base, value }
    })
  }, [balancesByChain, hidePrivateData, intl])

  const isChartVisible = useMemo(() => {
    const total = chartData.reduce((acc, { value }) => acc + value, 0)

    return total === 0 ? false : true
  }, [chartData])

  // Release on a timer matching the 300ms transition rather than on transitionend:
  // when the chart first renders already open, no transition (and no event) runs.
  useEffect(() => {
    if (!showDetails || !isChartVisible) {
      setClipChart(true)
      return
    }
    const timer = setTimeout(() => setClipChart(false), 300)
    return () => clearTimeout(timer)
  }, [showDetails, isChartVisible])

  const totalBalanceDisplay = useMemo(() => {
    const total = chartData.reduce((acc, { value }) => acc + value, 0)
    const totalCyrpto = new CryptoAmount(assetToBase(assetAmount(total, 6)), AssetUSDC)
    const formattedTotal = hidePrivateData
      ? hiddenString
      : formatAssetAmountCurrency({
          asset: totalCyrpto.asset,
          amount: totalCyrpto.assetAmount,
          trimZeros: true,
          decimal: 0
        })
    return <div className="text-[28px] text-text2 hover:text-turquoise dark:text-text2d">{formattedTotal}</div>
  }, [chartData, hidePrivateData])
  const filteredChartData = chartData.filter((entry) => entry.value !== 0.0)

  return (
    <div className="flex flex-col items-center justify-center bg-bg1 px-4 pt-4 pb-8 dark:bg-bg1d">
      <div className="flex items-center">
        <Label className="!w-auto" align="center" color="input" textTransform="uppercase">
          {title}
        </Label>
        {info && <InfoIcon tooltip={info} color="primary" />}
      </div>

      <BaseButton
        className="flex justify-between !p-0 font-main-semi-bold text-[16px] text-text2 hover:text-turquoise dark:text-text2d dark:hover:text-turquoise"
        onClick={() => setShowDetails((current) => !current)}>
        <div className="m-4">{totalBalanceDisplay}</div>
        {isChartVisible && (
          <span className="relative inline-flex h-5 w-5">
            <MagnifyingGlassPlusIcon
              className={clsx(
                'ease absolute inset-0 h-5 w-5',
                showDetails ? 'scale-75 opacity-0' : 'scale-100 opacity-100'
              )}
            />
            <MagnifyingGlassMinusIcon
              className={clsx(
                'ease absolute inset-0 h-5 w-5',
                showDetails ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
              )}
            />
          </span>
        )}
      </BaseButton>
      {emptyLabel && !hidePrivateData && <div className="text-text2 dark:text-text2d">{emptyLabel}</div>}
      {Object.entries(errorsByChain).map(([source, error]) => (
        <div className="text-text2 hover:text-turquoise dark:text-text2d" key={source}>
          {`${source}: ${error.split('(')[0]}`}
        </div>
      ))}
      {isChartVisible && (
        <div
          className={clsx(
            'grid w-full transition-[grid-template-rows] duration-300 ease-in-out',
            showDetails ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}>
          <div
            className={clsx(
              'min-h-0 transition-opacity duration-300 ease-in-out',
              showDetails ? 'opacity-100' : 'pointer-events-none opacity-0',
              clipChart ? 'overflow-hidden' : 'overflow-visible'
            )}>
            <PieChart chartData={filteredChartData} showLegendValue legendBeside />
          </div>
        </div>
      )}
    </div>
  )
}
