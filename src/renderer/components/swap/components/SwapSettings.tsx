import { KeyboardEvent, useCallback, useMemo, useRef } from 'react'

import clsx from 'clsx'

import { useIntl } from 'react-intl'

import type { StreamingMode } from '../../../hooks/useStreamingParams'
import { Collapse } from '../../uielements/collapse'
import { RadioGroup } from '../../uielements/radioGroup/RadioGroup'
import { Slider } from '../../uielements/slider'

type Props = {
  activeMode: StreamingMode
  streamingInterval: number
  streamingQuantity: number
  onModeChange: (mode: StreamingMode) => void
  onIntervalChange: (interval: number) => void
  onQuantityChange: (value: number) => void
  maxStreamingQuantity?: number
  supportRapid?: boolean
  /** One line under the controls, e.g. how much streaming improves this quote. */
  note?: React.ReactNode
  className?: string
  headerClassName?: string
}

const MODE_LABEL_KEYS: Record<StreamingMode, string> = {
  0: 'swap.mode.rapid',
  1: 'swap.mode.streaming',
  2: 'swap.mode.instant'
}

const MODE_INFO_KEYS: Record<StreamingMode, string> = {
  0: 'swap.mode.rapid.info',
  1: 'swap.mode.streaming.info',
  2: 'swap.mode.instant.info'
}

const INTERVAL_OPTIONS = [
  { value: 1, label: '1 blk (~6s)' },
  { value: 2, label: '2 blks (~12s)' },
  { value: 3, label: '3 blks (~18s)' }
]

export const SwapSettings = ({
  activeMode,
  streamingInterval,
  streamingQuantity,
  onModeChange,
  onIntervalChange,
  onQuantityChange,
  maxStreamingQuantity,
  supportRapid = true,
  note,
  className,
  headerClassName
}: Props) => {
  const intl = useIntl()

  const availableModes: StreamingMode[] = useMemo(() => (supportRapid ? [0, 1, 2] : [1, 2]), [supportRapid])

  const activeIndex = useMemo(() => {
    const idx = availableModes.indexOf(activeMode)
    return idx >= 0 ? idx : 0
  }, [availableModes, activeMode])

  const shownMode = availableModes[activeIndex]
  const title = intl.formatMessage({ id: 'swap.mode.title' })
  const modeButtonRefs = useRef<(HTMLButtonElement | null)[]>([])

  // ARIA radio: one tab stop, arrows move the selection.
  const selectMode = (index: number) => {
    onModeChange(availableModes[index])
    modeButtonRefs.current[index]?.focus()
  }

  const onModeKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = availableModes.length - 1
    let next: number | undefined
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = index === last ? 0 : index + 1
        break
      case 'ArrowLeft':
      case 'ArrowUp':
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
    selectMode(next)
  }

  const intervalOptions = useMemo(
    () =>
      INTERVAL_OPTIONS.map((opt) => ({
        label: <span className="text-[11px]">{opt.label}</span>,
        value: opt.value
      })),
    []
  )

  const activeIntervalIndex = useMemo(
    () =>
      Math.max(
        0,
        INTERVAL_OPTIONS.findIndex((opt) => opt.value === streamingInterval)
      ),
    [streamingInterval]
  )

  const handleIntervalChange = useCallback(
    (index: number) => {
      onIntervalChange(INTERVAL_OPTIONS[index].value)
    },
    [onIntervalChange]
  )

  const quantityLabel = useMemo(() => {
    return streamingQuantity === 0
      ? [intl.formatMessage({ id: 'swap.settings.subSwaps.auto' })]
      : [intl.formatMessage({ id: 'swap.streaming.quantity' }), `${streamingQuantity}`]
  }, [streamingQuantity, intl])

  // Collapsed by default; the header still names the active mode.
  return (
    <Collapse
      className={className}
      header={
        <span className={clsx('m-0 font-main text-[14px] text-text2 dark:text-text2d', headerClassName)}>{title}</span>
      }
      trailing={
        <span className="mr-2 font-main text-[14px] text-text0 dark:text-text0d">
          {intl.formatMessage({ id: MODE_LABEL_KEYS[shownMode] })}
        </span>
      }>
      <div className="px-4 pb-4">
        <div
          role="radiogroup"
          aria-label={title}
          className="flex gap-x-[2px] rounded-lg border border-solid border-gray1 bg-bg0 p-[1px] dark:border-gray0d dark:bg-bg0d">
          {availableModes.map((mode, index) => {
            const selected = mode === shownMode
            return (
              <button
                key={mode}
                ref={(el) => {
                  modeButtonRefs.current[index] = el
                }}
                type="button"
                role="radio"
                aria-checked={selected}
                tabIndex={selected ? 0 : -1}
                onClick={() => onModeChange(mode)}
                onKeyDown={(event) => onModeKeyDown(event, index)}
                className={clsx(
                  'flex flex-1 cursor-pointer items-center justify-center rounded-lg p-2 font-main text-[12px]',
                  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turquoise',
                  selected
                    ? 'bg-turquoise text-white'
                    : 'bg-bg0 text-text2 hover:bg-turquoise/20 hover:text-turquoise dark:bg-bg0d dark:text-text2d'
                )}>
                {intl.formatMessage({ id: MODE_LABEL_KEYS[mode] })}
              </button>
            )
          })}
        </div>
        <p className="m-0 mt-2 font-main text-[12px] leading-snug text-text2 dark:text-text2d">
          {intl.formatMessage({ id: MODE_INFO_KEYS[shownMode] })}
        </p>
        {shownMode === 1 && (
          <div className="mt-4 flex flex-col space-y-4">
            <div className="flex flex-col space-y-1">
              <span className="text-[12px] text-text2 dark:text-text2d">
                {intl.formatMessage({ id: 'swap.streaming.interval' })}
              </span>
              <RadioGroup options={intervalOptions} activeIndex={activeIntervalIndex} onChange={handleIntervalChange} />
            </div>
            <Slider
              value={streamingQuantity}
              onChange={onQuantityChange}
              max={maxStreamingQuantity}
              labels={quantityLabel}
            />
          </div>
        )}
        {note && <p className="m-0 mt-3 font-main text-[12px] leading-snug text-text2 dark:text-text2d">{note}</p>}
      </div>
    </Collapse>
  )
}
