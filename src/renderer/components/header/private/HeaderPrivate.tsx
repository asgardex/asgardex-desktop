import { EyeIcon, EyeSlashIcon } from '@heroicons/react/24/outline'
import clsx from 'clsx'
import { useIntl } from 'react-intl'

import { useApp } from '../../../store/app/hooks'
import { Label } from '../../uielements/label'
import { Tooltip } from '../../uielements/tooltip'

export type Props = {
  isDesktopView: boolean
}

export const HeaderPrivate = ({ isDesktopView }: Props): JSX.Element => {
  const intl = useIntl()
  const { isPrivate, changePrivateData } = useApp()

  const toggle = () => changePrivateData(!isPrivate)
  const title = intl.formatMessage({ id: 'common.privateData' })
  const icon = isPrivate ? <EyeSlashIcon className="h-[24px] w-[24px]" /> : <EyeIcon className="h-[24px] w-[24px]" />

  if (!isDesktopView) {
    return (
      <div className="flex w-full items-center justify-between px-6 lg:px-4" onClick={toggle}>
        <Label size="large" textTransform="uppercase" weight="bold">
          {title}
        </Label>
        <span className={clsx(isPrivate ? 'text-turquoise' : 'text-text2 dark:text-text2d')}>{icon}</span>
      </div>
    )
  }

  return (
    <Tooltip title={title}>
      <button
        type="button"
        aria-pressed={isPrivate}
        onClick={toggle}
        className={clsx(
          'cursor-pointer border-0 bg-transparent p-0',
          isPrivate ? 'text-turquoise' : 'text-text2 dark:text-text2d'
        )}>
        {icon}
      </button>
    </Tooltip>
  )
}
