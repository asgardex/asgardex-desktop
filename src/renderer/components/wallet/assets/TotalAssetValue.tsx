import { useEffect, useMemo, useState } from 'react'

import { MagnifyingGlassMinusIcon, MagnifyingGlassPlusIcon } from '@heroicons/react/24/outline'
import clsx from 'clsx'
import {
  BaseAmount,
  CryptoAmount,
  assetAmount,
  assetToBase,
  baseToAsset,
  formatAssetAmountCurrency
} from '@xchainjs/xchain-util'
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
  title: string
  info?: string
  hidePrivateData: boolean
}

const isWalletType = (value: string): value is WalletType =>
  value === WalletType.Keystore || value === WalletType.Ledger || value === WalletType.Vultisig

export const TotalAssetValue = (props: Props): JSX.Element => {
  const { balancesByChain, title, info, hidePrivateData } = props
  const intl = useIntl()
  const [showDetails, setShowDetails] = useState<boolean>(false)
  // Clip while the panel is moving so the height animation can hide it, then
  // release so the chart tooltip is not cut off once it is open.
  const [clipChart, setClipChart] = useState(true)
  useEffect(() => {
    if (!showDetails) setClipChart(true)
  }, [showDetails])
  const chartData = useMemo(() => {
    const rows = Object.entries(balancesByChain).map(([key, balance]) => {
      const [chain, walletType = ''] = key.split(':')
      const amount = parseFloat(baseToAsset(balance).amount().toFixed(2))
      return {
        chain,
        walletType,
        value: hidePrivateData ? 0 : parseFloat(amount.toFixed(amount < 1 ? 2 : 0))
      }
    })
    const chainCount = rows.reduce<Record<string, number>>((counts, row) => {
      counts[row.chain] = (counts[row.chain] ?? 0) + 1
      return counts
    }, {})

    return rows.map(({ chain, walletType, value }) => {
      const typeLabel = chainCount[chain] > 1 && isWalletType(walletType) ? walletTypeToI18n(walletType, intl) : ''
      return { name: typeLabel ? `${chain} ${typeLabel}` : chain, value }
    })
  }, [balancesByChain, hidePrivateData, intl])

  const isChartVisible = useMemo(() => {
    const total = chartData.reduce((acc, { value }) => acc + value, 0)

    return total === 0 ? false : true
  }, [chartData])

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
      {isChartVisible && (
        <div
          className={clsx(
            'grid w-full transition-[grid-template-rows] duration-300 ease-in-out',
            showDetails ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
          onTransitionEnd={(event) => {
            if (event.propertyName === 'grid-template-rows' && showDetails) setClipChart(false)
          }}>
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
