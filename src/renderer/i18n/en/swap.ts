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
    'This differs from the recipient you entered ({recipient}). Only continue if you recognize this destination.'
}

export default swap
