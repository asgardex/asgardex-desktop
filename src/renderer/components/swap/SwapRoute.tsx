import { KeyboardEvent, memo, useCallback, useMemo, useRef } from 'react'

import { InformationCircleIcon } from '@heroicons/react/20/solid'
import type { QuoteSwap } from '@xchainjs/xchain-aggregator'
import clsx from 'clsx'
import { option as O } from 'fp-ts'
import { useIntl } from 'react-intl'

import Amount from '../../assets/svg/amount.svg?react'
import BoostIcon from '../../assets/svg/boost.svg'
import StopWatch from '../../assets/svg/stopwatch.svg?react'
import { decentralizationByProtocol, protocolMapping } from '../../helpers/protocolHelper'
import type { StreamingMode } from '../../hooks/useStreamingParams'
import { useAggregator } from '../../store/aggregator/hooks'
import { SwitchButton } from '../uielements/button/SwitchButton'
import { Collapse } from '../uielements/collapse'
import { Tooltip } from '../uielements/tooltip'
import { ProviderIcon } from './ProviderIcon'
import { swapFillTiming, type SwapFillTiming } from './swapFillChoice'

// Extended QuoteSwap type to include boost information
type ExtendedQuoteSwap = QuoteSwap & {
  isBoostQuote?: boolean
}

type Props = {
  isBoostable: boolean
  targetAsset: string
  quote: O.Option<ExtendedQuoteSwap>
  quotes: O.Option<ExtendedQuoteSwap[]>
  onSelectQuote: (selectedQuote: ExtendedQuoteSwap) => void // Callback for quote selection
  quoteOnly?: boolean // Preview mode flag
  /** Streaming is 1, Rapid is 0. Shown as two lines on a THORChain quote. */
  activeMode?: StreamingMode
  onSelectMode?: (mode: 0 | 1) => void
}

// Rapid (interval 0) is THORChain only. On Maya, `/0/0` does not mean Rapid.
const showsFillChoice = (protocol: string) => protocol === 'Thorchain'

const FillRows = ({
  timing,
  amountLabel,
  activeMode,
  onSelectMode
}: {
  timing: SwapFillTiming
  amountLabel: string
  activeMode: StreamingMode
  onSelectMode: (mode: 0 | 1) => void
}) => {
  const intl = useIntl()
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([])
  const streamingSub =
    timing.chunks === 1
      ? intl.formatMessage({ id: 'swap.fill.oneChunk' })
      : intl.formatMessage({ id: 'swap.fill.streamingChunks' }, { count: timing.chunks })
  const rapidSub = timing.sameFill
    ? intl.formatMessage({ id: 'swap.fill.rapidSame' })
    : intl.formatMessage({ id: 'swap.fill.rapidSplit' })
  const rows = [
    {
      mode: 1 as const,
      name: intl.formatMessage({ id: 'swap.mode.streaming' }),
      sub: streamingSub,
      seconds: timing.streamingSeconds
    },
    {
      mode: 0 as const,
      name: intl.formatMessage({ id: 'swap.mode.rapid' }),
      sub: rapidSub,
      seconds: timing.rapidSeconds
    }
  ]

  const select = (index: number) => {
    onSelectMode(rows[index].mode)
    buttonRefs.current[index]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = rows.length - 1
    let next: number | undefined
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowRight':
        next = index === last ? 0 : index + 1
        break
      case 'ArrowUp':
      case 'ArrowLeft':
        next = index === 0 ? last : index - 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = last
        break
      default:
        return
    }
    event.preventDefault()
    select(next)
  }

  return (
    <div>
      <div role="radiogroup" aria-label={intl.formatMessage({ id: 'swap.mode.title' })} className="flex flex-col gap-1">
        {rows.map((row, index) => {
          const selected = activeMode === 0 ? row.mode === 0 : row.mode === 1
          return (
            <button
              key={row.mode}
              ref={(el) => {
                buttonRefs.current[index] = el
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onSelectMode(row.mode)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={clsx(
                'grid cursor-pointer grid-cols-[14px_1fr_auto] items-center gap-2 rounded-lg border border-solid px-2 py-1.5 text-left',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise',
                selected
                  ? 'border-turquoise/40 bg-turquoise/10'
                  : 'border-gray1 hover:bg-bg0 dark:border-gray0d dark:hover:bg-bg0d'
              )}>
              <span
                className={clsx(
                  'h-3.5 w-3.5 rounded-full border border-solid bg-bg0 dark:bg-bg0d',
                  selected ? 'border-4 border-turquoise' : 'border-gray1 dark:border-gray0d'
                )}
              />
              <span>
                <b className="block text-[13px] font-medium text-text0 dark:text-gray2d">{row.name}</b>
                <span className="block text-[11px] text-text2 dark:text-text2d">{row.sub}</span>
              </span>
              <span className="text-right">
                <b className="block text-[12px] text-text0 dark:text-gray2d">{amountLabel}</b>
                <span className="block text-[11px] text-text2 tabular-nums dark:text-text2d">
                  {formatTime(row.seconds)}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      <p className="m-0 mt-2 text-[11px] leading-snug text-text2 dark:text-text2d">
        {timing.sameFill
          ? intl.formatMessage({ id: 'swap.fill.instantSame' })
          : intl.formatMessage({ id: 'swap.mode.instant.info' })}
      </p>
    </div>
  )
}

const getPreviewModeErrors = (errors: string[], quoteOnly: boolean) => {
  if (!quoteOnly) return errors

  const isPreviewFilteredError = (error: string) => {
    const errorLower = error.toLowerCase()
    return (
      errorLower.includes('insufficient') ||
      errorLower.includes('not enough') ||
      errorLower.includes('exceed') ||
      errorLower.includes('balance') ||
      errorLower.includes('funds') ||
      errorLower.includes('fee') ||
      errorLower.includes('outbound') ||
      errorLower.includes('inbound') ||
      errorLower.includes('gas') ||
      errorLower.includes('router has not been approved') ||
      errorLower.includes('memo') ||
      errorLower.includes('parsing') ||
      errorLower.includes('undefined') ||
      errorLower.includes('recipient') ||
      errorLower.includes('address')
    )
  }

  return errors.filter((error) => !isPreviewFilteredError(error))
}

const formatTime = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  return `${hours > 0 ? `${hours}h ` : ''}${minutes > 0 ? `${minutes}m ` : ''}${secs}s`
}

type RouteProps = {
  className?: string
  isBoostable: boolean
  quote: ExtendedQuoteSwap
  targetAsset: string
  isBestRate: boolean
  isFastest: boolean
  isBoostEnabled?: boolean
  onToggleBoost?: (enabled: boolean) => void
  quoteOnly?: boolean
  /** `summary` is the protocol row. `details` is the amount, fills, and score. */
  section?: 'all' | 'summary' | 'details'
  fillTiming?: SwapFillTiming | null
  activeMode?: StreamingMode
  onSelectMode?: (mode: 0 | 1) => void
}

const Route = memo(function Route({
  className,
  isBoostable,
  quote,
  targetAsset,
  isBestRate,
  isFastest,
  isBoostEnabled,
  onToggleBoost,
  quoteOnly,
  section = 'all',
  fillTiming,
  activeMode = 1,
  onSelectMode
}: RouteProps) {
  const isChainflip = quote.protocol === 'Chainflip'
  const decentralization = decentralizationByProtocol[quote.protocol]
  const decentralizationBarClass =
    decentralization && decentralization.percent >= 80
      ? 'bg-[#1aa884]'
      : decentralization && decentralization.percent >= 50
        ? 'bg-[#e0a325]'
        : 'bg-[#e07a3d]'

  // Memoize filtered errors to avoid calling getPreviewModeErrors multiple times
  const filteredErrors = useMemo(() => {
    if (!quote.errors || quote.errors.length === 0) return []
    return getPreviewModeErrors(quote.errors, quoteOnly ?? false)
  }, [quote.errors, quoteOnly])

  const amountLabel = `${quote.expectedAmount.assetAmount.amount().toFixed(6)} ${targetAsset}`
  const showFills = Boolean(fillTiming && onSelectMode)

  const summary = (
    <div className="flex w-full items-center justify-between">
      <div className="flex items-center gap-2">
        <ProviderIcon protocol={quote.protocol} />
        <span className="font-main text-[14px] text-text0 dark:text-gray2d">
          {protocolMapping?.[quote.protocol as keyof typeof protocolMapping] ?? quote.protocol}
        </span>
        {isBestRate && <span className="rounded bg-warning0 px-1 text-11 dark:bg-warning0d">BEST RATE</span>}
        {isFastest && <span className="rounded bg-turquoise px-1 text-11 text-white">FASTEST</span>}
      </div>
      {isBoostable && isChainflip && onToggleBoost && isBoostEnabled !== undefined && (
        <div
          className="flex items-center space-x-2"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          role="group">
          <div className="flex items-center">
            <img src={BoostIcon} alt="Boost" className="h-5 w-5" />
            <span className="text-11 text-boost">Boost</span>
          </div>
          <SwitchButton active={isBoostEnabled} onChange={onToggleBoost} />
        </div>
      )}
    </div>
  )

  const details = (
    <div className="mt-2 flex w-full flex-col space-y-1">
      {showFills && fillTiming && onSelectMode ? (
        <FillRows timing={fillTiming} amountLabel={amountLabel} activeMode={activeMode} onSelectMode={onSelectMode} />
      ) : (
        <>
          <div className="flex flex-row items-center space-x-1">
            <Amount className="text-text0 dark:text-gray2d" />
            <span className="text-[12px] text-text0 dark:text-gray2d">
              Est. Amount: <b>{amountLabel}</b>
            </span>
          </div>
          {quote.totalSwapSeconds > 0 && (
            <div className="flex flex-row items-center space-x-1">
              <StopWatch className="text-text0 dark:text-gray2d" />
              <span className="text-[12px] text-text0 dark:text-gray2d">
                Est. Time: <b>{formatTime(quote.totalSwapSeconds)}</b>
              </span>
            </div>
          )}
        </>
      )}
      {decentralization && (
        <div className="pt-1">
          <div className="flex items-center justify-between text-[12px] text-text0 dark:text-gray2d">
            <span className="flex items-center gap-1">
              Decentralization
              <span onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                <Tooltip title={decentralization.detail} size="big" placement="bottom">
                  <InformationCircleIcon className="h-3.5 w-3.5 text-text2 dark:text-text2d" />
                </Tooltip>
              </span>
            </span>
            <b>{decentralization.percent}%</b>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-bg2 dark:bg-bg2d">
            <div
              className={clsx('h-full rounded-full', decentralizationBarClass)}
              style={{ width: `${decentralization.percent}%` }}
            />
          </div>
        </div>
      )}
      {filteredErrors.length > 0 && (
        <div className="mt-1 text-[11px] text-error0">
          {filteredErrors.map((error, index) => (
            <span key={index}>
              {error.includes('price limit')
                ? 'Price slippage too high. Please adjust your price tolerance settings.'
                : error}
              {index < filteredErrors.length - 1 && ' | '}
            </span>
          ))}
        </div>
      )}
    </div>
  )

  if (section === 'summary') return summary
  if (section === 'details') return details

  return (
    <div className={clsx('flex grow flex-col', className)}>
      {summary}
      {details}
    </div>
  )
})

export const SwapRoute = memo(function SwapRoute({
  isBoostable,
  targetAsset,
  quote,
  quotes,
  onSelectQuote,
  quoteOnly,
  activeMode = 1,
  onSelectMode
}: Props) {
  const { isBoostEnabled, setBoostEnabled } = useAggregator()

  const availableQuotes = useMemo(() => {
    if (O.isNone(quotes)) return []
    return quotes.value
  }, [quotes])

  const activeQuote = useMemo(() => {
    if (O.isNone(quote)) return null
    return quote.value
  }, [quote])

  // Memoize the click handler to avoid creating new functions on each render
  const handleQuoteSelect = useCallback(
    (availableQuote: ExtendedQuoteSwap) => {
      onSelectQuote(availableQuote)
    },
    [onSelectQuote]
  )

  // Other protocols, plus the Chainflip boost alternative. One quote has nothing to open.
  const alternativeQuotes = useMemo(() => {
    if (!activeQuote) return []
    return availableQuotes.filter((route) => {
      if (route.protocol === 'Chainflip' && activeQuote.protocol === 'Chainflip') {
        return route.isBoostQuote !== activeQuote.isBoostQuote
      }
      return route.protocol !== activeQuote.protocol
    })
  }, [availableQuotes, activeQuote])

  const { bestQuote, fastestQuote } = useMemo(() => {
    if (O.isNone(quotes)) {
      return { bestQuote: null, fastestQuote: null, numOfAvailableRoutes: 0 }
    }

    const validQuotes = quotes.value
    if (validQuotes.length === 0) {
      return { bestQuote: null, fastestQuote: null, numOfAvailableRoutes: 0 }
    }

    // Single O(n) pass to find both best quote (highest amount) and fastest quote (lowest time)
    let bestQuote = validQuotes[0]
    let fastestQuote = validQuotes[0]
    let bestAmount = parseFloat(bestQuote.expectedAmount.assetAmount.amount().toString())
    let fastestTime = fastestQuote.totalSwapSeconds

    for (let i = 1; i < validQuotes.length; i++) {
      const quote = validQuotes[i]
      const amount = parseFloat(quote.expectedAmount.assetAmount.amount().toString())
      const time = quote.totalSwapSeconds

      if (amount > bestAmount) {
        bestAmount = amount
        bestQuote = quote
      }

      if (time < fastestTime) {
        fastestTime = time
        fastestQuote = quote
      }
    }

    return {
      bestQuote,
      fastestQuote,
      numOfAvailableRoutes: validQuotes.length
    }
  }, [quotes])

  if (!activeQuote) return <div />

  const fillTiming =
    onSelectMode && showsFillChoice(activeQuote.protocol) ? swapFillTiming(activeQuote.maxStreamingQuantity) : null

  const routeProps = {
    quote: activeQuote,
    isBoostable,
    targetAsset,
    isBestRate: bestQuote ? activeQuote.expectedAmount.eq(bestQuote.expectedAmount) : false,
    isFastest: fastestQuote ? activeQuote.totalSwapSeconds === fastestQuote.totalSwapSeconds : false,
    isBoostEnabled,
    onToggleBoost: setBoostEnabled,
    quoteOnly,
    fillTiming,
    activeMode,
    onSelectMode
  }

  if (alternativeQuotes.length === 0) {
    return (
      <div className="rounded-lg border border-solid border-gray0 px-4 py-2 dark:border-gray0d">
        <Route className="mt-2" {...routeProps} />
      </div>
    )
  }

  return (
    <div>
      <Collapse
        header={<Route section="summary" {...routeProps} />}
        extra={
          <div className="px-4 pb-2">
            <Route section="details" {...routeProps} />
          </div>
        }>
        {alternativeQuotes.map((availableQuote, index) => (
          <div
            key={`route-${availableQuote.protocol}-${availableQuote.isBoostQuote ? 'boost' : 'regular'}-${index}`}
            className={clsx(
              'mx-2 mb-2 cursor-pointer rounded-lg border border-solid p-2',
              'border-gray1 dark:border-gray0d'
            )}
            onClick={() => handleQuoteSelect(availableQuote)}>
            <Route
              quote={availableQuote}
              isBoostable={isBoostable}
              targetAsset={targetAsset}
              isBestRate={bestQuote ? availableQuote.expectedAmount.eq(bestQuote.expectedAmount) : false}
              isFastest={fastestQuote ? availableQuote.totalSwapSeconds === fastestQuote.totalSwapSeconds : false}
              isBoostEnabled={isBoostEnabled}
              onToggleBoost={setBoostEnabled}
              quoteOnly={quoteOnly}
            />
          </div>
        ))}
      </Collapse>
    </div>
  )
})
