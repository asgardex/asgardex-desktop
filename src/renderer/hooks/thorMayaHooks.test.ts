// Characterisation tests for the THOR / MAYA hook pairs that share one implementation:
// usePoolCycle / usePoolCycleMaya, useThorNodeInfos / useMayaNodeInfos,
// useMidgardHistoryActions / useMayaMidgardHistoryActions and useRunePoolProviders / useCacaoPoolProviders.
// Each case runs once per protocol, so both keep the same behaviour.
import { act, createElement } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { baseAmount } from '@xchainjs/xchain-util'
import { option as O } from 'fp-ts'
import { createRoot } from 'react-dom/client'
import * as Rx from 'rxjs'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useCacaoPoolProviders } from './useAllCacaoPoolProviders'
import { useRunePoolProviders } from './useAllRunePoolProviders'
import { useMayaMidgardHistoryActions } from './useMayaMidgardHistoryActions'
import { useMidgardHistoryActions } from './useMidgardHistoryActions'
import { useThorNodeInfos } from './useNodeInfos'
import { useMayaNodeInfos } from './useNodeInfosMaya'
import { usePoolCycle } from './usePoolCycle'
import { usePoolCycleMaya } from './usePoolCycleMaya'

// Protocol contexts, set per test
const ctx = vi.hoisted(() => ({
  thor: {} as Record<string, unknown>,
  maya: {} as Record<string, unknown>,
  midgard: {} as Record<string, unknown>,
  midgardMaya: {} as Record<string, unknown>
}))
vi.mock('../contexts/ThorchainContext', () => ({ useThorchainContext: () => ctx.thor }))
vi.mock('../contexts/MayachainContext', () => ({ useMayachainContext: () => ctx.maya }))
vi.mock('../contexts/MidgardContext', () => ({ useMidgardContext: () => ctx.midgard }))
vi.mock('../contexts/MidgardMayaContext', () => ({ useMidgardMayaContext: () => ctx.midgardMaya }))

const renderHook = <T>(hook: () => T) => {
  const result = { current: undefined as T }
  const Probe = () => {
    result.current = hook()
    return null
  }
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(Probe)))
  return { result, unmount: () => act(() => root.unmount()) }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('usePoolCycle (THOR and MAYA)', () => {
  const protocols = [
    [
      'THOR',
      usePoolCycle,
      (mimir$: unknown, constants$: unknown) => {
        ctx.thor = {
          mimir$,
          reloadMimir: vi.fn(),
          thorchainConstantsState$: constants$,
          reloadThorchainConstants: vi.fn()
        }
        return { reloadMimir: ctx.thor.reloadMimir, reloadConstants: ctx.thor.reloadThorchainConstants }
      }
    ],
    [
      'MAYA',
      usePoolCycleMaya,
      (mimir$: unknown, constants$: unknown) => {
        ctx.maya = {
          mimir$,
          reloadMimir: vi.fn(),
          mayachainConstantsState$: constants$,
          reloadMayachainConstants: vi.fn()
        }
        return { reloadMimir: ctx.maya.reloadMimir, reloadConstants: ctx.maya.reloadMayachainConstants }
      }
    ]
  ] as const

  const constants$ = Rx.of(RD.success({ int_64_values: { PoolCycle: 3600 } }))

  it.each(protocols)('%s: Mimir POOLCYCLE wins over the constant, and both reload on mount', (_, hook, setup) => {
    const reloads = setup(Rx.of(RD.success({ POOLCYCLE: 43200 })), constants$)
    const { result, unmount } = renderHook(() => hook())
    expect(result.current.poolCycle).toEqual(RD.success(43200))
    expect(reloads.reloadMimir).toHaveBeenCalledTimes(1)
    expect(reloads.reloadConstants).toHaveBeenCalledTimes(1)
    unmount()
  })

  it.each(protocols)('%s: without a Mimir value, the PoolCycle constant is used', (_, hook, setup) => {
    setup(Rx.of(RD.success({})), constants$)
    const { result, unmount } = renderHook(() => hook())
    expect(result.current.poolCycle).toEqual(RD.success(3600))
    unmount()
  })

  it.each(protocols)('%s: disabled, it loads nothing and stays initial', (_, hook, setup) => {
    const reloads = setup(Rx.of(RD.success({ POOLCYCLE: 43200 })), constants$)
    const { result, unmount } = renderHook(() => hook(false))
    expect(result.current.poolCycle).toEqual(RD.initial)
    expect(reloads.reloadMimir).not.toHaveBeenCalled()
    expect(reloads.reloadConstants).not.toHaveBeenCalled()
    unmount()
  })
})

describe('useThorNodeInfos / useMayaNodeInfos', () => {
  const node = (address: string, bondAddresses: string[]) => ({
    address,
    bondProviders: { providers: bondAddresses.map((bondAddress) => ({ bondAddress })) }
  })
  const nodes = [node('NODE-A', ['other']), node('node-b', ['WALLET-1']), node('node-c', ['other'])]
  type Params = {
    addressesFetched: boolean
    walletAddresses: Array<{ address: string }>
    userNodes$: Rx.Observable<string[]>
    nodeInfos$: Rx.Observable<unknown>
  }
  const protocols = [
    [
      'THOR',
      (p: Params) =>
        useThorNodeInfos({
          addressesFetched: p.addressesFetched,
          thorWalletAddresses: p.walletAddresses as never,
          userNodes$: p.userNodes$,
          getNodeInfosThor$: p.nodeInfos$ as never
        })
    ],
    [
      'MAYA',
      (p: Params) =>
        useMayaNodeInfos({
          addressesFetched: p.addressesFetched,
          mayaWalletAddresses: p.walletAddresses as never,
          userNodes$: p.userNodes$,
          getNodeInfosMaya$: p.nodeInfos$ as never
        })
    ]
  ] as const

  const params: Params = {
    addressesFetched: true,
    walletAddresses: [{ address: 'wallet-1' }],
    userNodes$: Rx.of(['node-a']),
    nodeInfos$: Rx.of(RD.success(nodes))
  }

  it.each(protocols)('%s: keeps stored nodes and bonded nodes, matching addresses case-insensitively', (_, hook) => {
    const { result, unmount } = renderHook((): RD.RemoteData<Error, unknown> => hook(params))
    expect(RD.isSuccess(result.current)).toBe(true)
    const infos = (result.current as RD.RemoteSuccess<Array<Record<string, unknown>>>).value
    expect(
      infos.map(({ address, isUserStoredNodeAddress, isUserBondProvider }) => ({
        address,
        isUserStoredNodeAddress,
        isUserBondProvider
      }))
    ).toEqual([
      { address: 'NODE-A', isUserStoredNodeAddress: true, isUserBondProvider: false },
      { address: 'node-b', isUserStoredNodeAddress: false, isUserBondProvider: true }
    ])
    unmount()
  })

  it.each(protocols)('%s: stays initial until addresses are fetched', (_, hook) => {
    const { result, unmount } = renderHook(() => hook({ ...params, addressesFetched: false }))
    expect(result.current).toEqual(RD.initial)
    unmount()
  })
})

describe('useRunePoolProviders / useCacaoPoolProviders', () => {
  const protocols = [
    ['THOR', useRunePoolProviders, 'THOR'],
    ['MAYA', useCacaoPoolProviders, 'MAYA']
  ] as const

  const userChains$ = Rx.of(['BTC', 'THOR', 'MAYA'])
  const walletAddress = (chain: string, type: string) =>
    O.some({ address: `${type}-${chain}`, type, chain, walletAccount: 0, walletIndex: 0, hdMode: 'default' })
  const provider = (address: string, walletType: string, deposit: number) =>
    Rx.of(RD.success({ address, walletType, depositAmount: baseAmount(deposit) }))

  it.each(protocols)(
    '%s: loads providers for its own chain only, keyed by address and wallet type',
    (_, hook, chain) => {
      const addressByChain$ = vi.fn((c: string) => Rx.of(walletAddress(c, 'keystore')))
      const getLedgerAddress$ = vi.fn((_chain: string) => Rx.of(O.none))
      const getProvider$ = vi.fn((address: string, type: string) => provider(address, type, 100))
      const { result, unmount } = renderHook(() =>
        (hook as (...args: unknown[]) => Record<string, unknown>)(
          userChains$,
          addressByChain$,
          getLedgerAddress$,
          getProvider$
        )
      )
      expect(addressByChain$.mock.calls.map(([c]) => c)).toEqual([chain])
      expect(getLedgerAddress$.mock.calls.map(([c]) => c)).toEqual([chain])
      expect(Object.keys(result.current)).toEqual([`keystore-${chain}.keystore`])
      unmount()
    }
  )

  it.each(protocols)('%s: leaves out providers with no deposit', (_, hook) => {
    const { result, unmount } = renderHook(() =>
      (hook as (...args: unknown[]) => Record<string, unknown>)(
        userChains$,
        (c: string) => Rx.of(walletAddress(c, 'keystore')),
        () => Rx.of(O.none),
        (address: string, type: string) => provider(address, type, 0)
      )
    )
    expect(result.current).toEqual({})
    unmount()
  })

  it.each(protocols)('%s: disabled, it loads nothing', (_, hook) => {
    const addressByChain$ = vi.fn((c: string) => Rx.of(walletAddress(c, 'keystore')))
    const { result, unmount } = renderHook(() =>
      (hook as (...args: unknown[]) => Record<string, unknown>)(
        userChains$,
        addressByChain$,
        () => Rx.of(O.none),
        () => provider('x', 'keystore', 1),
        false
      )
    )
    expect(result.current).toEqual({})
    expect(addressByChain$).not.toHaveBeenCalled()
    unmount()
  })
})

describe('useMidgardHistoryActions / useMayaMidgardHistoryActions', () => {
  const protocols = [
    [
      'THOR',
      useMidgardHistoryActions,
      (getActions$: unknown) => (ctx.midgard = { service: { actions: { getActions$ } } })
    ],
    [
      'MAYA',
      useMayaMidgardHistoryActions,
      (getActions$: unknown) => (ctx.midgardMaya = { service: { actions: { getActions$ } } })
    ]
  ] as const

  const page = { total: 1, actions: [] }

  it.each(protocols)('%s: loads page 0, then follows setPage, setFilter and setAddress', (_, hook, setup) => {
    vi.useFakeTimers()
    const getActions$ = vi.fn(() => Rx.of(RD.success(page)))
    setup(getActions$)
    const { result, unmount } = renderHook(() => hook(10))
    act(() => vi.advanceTimersByTime(500))
    expect(getActions$).toHaveBeenLastCalledWith({ page: 0, itemsPerPage: 10 })
    expect(result.current.historyPage).toEqual(RD.success(page))
    expect(result.current.loading).toBe(false)

    act(() => result.current.setPage(3))
    expect(getActions$).toHaveBeenLastCalledWith({ page: 2, itemsPerPage: 10 })

    act(() => result.current.setFilter('SWAP'))
    expect(getActions$).toHaveBeenLastCalledWith({ page: 0, itemsPerPage: 10, type: 'SWAP' })

    act(() => result.current.setAddress({ address: 'addr-1' } as never))
    expect(getActions$).toHaveBeenLastCalledWith({ page: 0, itemsPerPage: 10, type: 'SWAP', addresses: ['addr-1'] })
    expect(result.current.prevHistoryPage).toEqual(O.some(page))
    unmount()
  })
})
