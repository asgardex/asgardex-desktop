import { act } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { Network } from '@xchainjs/xchain-client'
import { AnyAsset, assetToString, baseAmount, BaseAmount } from '@xchainjs/xchain-util'
import { option as O } from 'fp-ts'
import { createRoot, Root } from 'react-dom/client'
import { IntlProvider } from 'react-intl'
import * as Rx from 'rxjs'
import { afterEach, beforeEach, describe, expect, it, Mock, vi } from 'vitest'

import { Locale } from '../../../../../../shared/i18n/types'
import { AssetRuneNative } from '../../../../../../shared/utils/asset'
import { AssetCacao, MAYAChain, THORChain } from '../../../../../../shared/utils/chainIds'
import { WalletType } from '../../../../../../shared/wallet/types'
import { AssetUSDC, AssetUSDT } from '../../../../../const'
import { getMessagesByLocale } from '../../../../../i18n'
import { WalletAddress$ } from '../../../../../services/clients/types'
import { InteractStateHandler } from '../../../../../services/thorchain/types'
import { MAYANameForm } from './MAYANameForm'
import { THORNameForm, withoutUpdateExpiry } from './THORNameForm'

// Confirmation modals: a button that confirms, tagged with the chain the Ledger modal gets
vi.mock('../../../../modal/confirmation', () => ({
  WalletPasswordConfirmationModal: ({ onSuccess }: { onSuccess: () => void }) => (
    <button type="button" data-testid="confirm-password" onClick={onSuccess} />
  ),
  LedgerConfirmationModal: ({ onSuccess, chain }: { onSuccess: () => void; chain: string }) => (
    <button type="button" data-testid="confirm-ledger" data-chain={chain} onClick={onSuccess} />
  )
}))
vi.mock('../../../../modal/tx', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  UnifiedTxModal: () => null
}))
// Fees: show `<asset>:<amount>` of each fee
vi.mock('../../../../uielements/fees', () => ({
  Fees: ({ fees }: { fees: RD.RemoteData<Error, Array<{ asset: AnyAsset; amount: BaseAmount }>> }) => (
    <div data-testid="fees">
      {RD.isSuccess(fees)
        ? fees.value.map(({ asset, amount }) => `${assetToString(asset)}:${amount.amount().toString()}`).join(',')
        : 'none'}
    </div>
  )
}))
// Name cards: show the props that differ by protocol
vi.mock('./NameDetailsCard', () => ({
  NameDetailsCard: ({
    name,
    nameLabel,
    estimatedExpiry
  }: {
    name: string
    nameLabel: string
    estimatedExpiry?: { daysLeft: number }
  }) => <div data-testid="name-card">{JSON.stringify({ name, nameLabel, daysLeft: estimatedExpiry?.daysLeft })}</div>
}))

const messages = getMessagesByLocale(Locale.EN)

const CURRENT_BLOCK = 1_000_000
// 10 days of 6s blocks after the current block
const EXPIRE_BLOCK = CURRENT_BLOCK + (10 * 86400) / 6
const QUOTE_AMOUNT = baseAmount(123_000_000)
const QUOTE_MEMO = '~:alice:CHAIN:addr'

type Mocks = {
  getDetails: ReturnType<typeof vi.fn>
  estimate: ReturnType<typeof vi.fn>
  // Names of an owner; an Error is a name whose details fail (THORNode throws, or answers with an error)
  namesByOwner: (names: Array<{ name: string } | Error>) => void
  // How the protocol's query answers for a name nobody has registered
  notFound: () => void
}

type Protocol = {
  label: string
  walletAddress: string
  nativeChain: string
  nativeAlias: string
  feeAsset: string
  ownerPlaceholder: string
  messages: { name: string; check: string; buy: string; update: string }
  preferredAssets: Array<{ label: string; asset: string }>
  aliasChains: Array<{ label: string; chain: string }>
  render: (
    root: Root,
    walletType: WalletType,
    interact$: Mock<InteractStateHandler>,
    addressByChain$: Mock<(chain: string) => WalletAddress$>,
    fee: RD.RemoteData<Error, BaseAmount>
  ) => Mocks
}

const details = (name: string, owner: string, aliases: Array<{ chain: string; address: string }> = []) => ({
  name,
  owner,
  expireBlockHeight: EXPIRE_BLOCK,
  preferredAsset: '',
  aliases
})

const balance = (asset: AnyAsset, walletAddress: string, walletType: WalletType) => ({
  asset,
  amount: baseAmount(10_000_000_000),
  walletAddress,
  walletType,
  walletAccount: 1,
  walletIndex: 2,
  hdMode: 'default' as const
})

const common = (walletType: WalletType) => ({
  walletType,
  walletAccount: 1,
  walletIndex: 2,
  hdMode: 'default' as const,
  openExplorerTxUrl: vi.fn(),
  getExplorerTxUrl: vi.fn(),
  validatePassword$: vi.fn(),
  network: Network.Mainnet,
  reloadFeesHandler: vi.fn()
})

const THOR: Protocol = {
  label: 'THOR',
  walletAddress: 'thor1wallet',
  nativeChain: THORChain,
  nativeAlias: 'THOR',
  feeAsset: assetToString(AssetRuneNative),
  ownerPlaceholder: 'thor1... or any chain address',
  messages: {
    name: messages['common.thorname'],
    check: messages['deposit.interact.actions.checkThorname'],
    buy: messages['deposit.interact.actions.buyThorname'],
    update: messages['common.isUpdateThorname']
  },
  preferredAssets: [
    { label: 'BTC', asset: 'BTC.BTC' },
    { label: 'ETH', asset: 'ETH.ETH' },
    { label: 'USDT', asset: assetToString(AssetUSDT) },
    { label: 'USDC', asset: assetToString(AssetUSDC) }
  ],
  aliasChains: [
    { label: 'AVAX', chain: 'AVAX' },
    { label: 'BTC', chain: 'BTC' },
    { label: 'ETH', chain: 'ETH' },
    { label: 'DOGE', chain: 'DOGE' }
  ],
  render: (root, walletType, interact$, addressByChain$, fee) => {
    const getDetails = vi.fn()
    const estimate = vi.fn()
    const reverseLookup = vi.fn()
    const thorchainQuery = {
      getThornameDetails: getDetails,
      estimateThorname: estimate,
      thorchainCache: { midgardQuery: { midgardCache: { midgard: { getTHORNameReverseLookup: reverseLookup } } } }
    }
    act(() => {
      root.render(
        <IntlProvider locale="en" messages={messages}>
          <THORNameForm
            {...common(walletType)}
            balance={balance(AssetRuneNative, 'thor1wallet', walletType)}
            interact$={interact$}
            thorchainQuery={thorchainQuery as never}
            fee={fee}
            thorchainLastblock={RD.success([{ chain: 'BTC', thorchain: CURRENT_BLOCK }]) as never}
            addressByChain$={addressByChain$}
          />
        </IntlProvider>
      )
    })
    return {
      getDetails,
      estimate,
      namesByOwner: (names) => {
        // Failing names alternate between a thrown error and an error response
        reverseLookup.mockResolvedValue(names.map((n, i) => (n instanceof Error ? `failing-${i % 2}` : n.name)))
        getDetails.mockImplementation(async (name: string) => {
          if (name === 'failing-0') throw new Error('not found')
          if (name === 'failing-1') return { ...details('', ''), error: ['THORNode is not responding'] }
          return details(name, 'thor1wallet')
        })
      },
      notFound: () => getDetails.mockRejectedValue(new Error('not found'))
    }
  }
}

const MAYA: Protocol = {
  label: 'MAYA',
  walletAddress: 'maya1wallet',
  nativeChain: MAYAChain,
  nativeAlias: 'MAYA',
  feeAsset: assetToString(AssetCacao),
  ownerPlaceholder: 'maya1... or any chain address',
  messages: {
    name: messages['common.mayaname'],
    check: messages['deposit.interact.actions.checkMayaname'],
    buy: messages['deposit.interact.actions.buyMayaname'],
    update: messages['common.isUpdateMayaname']
  },
  preferredAssets: [
    { label: 'BTC', asset: 'BTC.BTC' },
    { label: 'ETH', asset: 'ETH.ETH' },
    { label: 'USDC', asset: assetToString(AssetUSDC) }
  ],
  aliasChains: [
    { label: 'ARB', chain: 'ARB' },
    { label: 'BTC', chain: 'BTC' },
    { label: 'ETH', chain: 'ETH' },
    { label: 'RUNE', chain: THORChain }
  ],
  render: (root, walletType, interact$, addressByChain$, fee) => {
    const getDetails = vi.fn()
    const estimate = vi.fn()
    const byOwner = vi.fn()
    const mayachainQuery = {
      getMAYANameDetails: getDetails,
      estimateMAYAName: estimate,
      getMAYANamesByOwner: byOwner
    }
    act(() => {
      root.render(
        <IntlProvider locale="en" messages={messages}>
          <MAYANameForm
            {...common(walletType)}
            balance={balance(AssetCacao, 'maya1wallet', walletType)}
            interactMaya$={interact$}
            mayachainQuery={mayachainQuery as never}
            fee={fee}
            mayachainLastblockRD={RD.success([{ chain: 'BTC', mayachain: CURRENT_BLOCK }]) as never}
            addressByChain$={addressByChain$}
          />
        </IntlProvider>
      )
    })
    return {
      getDetails,
      estimate,
      namesByOwner: (names) =>
        byOwner.mockResolvedValue(
          names.filter((n): n is { name: string } => !(n instanceof Error)).map((n) => details(n.name, 'maya1wallet'))
        ),
      notFound: () => getDetails.mockResolvedValue(undefined)
    }
  }
}

let root: Root
let container: HTMLDivElement
let interact$: Mock<InteractStateHandler>
let addressByChain$: Mock<(chain: string) => WalletAddress$>

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 0, 15))
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  interact$ = vi.fn<InteractStateHandler>(() => Rx.NEVER)
  addressByChain$ = vi.fn<(chain: string) => WalletAddress$>((chain) =>
    Rx.of(O.some({ address: `${chain}-wallet`, chain } as never))
  )
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
})

const buttons = () => Array.from(container.querySelectorAll('button'))
const button = (text: string) => {
  const found = buttons().find((b) => b.textContent?.trim() === text)
  if (!found)
    throw new Error(
      `no button "${text}" in: ${buttons()
        .map((b) => b.textContent?.trim())
        .join(' | ')}`
    )
  return found
}
// Preferred assets and alias chains share labels (BTC, ETH): the alias chain buttons come last
const lastButton = (text: string) =>
  buttons()
    .filter((b) => b.textContent?.trim() === text)
    .pop()!
const hasButton = (text: string) => buttons().some((b) => b.textContent?.trim() === text)
const inputs = () => Array.from(container.querySelectorAll('input'))
const click = (el: Element) =>
  act(async () => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
const type = (input: HTMLInputElement, value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
const cards = () =>
  Array.from(container.querySelectorAll('[data-testid="name-card"]')).map((el) => JSON.parse(el.textContent ?? ''))
const fees = () => container.querySelector('[data-testid="fees"]')?.textContent

/** Opens the register tab and checks `alice` */
const checkName = async (p: Protocol) => {
  await click(button(messages['common.registerOrUpdate']))
  await type(inputs()[0], 'alice')
  await click(button(p.messages.check))
}

describe.each([THOR, MAYA])('$label name form', (p) => {
  const fee = RD.success(baseAmount(2_000_000))

  it('looks up a name and shows it with the protocol label and expiry from its last block', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.getDetails.mockResolvedValue(details('alice', 'someone'))
    await type(inputs()[0], 'alice')
    await click(button(messages['common.lookup']))
    expect(m.getDetails).toHaveBeenCalledWith('alice')
    expect(cards()).toEqual([{ name: 'alice', nameLabel: p.messages.name, daysLeft: 10 }])
  })

  it('finds the names of an owner, leaving out names that fail', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.namesByOwner([{ name: 'alice' }, new Error('x'), { name: 'bob' }, new Error('y')])
    await click(button(messages['common.namesByOwner']))
    expect(inputs()[0].placeholder).toBe(p.ownerPlaceholder)
    await type(inputs()[0], 'owner-address')
    await click(button(messages['common.findNames']))
    expect(cards().map((c) => c.name)).toEqual(['alice', 'bob'])
  })

  it('says so when an owner has no names', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.namesByOwner([])
    await click(button(messages['common.namesByOwner']))
    await type(inputs()[0], 'owner-address')
    await click(button(messages['common.findNames']))
    expect(container.textContent).toContain(messages['common.noNamesFound'])
  })

  it('registers a new name on the protocol chain and sends the quoted memo and amount', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.notFound()
    m.estimate.mockResolvedValue({ memo: QUOTE_MEMO, value: { baseAmount: QUOTE_AMOUNT } })
    await checkName(p)

    // New registration: alias is the protocol chain only, no preferred asset, wallet address prefilled
    expect(hasButton(p.nativeAlias)).toBe(true)
    expect(container.textContent).not.toContain(messages['common.preferredAsset'])
    expect(inputs()[1].value).toBe(p.walletAddress)
    expect(fees()).toBe(`${p.feeAsset}:2000000`)

    await click(button(messages['deposit.interact.actions.getQuote']))
    expect(m.estimate).toHaveBeenCalledTimes(1)
    expect(m.estimate.mock.calls[0][0]).toStrictEqual({
      name: 'alice',
      chain: p.nativeChain,
      chainAddress: p.walletAddress,
      owner: p.walletAddress,
      preferredAsset: undefined,
      expiry: undefined,
      isUpdate: false
    })
    expect(fees()).toBe(`${p.feeAsset}:123000000`)
    expect(container.textContent).toContain(QUOTE_MEMO)

    await click(button(p.messages.buy))
    await click(container.querySelector('[data-testid="confirm-password"]')!)
    expect(interact$).toHaveBeenCalledTimes(1)
    expect(interact$.mock.calls[0][0]).toStrictEqual({
      walletType: 'keystore',
      walletAccount: 1,
      walletIndex: 2,
      hdMode: 'default',
      amount: QUOTE_AMOUNT,
      memo: QUOTE_MEMO,
      asset: p.label === 'THOR' ? AssetRuneNative : AssetCacao
    })
  })

  it('treats a returned name without owner as a new registration', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.getDetails.mockResolvedValue(details('', ''))
    await checkName(p)
    expect(hasButton(p.nativeAlias)).toBe(true)
    expect(hasButton(p.messages.update)).toBe(false)
  })

  it('does not offer a name owned by someone else', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.getDetails.mockResolvedValue(details('alice', 'someone-else'))
    await checkName(p)
    expect(hasButton(messages['deposit.interact.actions.getQuote'])).toBe(false)
  })

  it('updates an owned name with the chosen alias chain, alias address, preferred asset and expiry', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.getDetails.mockResolvedValue(details('alice', p.walletAddress))
    m.estimate.mockResolvedValue({ memo: QUOTE_MEMO, value: { baseAmount: QUOTE_AMOUNT } })
    await checkName(p)
    expect(hasButton(p.messages.update)).toBe(true)

    // Every alias chain asks the wallet for its own chain's address
    for (const { label } of p.aliasChains) await click(lastButton(label))
    expect(addressByChain$.mock.calls.map(([c]) => c)).toEqual(p.aliasChains.map(({ chain }) => chain))

    const alias = p.aliasChains[1]
    await click(lastButton(alias.label))
    await click(button(messages['common.useWalletAddress']))
    expect(inputs()[1].value).toBe(`${alias.chain}-wallet`)
    await click(button('2 years'))

    // Every preferred asset maps to its asset in the quote
    const quoted: string[] = []
    for (const { label } of p.preferredAssets) {
      await click(buttons().filter((b) => b.textContent?.trim() === label)[0])
      await click(button(messages['deposit.interact.actions.getQuote']))
      const params = m.estimate.mock.calls[m.estimate.mock.calls.length - 1][0]
      quoted.push(assetToString(params.preferredAsset))
      expect(params).toStrictEqual({
        name: 'alice',
        chain: alias.chain,
        chainAddress: `${alias.chain}-wallet`,
        owner: p.walletAddress,
        preferredAsset: params.preferredAsset,
        expiry: new Date(2028, 0, 15),
        isUpdate: true
      })
    }
    expect(quoted).toEqual(p.preferredAssets.map(({ asset }) => asset))

    // The send button says update, not buy
    expect(buttons().filter((b) => b.textContent?.trim() === p.messages.update)).toHaveLength(2)
    expect(hasButton(p.messages.buy)).toBe(false)
  })

  it('confirms on the protocol chain with a Ledger and sends from the Ledger', async () => {
    const m = p.render(root, WalletType.Ledger, interact$, addressByChain$, fee)
    m.notFound()
    m.estimate.mockResolvedValue({ memo: QUOTE_MEMO, value: { baseAmount: QUOTE_AMOUNT } })
    await checkName(p)
    await click(button(messages['deposit.interact.actions.getQuote']))
    await click(button(p.messages.buy))
    const confirm = container.querySelector('[data-testid="confirm-ledger"]')!
    expect(confirm.getAttribute('data-chain')).toBe(p.nativeChain)
    await click(confirm)
    expect(interact$.mock.calls[0][0]).toMatchObject({ walletType: 'ledger', memo: QUOTE_MEMO })
  })

  it('shows the current details of an owned name above the update form', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.getDetails.mockResolvedValue(details('alice', p.walletAddress))
    await checkName(p)
    expect(cards()).toEqual([{ name: 'alice', nameLabel: p.messages.name, daysLeft: 10 }])
  })

  it('shows no details card for a new registration', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.notFound()
    await checkName(p)
    expect(cards()).toEqual([])
  })

  it('unselects the preferred asset on a second click, keeping the current one', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.getDetails.mockResolvedValue(details('alice', p.walletAddress, [{ chain: 'ETH', address: '0xeth' }]))
    m.estimate.mockResolvedValue({ memo: QUOTE_MEMO, value: { baseAmount: QUOTE_AMOUNT } })
    await checkName(p)
    await click(lastButton('ETH'))
    await type(inputs()[1], '0xeth')
    const preferredEth = () => buttons().filter((b) => b.textContent?.trim() === 'ETH')[0]
    await click(preferredEth())
    await click(preferredEth())
    await click(button(messages['deposit.interact.actions.getQuote']))
    expect(m.estimate.mock.calls[0][0].preferredAsset).toBeUndefined()
  })

  it('warns when the preferred asset chain has no alias, current or being set', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.getDetails.mockResolvedValue(details('alice', p.walletAddress, [{ chain: 'BTC', address: 'bc1btc' }]))
    await checkName(p)
    const warning = () => container.querySelector('[data-testid="preferred-asset-no-alias"]')?.textContent
    const preferred = (label: string) => buttons().filter((b) => b.textContent?.trim() === label)[0]

    // BTC: the name has a BTC alias
    await click(preferred('BTC'))
    expect(warning()).toBeUndefined()
    // USDC is paid out on ETH: no ETH alias yet
    await click(preferred('USDC'))
    expect(warning()).toContain('ETH')
    expect(warning()).toContain('USDC')
    // Setting an ETH alias in this update clears the warning
    await click(lastButton('ETH'))
    expect(warning()).toBeUndefined()
    // Unselecting the preferred asset clears it too
    await click(lastButton('BTC'))
    expect(warning()).toContain('ETH')
    await click(preferred('USDC'))
    expect(warning()).toBeUndefined()
  })

  it('labels no expiry change as keep current on update, and 1 year on a new registration', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.getDetails.mockResolvedValue(details('alice', p.walletAddress))
    await checkName(p)
    expect(hasButton(messages['common.keepCurrentExpiry'])).toBe(true)
    expect(hasButton('1 year')).toBe(false)

    m.notFound()
    await click(button(p.messages.check))
    expect(hasButton('1 year')).toBe(true)
    expect(hasButton(messages['common.keepCurrentExpiry'])).toBe(false)
  })

  it('shows the quote error', async () => {
    const m = p.render(root, WalletType.Keystore, interact$, addressByChain$, fee)
    m.notFound()
    m.estimate.mockRejectedValue(new Error('name too long'))
    await checkName(p)
    await click(button(messages['deposit.interact.actions.getQuote']))
    expect(container.textContent).toContain('name too long')
    expect(interact$).not.toHaveBeenCalled()
  })
})

describe('THORName update expiry', () => {
  it('drops the expiry field of an update memo, keeping the other fields', () => {
    expect(withoutUpdateExpiry('~:asg:ETH:0xabc:thor1owner:ETH.USDC-0XA0B8:39647048')).toBe(
      '~:asg:ETH:0xabc:thor1owner:ETH.USDC-0XA0B8'
    )
    expect(withoutUpdateExpiry('~:asg:ETH:0xabc:::39647048')).toBe('~:asg:ETH:0xabc')
    expect(withoutUpdateExpiry('~:asg:ETH:0xabc:thor1owner')).toBe('~:asg:ETH:0xabc:thor1owner')
  })

  it('sends an extending update without expiry, so THORNode extends it by the RUNE paid', async () => {
    const m = THOR.render(root, WalletType.Keystore, interact$, addressByChain$, RD.initial)
    m.getDetails.mockResolvedValue(details('alice', THOR.walletAddress))
    m.estimate.mockResolvedValue({
      memo: '~:alice:BTC:BTC-wallet:thor1wallet::39647048',
      value: { baseAmount: QUOTE_AMOUNT }
    })
    await checkName(THOR)
    await click(lastButton('BTC'))
    await click(button(messages['common.useWalletAddress']))
    await click(button('2 years'))
    await click(button(messages['deposit.interact.actions.getQuote']))
    await click(
      buttons()
        .filter((b) => b.textContent?.trim() === THOR.messages.update)
        .pop()!
    )
    await click(container.querySelector('[data-testid="confirm-password"]')!)
    expect(interact$.mock.calls[0][0]).toMatchObject({
      memo: '~:alice:BTC:BTC-wallet:thor1wallet',
      amount: QUOTE_AMOUNT
    })
  })

  it('keeps the expiry of a new registration memo', async () => {
    const m = THOR.render(root, WalletType.Keystore, interact$, addressByChain$, RD.initial)
    m.notFound()
    m.estimate.mockResolvedValue({
      memo: '~:alice:THOR:thor1wallet:thor1wallet::30000000',
      value: { baseAmount: QUOTE_AMOUNT }
    })
    await checkName(THOR)
    await click(button(messages['deposit.interact.actions.getQuote']))
    await click(button(THOR.messages.buy))
    await click(container.querySelector('[data-testid="confirm-password"]')!)
    expect(interact$.mock.calls[0][0].memo).toBe('~:alice:THOR:thor1wallet:thor1wallet::30000000')
  })
})
