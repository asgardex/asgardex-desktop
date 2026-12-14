import React, { useEffect, useState } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'
import { Network } from '@xchainjs/xchain-client'
import { Address, AnyAsset, formatAssetAmountCurrency, baseToAsset } from '@xchainjs/xchain-util'
import { function as FP, option as O } from 'fp-ts'
import { useIntl } from 'react-intl'

import { chainToString } from '../../../../shared/utils/chain'
import { MemolessVerifyError } from '../../../helpers/memolessHelper'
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
  /** The received deposit's swap has completed (from the THORChain transaction tracker) */
  swapCompleted: boolean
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
  swapCompleted,
  onReset,
  openExplorerTxUrl
}) => {
  const intl = useIntl()
  const deposit = RD.isSuccess(depositRD) ? depositRD.value : undefined
  const countdown = useCountdown(deposit?.expiresAt)
  const ticker = sourceAsset.ticker
  const sourceChainLabel = chainToString(sourceAsset.chain)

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
        onChangeEditableMode={FP.constVoid}
        addressValidator={addressValidator}
        hidePrivateData={hidePrivateData}
      />
    </div>
  )

  if (deposit) {
    const amountLabel = `${deposit.amount} ${ticker}`
    return (
      <div className="mt-4 space-y-4 rounded-lg border border-turquoise p-4">
        {depositStatus.status === 'received' ? (
          <div className="space-y-2 text-center">
            <div className="font-main text-[16px] text-turquoise uppercase">
              {intl.formatMessage({ id: swapCompleted ? 'swap.memoless.completed' : 'swap.memoless.received' })}
            </div>
            <BaseButton
              className="mx-auto !p-0 text-turquoise underline"
              onClick={() => openExplorerTxUrl(depositStatus.txHash)}>
              {intl.formatMessage({ id: 'common.viewTransaction' })}
            </BaseButton>
          </div>
        ) : depositStatus.status === 'expired' ? (
          <ErrorLabel>{intl.formatMessage({ id: 'swap.memoless.expired' })}</ErrorLabel>
        ) : (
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
        )}
        {depositStatus.status === 'waiting' ? (
          // Back to the form to change the amount, assets or recipient
          <div className="flex flex-col items-center gap-2">
            <FlatButton size="normal" color="primary" onClick={onReset}>
              {intl.formatMessage({ id: 'common.cancel' })}
            </FlatButton>
            <div className="text-center text-[12px] text-text2 dark:text-text2d">
              {intl.formatMessage({ id: 'swap.memoless.cancelInfo' })}
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <FlatButton size="normal" color="primary" onClick={onReset}>
              {intl.formatMessage({ id: 'swap.memoless.newDeposit' })}
            </FlatButton>
          </div>
        )}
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
          <FlatButton className="my-30px min-w-[200px]" size="large" disabled={disableRequest} onClick={onRequest}>
            {intl.formatMessage({ id: 'swap.memoless.getDepositAddress' })}
          </FlatButton>
        )}
        {RD.isFailure(depositRD) && <ErrorLabel>{errorMessage(depositRD.error)}</ErrorLabel>}
      </div>
    </div>
  )
}
