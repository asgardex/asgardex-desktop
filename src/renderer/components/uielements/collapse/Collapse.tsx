import { Disclosure, DisclosureButton, DisclosurePanel } from '@headlessui/react'
import { ChevronDownIcon } from '@heroicons/react/24/outline'
import clsx from 'clsx'

type Props = {
  className?: string
  header: React.ReactNode
  children: React.ReactNode
  /** Rendered under the header and outside the toggle button, so it can hold inputs. */
  extra?: React.ReactNode
  /** Header controls rendered outside the toggle button. */
  controls?: React.ReactNode
  /** Right side of the header. Stays inside a toggle button. */
  trailing?: React.ReactNode
  isOpen?: boolean
  onToggle?: () => void
}

const cardClass = (className?: string) =>
  clsx('flex flex-col rounded-lg border border-solid border-gray0 dark:border-gray0d', className)

const Chevron = ({ open }: { open: boolean }) => (
  <ChevronDownIcon className={clsx('size-5 shrink-0 text-turquoise', { 'rotate-180': open })} />
)

export const Collapse = ({
  className,
  header,
  children,
  extra,
  controls,
  trailing,
  isOpen,
  onToggle
}: Props): JSX.Element => {
  // Callers that pass onToggle keep the open state themselves. Follow that value
  // instead of remounting, so inputs rendered in `extra` survive a toggle.
  if (isOpen !== undefined && onToggle) {
    const headerRow =
      controls || trailing ? (
        <div className="flex w-full items-center gap-2 rounded-lg px-4 py-2">
          <button
            type="button"
            className="flex min-w-0 cursor-pointer items-center text-left"
            aria-expanded={isOpen}
            onClick={onToggle}>
            {header}
          </button>
          {controls}
          <button
            type="button"
            className="ml-auto flex min-w-0 flex-1 cursor-pointer items-center justify-end text-left"
            aria-expanded={isOpen}
            onClick={onToggle}>
            {trailing}
            <Chevron open={isOpen} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="flex w-full cursor-pointer flex-row items-center justify-between rounded-lg px-4 py-2 text-left"
          aria-expanded={isOpen}
          onClick={onToggle}>
          {header}
          <Chevron open={isOpen} />
        </button>
      )

    return (
      <div className={cardClass(className)}>
        {headerRow}
        {extra}
        {isOpen ? <div className="rounded-b-lg">{children}</div> : null}
      </div>
    )
  }

  return (
    <Disclosure as="div" {...(isOpen !== undefined ? { defaultOpen: isOpen } : {})} className={cardClass(className)}>
      {({ open }) => (
        <>
          {controls || trailing ? (
            <div className="flex w-full items-center gap-2 rounded-lg px-4 py-2">
              <DisclosureButton className="flex min-w-0 cursor-pointer items-center text-left" onClick={onToggle}>
                {header}
              </DisclosureButton>
              {controls}
              <DisclosureButton
                className="ml-auto flex min-w-0 flex-1 cursor-pointer items-center justify-end text-left"
                onClick={onToggle}>
                {trailing}
                <Chevron open={open} />
              </DisclosureButton>
            </div>
          ) : (
            <DisclosureButton
              className="flex cursor-pointer flex-row items-center justify-between rounded-lg px-4 py-2"
              onClick={onToggle}>
              {header}
              <Chevron open={open} />
            </DisclosureButton>
          )}
          {extra}
          <DisclosurePanel className="rounded-b-lg">{children}</DisclosurePanel>
        </>
      )}
    </Disclosure>
  )
}
