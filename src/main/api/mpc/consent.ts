/**
 * Copy for the main-process OS confirm shown before a Vultisig spend or
 * local vault delete. The handler must build this from the same
 * values it then passes to the SDK. Button index 0 is Approve.
 *
 * macOS draws `message` in bold and wraps long unbroken strings with a hyphen.
 * Keep the headline to one line and break ids, addresses, and memos ourselves.
 */
export const MPC_CONSENT_BUTTONS = ['Approve', 'Cancel'] as const
export const MPC_CONSENT_APPROVE_INDEX = 0
export const MPC_CONSENT_CANCEL_INDEX = 1

export class MpcConsentDenied extends Error {
  constructor(message = 'Signing cancelled') {
    super(message)
    this.name = 'MpcConsentDenied'
  }
}

export type MpcConsentCopy = {
  title: string
  message: string
  detail: string
}

export type SendConsentInput = {
  vaultName: string
  vaultId: string
  vaultType: string
  chain: string
  sdkChain: string
  senderAddress: string
  /** Address passed to prepareSendTx. */
  signedReceiver: string
  /** Receiver from the IPC call. Ignored for a native deposit. */
  suppliedReceiver: string
  isDeposit: boolean
  /** Base units passed to prepareSendTx. May be 1 for a zero-amount contract call. */
  prepareAmount: string
  /** toAmount after the zero-amount override. This is the signed native amount. */
  signedToAmount: string
  /** Decimals from the IPC call. Never used to format the amount. */
  suppliedDecimals: number
  /** Ticker from the IPC call. Never used in the headline. */
  suppliedTicker: string
  /**
   * Decimals and ticker main looked up in the SDK for the signed asset
   * (fee coin for native, token registry for a token id). Undefined when the
   * lookup failed: the amount is then shown in base units only.
   */
  verified?: { decimals: number; ticker: string }
  /** Asset id left on the coin passed to prepareSendTx. Absent means native. */
  signedAssetId?: string
  /** Exact memo passed to prepareSendTx. Undefined means the field is omitted. */
  memo?: string
  approve?: { spender: string; amount: string }
}

export type DeleteConsentInput = {
  vaultName: string
  vaultId: string
  vaultType: string
}

export function isMpcConsentApproved(response: number): boolean {
  return response === MPC_CONSENT_APPROVE_INDEX
}

/** One physical line, so a field cannot insert extra labeled lines. */
function oneLine(value: string): string {
  let out = ''
  for (const ch of value) {
    const code = ch.codePointAt(0) ?? 0
    if (ch === '\\') {
      out += '\\\\'
    } else if (code <= 0x1f || code === 0x7f) {
      out += `\\u${code.toString(16).padStart(2, '0')}`
    } else {
      out += ch
    }
  }
  return out
}

function formatUnits(amount: string, decimals: number): string | undefined {
  if (!Number.isSafeInteger(decimals) || decimals < 0 || decimals > 36) return undefined
  let value: bigint
  try {
    value = BigInt(amount)
  } catch {
    return undefined
  }
  const negative = value < 0n
  const abs = negative ? -value : value
  const scale = 10n ** BigInt(decimals)
  const whole = abs / scale
  const frac = (abs % scale).toString().padStart(decimals, '0').replace(/0+$/, '')
  const text = decimals === 0 || frac === '' ? whole.toString() : `${whole.toString()}.${frac}`
  return negative ? `-${text}` : text
}

/** Break a long value on spaces or our own cuts, not on a hyphen in the middle of it. */
function breakLong(value: string, size = 32): string {
  const parts: string[] = []
  for (let i = 0; i < value.length; i += size) parts.push(value.slice(i, i + size))
  return parts.join('\n')
}

function field(label: string, value: string): string {
  const text = oneLine(value)
  const inline = `${label}: ${text}`
  if (inline.length <= 64) return inline
  return `${label}:\n${breakLong(text)}`
}

function groupId(value: string): string {
  const text = oneLine(value)
  if (/^[0-9a-f]+$/i.test(text) && text.length >= 32) {
    const groups = text.match(/.{1,8}/g) ?? [text]
    const lines: string[] = []
    for (let i = 0; i < groups.length; i += 4) lines.push(groups.slice(i, i + 4).join(' '))
    return lines.join('\n')
  }
  return text.length <= 42 ? text : breakLong(text)
}

function idBlock(vaultId: string): string[] {
  return ['Vault id:', groupId(vaultId)]
}

function memoField(memo: string | undefined): string {
  if (!memo) return 'Memo: (none)'
  return field('Memo', memo)
}

function decimalsText(decimals: number): string {
  return Number.isSafeInteger(decimals) ? String(decimals) : oneLine(String(decimals))
}

function amountLines(input: SendConsentInput, formatted: string | undefined): string[] {
  if (input.signedToAmount !== input.prepareAmount) {
    return [
      `Prepare base units: ${oneLine(input.prepareAmount)}`,
      `Signed base units: ${oneLine(input.signedToAmount)}`
    ]
  }
  const lines = [`Base units: ${oneLine(input.signedToAmount)}`]
  if (!formatted) {
    lines.push(
      'Decimals could not be verified. Check the base units.',
      `App ticker: ${oneLine(input.suppliedTicker)}`,
      `App decimals: ${decimalsText(input.suppliedDecimals)}`
    )
  }
  return lines
}

/** Flag an app-supplied decimals or ticker that disagrees with the SDK lookup. */
function mismatchLines(input: SendConsentInput): string[] {
  const { verified } = input
  if (!verified) return []
  if (verified.decimals === input.suppliedDecimals && verified.ticker === input.suppliedTicker) return []
  return [
    '',
    'WARNING: the app supplied different asset details. The amount above uses the verified ones.',
    `App: ${oneLine(input.suppliedTicker)}, ${decimalsText(input.suppliedDecimals)} decimals`,
    `Verified: ${oneLine(verified.ticker)}, ${verified.decimals} decimals`
  ]
}

export function buildSendConsent(input: SendConsentInput): MpcConsentCopy {
  const formatted = input.verified ? formatUnits(input.signedToAmount, input.verified.decimals) : undefined
  const chain = oneLine(input.chain)
  const ticker = input.verified ? oneLine(input.verified.ticker) : ''
  const message = input.approve
    ? `Approve token spending on ${chain}?`
    : formatted
      ? `${input.isDeposit ? 'Deposit' : 'Send'} ${formatted} ${ticker} on ${chain}?`
      : `${input.isDeposit ? 'Deposit' : 'Send'} ${oneLine(input.signedToAmount)} base units on ${chain}?`

  const lines = [
    `Vault: ${oneLine(input.vaultName)} (${oneLine(input.vaultType)})`,
    `Chain: ${chain} (${oneLine(input.sdkChain)})`,
    '',
    field('From', input.senderAddress),
    field('To', input.signedReceiver),
    '',
    ...amountLines(input, formatted),
    field('Asset', input.signedAssetId ?? 'native'),
    memoField(input.memo),
    ...mismatchLines(input)
  ]

  if (input.isDeposit) {
    lines.push(
      '',
      'The signed receiver is this vault. The supplied receiver is not signed.',
      field('Supplied receiver', input.suppliedReceiver)
    )
  }

  if (input.approve) {
    lines.push('', field('Spender', input.approve.spender), `Allowance base units: ${oneLine(input.approve.amount)}`)
  }

  if (input.signedToAmount === '0' && input.memo?.startsWith('0x')) {
    lines.push('The signed native amount is 0. Any token movement is inside the memo.')
  }

  lines.push('', ...idBlock(input.vaultId))

  return {
    title: 'Confirm vault transaction',
    message,
    detail: lines.join('\n')
  }
}

export function buildDeleteConsent(input: DeleteConsentInput): MpcConsentCopy {
  return {
    title: 'Confirm vault delete',
    message: `Delete vault ${oneLine(input.vaultName)} from this computer?`,
    detail: [
      `Vault: ${oneLine(input.vaultName)} (${oneLine(input.vaultType)})`,
      'This does not send a transaction.',
      'The local vault file will be removed. Funds are not moved.',
      '',
      ...idBlock(input.vaultId)
    ].join('\n')
  }
}
