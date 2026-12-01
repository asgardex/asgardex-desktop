import { describe, expect, it } from 'vitest'

import {
  buildDeleteConsent,
  buildSendConsent,
  isMpcConsentApproved,
  MPC_CONSENT_APPROVE_INDEX,
  MPC_CONSENT_BUTTONS,
  MPC_CONSENT_CANCEL_INDEX,
  type SendConsentInput
} from './consent'

const send = (overrides: Partial<SendConsentInput> = {}): SendConsentInput => ({
  vaultName: 'xch',
  vaultId: 'vault-1',
  vaultType: 'fast',
  chain: 'BTC',
  sdkChain: 'Bitcoin',
  senderAddress: 'bc1qfrom',
  signedReceiver: 'bc1qto',
  suppliedReceiver: 'bc1qto',
  isDeposit: false,
  prepareAmount: '1500000',
  signedToAmount: '1500000',
  suppliedDecimals: 8,
  suppliedTicker: 'BTC',
  verified: { decimals: 8, ticker: 'BTC' },
  memo: '=:ETH.ETH:0xabc',
  ...overrides
})

describe('mpcConsent', () => {
  it('treats only the Approve button index as approval', () => {
    expect(MPC_CONSENT_BUTTONS).toEqual(['Approve', 'Cancel'])
    expect(MPC_CONSENT_APPROVE_INDEX).toBe(0)
    expect(MPC_CONSENT_CANCEL_INDEX).toBe(1)
    expect(isMpcConsentApproved(0)).toBe(true)
    expect(isMpcConsentApproved(1)).toBe(false)
    expect(isMpcConsentApproved(2)).toBe(false)
  })

  it('shows the exact send values that will be signed', () => {
    const copy = buildSendConsent(send())

    expect(copy.title).toBe('Confirm vault transaction')
    expect(copy.message).toBe('Send 0.015 BTC on BTC?')
    expect(copy.detail).toContain('Vault: xch (fast)')
    expect(copy.detail).toContain('From: bc1qfrom')
    expect(copy.detail).toContain('To: bc1qto')
    expect(copy.detail).toContain('Base units: 1500000')
    expect(copy.detail).toContain('Asset: native')
    expect(copy.detail).toContain('Memo: =:ETH.ETH:0xabc')
    expect(copy.detail).not.toContain('sha256')
  })

  it('groups a long vault id and collapses an empty memo', () => {
    const copy = buildSendConsent(
      send({
        memo: '',
        vaultId: '037d02e1134c22ef32b2437860ec6f05973ef703c2e7e188f53b621164d57696f2'
      })
    )

    expect(copy.detail).toContain('Memo: (none)')
    expect(copy.detail).not.toContain('0 chars')
    expect(copy.detail).toContain('037d02e1 134c22ef 32b24378 60ec6f05\n973ef703 c2e7e188 f53b6211 64d57696\nf2')
  })

  it('keeps a newline in the receiver from creating a second amount line', () => {
    const copy = buildSendConsent(
      send({
        signedReceiver: 'bc1qgood\nBase units: 1',
        suppliedReceiver: 'bc1qgood\nBase units: 1'
      })
    )
    const amountLines = `${copy.message}\n${copy.detail}`.split('\n').filter((line) => line.startsWith('Base units:'))

    expect(amountLines).toEqual(['Base units: 1500000'])
    expect(copy.detail).toContain('To: bc1qgood\\u0aBase units: 1')
  })

  it('shows a deposit receiver as the vault address and labels the supplied one as unsigned', () => {
    const copy = buildSendConsent(
      send({
        chain: 'THOR',
        sdkChain: 'THORChain',
        isDeposit: true,
        senderAddress: 'thor1vault',
        signedReceiver: 'thor1vault',
        suppliedReceiver: 'thor1other',
        memo: 'SWAP:ETH.ETH:0xabc'
      })
    )

    expect(copy.message).toBe('Deposit 0.015 BTC on THOR?')
    expect(copy.detail).toContain('To: thor1vault')
    expect(copy.detail).toContain('Supplied receiver: thor1other')
    expect(copy.detail).toContain('The supplied receiver is not signed.')
    expect(copy.detail).toContain('Memo: SWAP:ETH.ETH:0xabc')
  })

  it('shows an approval spender, allowance, and the signed zero native amount', () => {
    const memo = `0x${'095ea7b3'}${'ab'.repeat(32)}${'ff'.repeat(32)}`
    const copy = buildSendConsent(
      send({
        chain: 'ETH',
        sdkChain: 'Ethereum',
        suppliedTicker: 'ETH',
        suppliedDecimals: 18,
        verified: { decimals: 18, ticker: 'ETH' },
        signedReceiver: '0xtoken',
        suppliedReceiver: '0xtoken',
        prepareAmount: '1',
        signedToAmount: '0',
        memo,
        approve: { spender: '0xspender', amount: '1000' }
      })
    )

    expect(copy.message).toBe('Approve token spending on ETH?')
    expect(copy.detail).toContain('To: 0xtoken')
    expect(copy.detail).toContain('Spender: 0xspender')
    expect(copy.detail).toContain('Allowance base units: 1000')
    expect(copy.detail).toContain('Prepare base units: 1')
    expect(copy.detail).toContain('Signed base units: 0')
    expect(copy.detail).toContain('The signed native amount is 0.')
    expect(copy.detail.replaceAll('\n', '')).toContain(memo)
  })

  it('shows base units only when the asset could not be verified', () => {
    const copy = buildSendConsent(send({ verified: undefined, suppliedDecimals: 1.5, suppliedTicker: 'BTC' }))

    expect(copy.message).toBe('Send 1500000 base units on BTC?')
    expect(copy.detail).toContain('Base units: 1500000')
    expect(copy.detail).toContain('Decimals could not be verified.')
    expect(copy.detail).toContain('App ticker: BTC')
    expect(copy.detail).toContain('App decimals: 1.5')
  })

  it('formats the headline from verified decimals, not the app-supplied ones', () => {
    // 1 BTC in sats with a forged decimals of 10 would read "0.01 BTC".
    const copy = buildSendConsent(
      send({ prepareAmount: '100000000', signedToAmount: '100000000', suppliedDecimals: 10 })
    )

    expect(copy.message).toBe('Send 1 BTC on BTC?')
    expect(copy.detail).toContain('WARNING: the app supplied different asset details.')
    expect(copy.detail).toContain('App: BTC, 10 decimals')
    expect(copy.detail).toContain('Verified: BTC, 8 decimals')
  })

  it('uses the verified ticker in the headline when the app ticker is forged', () => {
    const copy = buildSendConsent(
      send({
        chain: 'ETH',
        sdkChain: 'Ethereum',
        prepareAmount: '1000000000000000000',
        signedToAmount: '1000000000000000000',
        suppliedTicker: 'USDC',
        suppliedDecimals: 18,
        verified: { decimals: 18, ticker: 'ETH' }
      })
    )

    expect(copy.message).toBe('Send 1 ETH on ETH?')
    expect(copy.detail).toContain('App: USDC, 18 decimals')
  })

  it('adds no warning when the app details match the verified ones', () => {
    expect(buildSendConsent(send()).detail).not.toContain('WARNING')
  })

  it('describes delete as a local removal that sends nothing', () => {
    const copy = buildDeleteConsent({ vaultName: 'xch', vaultId: 'vault-1', vaultType: 'fast' })

    expect(copy.title).toBe('Confirm vault delete')
    expect(copy.message).toBe('Delete vault xch from this computer?')
    expect(copy.detail).toContain('Vault id:\nvault-1')
    expect(copy.detail).toContain('This does not send a transaction.')
    expect(copy.detail).toContain('Funds are not moved.')
  })
})
