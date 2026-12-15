/**
 * Rapid and Streaming share the quoted amount. The lines differ by how many
 * blocks the chunks take. THORChain blocks are 6s. Rapid runs up to
 * AdvSwapQueueRapidSwapMax chunks in one block (3 on 2026-12-14). The quote
 * response does not carry both durations, so the clock is this estimate.
 */
export const SWAP_BLOCK_SECONDS = 6
export const RAPID_CHUNKS_PER_BLOCK = 3

export type SwapFillTiming = {
  chunks: number
  streamingSeconds: number
  rapidSeconds: number
  /** One chunk: Rapid does not finish sooner. */
  sameFill: boolean
}

export const swapFillTiming = (maxStreamingQuantity: number | undefined): SwapFillTiming | null => {
  if (maxStreamingQuantity === undefined || !Number.isFinite(maxStreamingQuantity)) return null
  const chunks = Math.max(1, Math.floor(maxStreamingQuantity))
  const streamingSeconds = chunks * SWAP_BLOCK_SECONDS
  const rapidSeconds = Math.ceil(chunks / RAPID_CHUNKS_PER_BLOCK) * SWAP_BLOCK_SECONDS
  return {
    chunks,
    streamingSeconds,
    rapidSeconds,
    sameFill: rapidSeconds === streamingSeconds
  }
}
