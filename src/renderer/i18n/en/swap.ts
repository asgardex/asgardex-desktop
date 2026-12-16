import { SwapMessages } from '../types'

const swap: SwapMessages = {
  'swap.state.sending': 'Sending Transaction',
  'swap.state.pending': 'Swapping',
  'swap.state.openingChannel': 'Opening Chainflip channel',
  'swap.state.success': 'Successful swap',
  'swap.state.error': 'Swap error',
  'swap.input': 'Input',
  'swap.output': 'Output',
  'swap.info.max.balance': 'Total asset balance ({balance})',
  'swap.info.max.balanceMinusFee': 'Total asset balance ({balance}) substracted by estimated swap fees ({fee})',
  'swap.slip.title': 'Slip',
  'swap.aggregator.betterReturn': 'Better return ...',
  'swap.aggregator.fasterReturn': 'Faster return ...',
  'swap.slip.tolerance': 'Slippage tolerance',
  'swap.slip.tolerance.info':
    'The higher the percentage, the more slippage you will accept. More slippage includes also a wider range for covering estimated fees to avoid aborted swaps.',
  'swap.streaming.interval': 'Interval',
  'swap.streaming.title': 'Streaming Status',
  'swap.streaming.interval.info': 'Interval between swaps, 10 blocks is 1 minute interval',
  'swap.streaming.quantity': 'Quantity',
  'swap.streaming.quantity.info': 'The quantity of mini swaps overall done per interval',
  'swap.errors.amount.balanceShouldCoverChainFee':
    'Transaction fee {fee} needs to be covered by your balance (currently {balance}).',
  'swap.errors.amount.outputShouldCoverChainFee':
    'Outbounding fee of {fee} needs to be covered by receiving amount (currently {amount}).',
  'swap.errors.amount.thornodeQuoteError': '{error} : Adjust slip or Input Amount',
  'swap.previewOnly': 'Preview Only',
  'swap.previewAndSwap': 'Preview & Swap',
  'swap.note.lockedWallet': 'You need to unlock your wallet to swap',
  'swap.note.nowallet': 'Create or import a wallet to swap',
  'swap.errors.asset.missingSourceAsset': 'Missing source asset',
  'swap.errors.asset.missingTargetAsset': 'Missing target asset',
  'swap.errors.pool.notAvailable': 'Pool not available {pool}',
  'swap.min.amount.info': 'Minimum value to swap to cover all fees for inbound and outbound transactions.',
  'swap.min.result.info':
    'Your swap is protected by this minimum value based on selected {tolerance}% slippage tolerance. In case the price changes unfavourable more than {tolerance}% your swap transaction will be reverted before confirmation.',
  'swap.min.result.protected': 'Protected swap result',
  'swap.address.evm.warning': 'Do NOT swap to Smart Contract addresses',
  'swap.quote.expiresIn': 'Quote expires in {time}',
  'swap.quote.expired': 'Quote expired',
  'swap.streaming.better': 'Streaming fills {percent}% better than a single swap on this quote.',
  'swap.streaming.same': 'Streaming and a single swap fill about the same on this quote.',
  'swap.mode.title': 'Swap mode',
  'swap.mode.rapid': 'Rapid',
  'swap.mode.rapid.info': 'Several chunks in each block, so they finish faster.',
  'swap.mode.streaming': 'Streaming',
  'swap.mode.streaming.info': 'One chunk each interval.',
  'swap.mode.instant': 'Instant',
  'swap.mode.instant.info': 'One fill. The quoted amount drops once this swap is large enough to split.',
  'swap.fill.oneChunk': '1 chunk. One per block.',
  'swap.fill.streamingChunks': '{count} chunks, one each block.',
  'swap.fill.rapidSplit': 'Same amount. Several chunks each block.',
  'swap.settings.subSwaps.auto': 'Auto swap count',
  'swap.destination.title': 'Output destination',
  'swap.destination.info': 'The swap output will be sent to this address. Verify it before signing.',
  'swap.destination.mismatch':
    'This differs from the recipient you entered ({recipient}). Only continue if you recognize this destination.',
  'swap.memoless.toggle': 'Send from any wallet',
  'swap.memoless.toggle.info': 'No wallet connection needed. Send from any wallet or exchange.',
  'swap.memoless.anyWallet': 'Any wallet',
  'swap.memoless.unavailable':
    'Not available for {source} → {target}. Pick a gas asset like BTC, ETH or LTC to send from.',
  'swap.memoless.recipient': 'Receive {asset} at',
  'swap.memoless.info': 'You will get a deposit address and an exact {asset} amount to send. No memo is needed.',
  'swap.memoless.precision':
    'The amount is rounded down to {decimals} decimals: the last digits of the amount identify your swap.',
  'swap.memoless.getDepositAddress': 'Get deposit address',
  'swap.memoless.registering': 'Preparing your deposit…',
  'swap.memoless.sendExactly': 'Send exactly (on {chain})',
  'swap.memoless.toAddress': 'To this address',
  'swap.memoless.expectedOutput': 'Expected:',
  'swap.memoless.expiresIn': 'Expires in {time}',
  'swap.memoless.warning.exact':
    'Send exactly {amount}. Its last digits identify your swap: a different amount may be refunded, or match another swap and be lost.',
  'swap.memoless.warning.oneTx': 'Send it in one transaction, and make sure fees are not deducted from the amount.',
  'swap.memoless.warning.expiry':
    'Send before the timer ends, not after. A late deposit may be refunded or, once the reference is given to someone else, run their swap. It may not be recoverable.',
  'swap.memoless.warning.chain': 'Only send {asset} on {chain}.',
  'swap.memoless.warning.noMemo': 'Leave the memo field empty. A memo replaces the reference and the swap is refunded.',
  'swap.memoless.waiting': 'Waiting for your deposit. This updates automatically.',
  'swap.memoless.received': 'Deposit received. Your swap is on its way.',
  'swap.memoless.completed': 'Swap complete.',
  'swap.memoless.closed':
    'The time to send has ended. Do not send now. If you already sent, this keeps watching for your deposit.',
  'swap.memoless.halted':
    'Memoless swaps are paused on THORChain. Do not send now. If you already sent, this keeps watching for your deposit.',
  'swap.memoless.mismatch':
    'A deposit of a different amount used this reference. If it was yours, it swaps as shown. If not, do not send {amount}: start a new deposit.',
  'swap.memoless.refunded': 'Swap refunded. THORChain sent all or part of the deposit back to the sending address.',
  'swap.memoless.expired':
    'This deposit reference has expired. Do not send to it: it can be given to someone else, and a deposit sent now may run their swap and not be recoverable. If you sent in time, this keeps watching for it.',
  'swap.memoless.newDeposit': 'New deposit',
  'swap.memoless.cancelInfo':
    'Cancel only if you have not sent anything. Cancelling does not stop a deposit you already sent, and this screen stops tracking it.',
  'swap.memoless.error.amount': 'The amount is too small for a deposit without a wallet.',
  'swap.memoless.error.expired': 'The deposit reference expired or was already used. Please try again.',
  'swap.memoless.error.verify': 'The deposit could not be verified on THORChain. Do not send funds. Please try again.',
  'swap.memoless.error.register': 'Could not get a deposit address: {error}'
}

export default swap
