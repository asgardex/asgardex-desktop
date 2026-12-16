import React, { useCallback, useEffect, useState } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import { Network } from '@xchainjs/xchain-client'
import { Address, AnyAsset, formatAssetAmountCurrency, baseToAsset } from '@xchainjs/xchain-util'
import { function as FP, option as O } from 'fp-ts'
import { useIntl } from 'react-intl'

import { chainToString } from '../../../../shared/utils/chain'
import { MemolessSwapOutcome, MemolessVerifyError } from '../../../helpers/memolessHelper'
import { MemolessDepositDetails, MemolessDepositError, MemolessDepositStatus } from '../../../hooks/useMemoless'
import { AddressValidationAsync } from '../../../services/clients'
import { BaseButton, FlatButton } from '../../uielements/button'
import { CopyLabel } from '../../uielements/label/CopyLabel'
import { QRCode } from '../../uielements/qrCode'
import { Spin } from '../../uielements/spin'
import { EditableAddress } from '../EditableAddress'
import { ErrorLabel } from './ErrorLabel'

type Props = {
  network: Network
  sourceAsset: AnyAsset
  targetAsset: AnyAsset
  recipient: O.Option<Address>
  onChangeRecipient: (recipient: O.Option<Address>) => void
  addressValidator: AddressValidationAsync
  hidePrivateData: boolean
  /** Decimals the user's part of the amount keeps (the rest carries the reference) */
  amountPrecision: number | undefined
  disableRequest: boolean
  onRequest: () => void
  depositRD: RD.RemoteData<MemolessDepositError, MemolessDepositDetails>
  depositStatus: MemolessDepositStatus
  /** Memoless can't be used right now (halt, or the pair is no longer routable): a shown deposit must not be sent */
  halted: boolean
  onReset: () => void
  openExplorerTxUrl: (txHash: string) => void
}

const verifyErrorMessageId = (reason: MemolessVerifyError): string => {
  switch (reason) {
    case 'expired':
    case 'used':
      return 'swap.memoless.error.expired'
    case 'amount_below_minimum':
    case 'amount_below_requested':
      return 'swap.memoless.error.amount'
    default:
      return 'swap.memoless.error.verify'
  }
}

const useCountdown = (expiresAt: Date | undefined): string | undefined => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!expiresAt) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [expiresAt])
  if (!expiresAt) return undefined
  const seconds = Math.max(0, Math.floor((expiresAt.getTime() - now) / 1000))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/**
 * "Send from any wallet": recipient entry, deposit address request and the deposit panel
 * (exact amount, vault address, QR, countdown, inbound detection).
 */
export const MemolessDepositSection: React.FC<Props> = ({
  network,
  sourceAsset,
  targetAsset,
  recipient,
  onChangeRecipient,
  addressValidator,
  hidePrivateData,
  amountPrecision,
  disableRequest,
  onRequest,
  depositRD,
  depositStatus,
  halted,
  onReset,
  openExplorerTxUrl
}) => {
  const intl = useIntl()
  const deposit = RD.isSuccess(depositRD) ? depositRD.value : undefined
  const countdown = useCountdown(deposit?.expiresAt)
  const ticker = sourceAsset.ticker
  const sourceChainLabel = chainToString(sourceAsset.chain)
  // An unconfirmed edit is not the recipient a request would use. The editor remounts for each recipient
  // (see its `key`) and reports only entering edit mode, so a new recipient (confirmed or prefilled) resets this.
  const recipientValue = FP.pipe(
    recipient,
    O.getOrElse(() => '')
  )
  const [editingRecipient, setEditingRecipient] = useState(!recipientValue)
  useEffect(() => setEditingRecipient(!recipientValue), [recipientValue])
  const depositPending = RD.isPending(depositRD)
  const onChangeEditableMode = useCallback(
    (active: boolean) => {
      setEditingRecipient(active)
      // The pending request is for the recipient being changed
      if (active && depositPending) onReset()
    },
    [depositPending, onReset]
  )

  const errorMessage = (error: MemolessDepositError): string => {
    switch (error.kind) {
      case 'amount_too_small':
        return intl.formatMessage({ id: 'swap.memoless.error.amount' })
      case 'verify':
        return intl.formatMessage({ id: verifyErrorMessageId(error.reason) })
      case 'register':
        return intl.formatMessage({ id: 'swap.memoless.error.register' }, { error: error.message })
      case 'quote':
      case 'thornode':
        return error.message
    }
  }

  const recipientEntry = (
    <div className="space-y-2">
      <div className="text-[14px] text-text2 dark:text-text2d">
        {intl.formatMessage({ id: 'swap.memoless.recipient' }, { asset: targetAsset.ticker })}
      </div>
      <EditableAddress
        key={FP.pipe(
          recipient,
          O.getOrElse(() => 'memoless-recipient')
        )}
        asset={targetAsset}
        network={network}
        address={FP.pipe(
          recipient,
          O.getOrElse(() => '')
        )}
        startInEditMode={O.isNone(recipient)}
        onChangeAddress={(address) => onChangeRecipient(address.trim() ? O.some(address.trim()) : O.none)}
        onChangeEditableAddress={FP.constVoid}
        onChangeEditableMode={onChangeEditableMode}
        addressValidator={addressValidator}
        hidePrivateData={hidePrivateData}
      />
    </div>
  )

  if (deposit) {
    const amountLabel = `${deposit.amount} ${ticker}`
    const viewTx = (txHash: string) => (
      <BaseButton className="mx-auto !p-0 text-turquoise underline" onClick={() => openExplorerTxUrl(txHash)}>
        {intl.formatMessage({ id: 'common.viewTransaction' })}
      </BaseButton>
    )
    const receivedMessageId = (outcome: MemolessSwapOutcome): string => {
      switch (outcome) {
        case 'pending':
          return 'swap.memoless.received'
        case 'swapped':
          return 'swap.memoless.completed'
        case 'refunded':
          return 'swap.memoless.refunded'
      }
    }
    // Send instructions only while the deposit can be sent; otherwise say why not
    const showInstructions = depositStatus.status === 'waiting' && !halted
    const notice = (): React.ReactNode => {
      switch (depositStatus.status) {
        case 'received':
          return (
            <div className="space-y-2 text-center">
              <div
                className={`font-main ${depositStatus.outcome === 'refunded' ? 'text-[14px] text-warning0 dark:text-warning0d' : 'text-[16px] text-turquoise uppercase'}`}>
                {intl.formatMessage({ id: receivedMessageId(depositStatus.outcome) })}
              </div>
              {viewTx(depositStatus.txHash)}
            </div>
          )
        case 'mismatch':
          return (
            <div className="space-y-2 text-center">
              <ErrorLabel className="!text-[14px] !normal-case">
                {intl.formatMessage({ id: 'swap.memoless.mismatch' }, { amount: amountLabel })}
              </ErrorLabel>
              {viewTx(depositStatus.txHashes[0])}
            </div>
          )
        case 'expired':
          return (
            <ErrorLabel className="!text-[14px] !normal-case">
              {intl.formatMessage({ id: 'swap.memoless.expired' })}
            </ErrorLabel>
          )
        case 'closed':
          return (
            <ErrorLabel className="!text-[14px] !normal-case">
              {intl.formatMessage({ id: 'swap.memoless.closed' })}
            </ErrorLabel>
          )
        case 'waiting':
          return halted ? (
            <ErrorLabel className="!text-[14px] !normal-case">
              {intl.formatMessage({ id: 'swap.memoless.halted' })}
            </ErrorLabel>
          ) : null
      }
    }
    // A deposit may be on its way until it is received: say that leaving stops tracking it
    const canCancel = depositStatus.status === 'waiting' || depositStatus.status === 'closed'
    return (
      <div className="mt-4 space-y-4 rounded-lg border border-turquoise p-4">
        {showInstructions ? (
          <>
            <div className="space-y-1">
              <div className="text-[12px] text-text2 uppercase dark:text-text2d">
                {intl.formatMessage({ id: 'swap.memoless.sendExactly' }, { chain: sourceChainLabel })}
              </div>
              <div className="flex items-center gap-2 font-main text-[20px] font-bold text-text0 dark:text-text0d">
                {amountLabel}
                <CopyLabel textToCopy={deposit.amount} />
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[12px] text-text2 uppercase dark:text-text2d">
                {intl.formatMessage({ id: 'swap.memoless.toAddress' })}
              </div>
              <div className="flex items-center gap-2 font-main text-[14px] break-all text-text0 dark:text-text0d">
                {deposit.inboundAddress}
                <CopyLabel textToCopy={deposit.inboundAddress} />
              </div>
            </div>
            <div className="flex justify-center">
              <QRCode
                text={deposit.inboundAddress}
                qrError={intl.formatMessage({ id: 'wallet.receive.address.errorQR' })}
              />
            </div>
            <div className="flex justify-between text-[12px] text-text2 dark:text-text2d">
              <span>
                {intl.formatMessage({ id: 'swap.memoless.expectedOutput' })}{' '}
                {formatAssetAmountCurrency({
                  amount: baseToAsset(deposit.expectedOutput.baseAmount),
                  asset: targetAsset,
                  trimZeros: true
                })}
              </span>
              <span>{intl.formatMessage({ id: 'swap.memoless.expiresIn' }, { time: countdown ?? '' })}</span>
            </div>
            <ul className="space-y-1 rounded-lg border border-warning0 bg-warning0/10 p-3 text-[12px] text-text0 dark:border-warning0d dark:text-text0d">
              {[
                intl.formatMessage({ id: 'swap.memoless.warning.exact' }, { amount: amountLabel }),
                intl.formatMessage({ id: 'swap.memoless.warning.oneTx' }),
                intl.formatMessage({ id: 'swap.memoless.warning.expiry' }),
                intl.formatMessage({ id: 'swap.memoless.warning.chain' }, { chain: sourceChainLabel, asset: ticker }),
                intl.formatMessage({ id: 'swap.memoless.warning.noMemo' })
              ].map((warning) => (
                <li key={warning} className="flex gap-2">
                  <ExclamationTriangleIcon className="h-4 w-4 shrink-0 text-warning0 dark:text-warning0d" />
                  {warning}
                </li>
              ))}
            </ul>
            <div className="text-center text-[12px] text-text2 dark:text-text2d">
              {intl.formatMessage({ id: 'swap.memoless.waiting' })}
            </div>
          </>
        ) : (
          notice()
        )}
        <div className="flex flex-col items-center gap-2">
          <FlatButton size="normal" color="primary" onClick={onReset}>
            {intl.formatMessage({ id: canCancel ? 'common.cancel' : 'swap.memoless.newDeposit' })}
          </FlatButton>
          {canCancel && (
            <div className="text-center text-[12px] text-text2 dark:text-text2d">
              {intl.formatMessage({ id: 'swap.memoless.cancelInfo' })}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="mt-4 space-y-3">
      {recipientEntry}
      <div className="text-[12px] text-text2 dark:text-text2d">
        {intl.formatMessage({ id: 'swap.memoless.info' }, { asset: ticker })}
        {amountPrecision !== undefined && (
          <> {intl.formatMessage({ id: 'swap.memoless.precision' }, { decimals: amountPrecision, asset: ticker })}</>
        )}
      </div>
      <div className="flex flex-col items-center">
        {RD.isPending(depositRD) ? (
          <Spin className="my-30px" tip={intl.formatMessage({ id: 'swap.memoless.registering' })} />
        ) : (
          <FlatButton
            className="my-30px min-w-[200px]"
            size="large"
            disabled={disableRequest || editingRecipient}
            onClick={onRequest}>
            {intl.formatMessage({ id: 'swap.memoless.getDepositAddress' })}
          </FlatButton>
        )}
        {RD.isFailure(depositRD) && <ErrorLabel>{errorMessage(depositRD.error)}</ErrorLabel>}
      </div>
    </div>
  )
}
