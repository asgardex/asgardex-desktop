import { useCallback, useEffect, useState } from 'react'

import { Switch } from '@headlessui/react'
import clsx from 'clsx'
import { function as FP } from 'fp-ts'

type Props = {
  disabled?: boolean
  active?: boolean
  onChange?: (active: boolean) => void
  className?: string
  label?: string
}

export const SwitchButton = (props: Props): JSX.Element => {
  const { disabled, active: initialActive = true, onChange = FP.constVoid, className = '', label } = props
  const [active, setActive] = useState(initialActive)

  const onChangeHandler = useCallback(
    (active: boolean) => {
      setActive(active)
      onChange(active)
    },
    [onChange]
  )

  useEffect(() => {
    setActive(initialActive)
  }, [initialActive])

  return (
    <Switch
      as="div"
      disabled={disabled}
      checked={active}
      aria-label={label}
      title={label}
      onChange={onChangeHandler}
      className={clsx(
        'relative inline-flex h-6 w-11 cursor-pointer items-center rounded-full',
        active ? 'bg-turquoise' : 'bg-gray1 dark:bg-gray1d',
        className
      )}>
      <span
        className={clsx(
          'inline-block h-4 w-4 transform rounded-full bg-white',
          active ? 'translate-x-6' : 'translate-x-1'
        )}
      />
    </Switch>
  )
}
