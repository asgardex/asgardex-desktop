import clsx from 'clsx'

export const IconButton = ({
  className,
  children,
  disabled = false,
  onClick,
  title
}: {
  className?: string
  children: React.ReactNode
  disabled?: boolean
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void
  title?: string
}) => {
  return (
    <div
      title={title}
      className={clsx(
        'flex flex-col items-center p-1',
        'rounded-lg border border-solid border-gray1 dark:border-gray1d',
        'text-text2 dark:text-text2d',
        'hover:bg-bg2 dark:hover:bg-bg2d',
        disabled ? 'cursor-not-allowed' : 'cursor-pointer',
        className
      )}
      onClick={disabled ? undefined : onClick}>
      {children}
    </div>
  )
}
