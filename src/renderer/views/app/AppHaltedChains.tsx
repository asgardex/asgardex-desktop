import { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react'

import * as RD from '@devexperts/remote-data-ts'
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline'

import { Chain } from '@xchainjs/xchain-util'
import { function as FP, array as A, option as O } from 'fp-ts'
import { useIntl, IntlShape } from 'react-intl'
import { matchPath, useLocation } from 'react-router-dom'

import { chainToString, DEFAULT_ENABLED_CHAINS, isChainOfMaya, isChainOfThor } from '../../../shared/utils/chain'
import { THORChain } from '../../../shared/utils/chainIds'
import { NewsTicker } from '../../components/uielements/newsTicker'
import { getAssetFromNullableString } from '../../helpers/assetHelper'
import { unionChains } from '../../helpers/fp/array'
import * as poolsRoutes from '../../routes/pools'
import { getPoolDepositPauseMimirKey } from '../../services/thorchain/const'
import { MimirHalt } from '../../services/thorchain/types'
import { getSwapAlternativeLabels, isProtocolGloballyHalted, ResolvedProtocolData } from './AppHaltedChains.helpers'

export type HaltedProtocol = {
  haltedChainsRD: RD.RemoteData<Error, Chain[]>
  mimirHaltRD: RD.RemoteData<Error, MimirHalt>
  /**
   * Halts proven by fresh mimir alone (hook `confirmedMimirHalt`), shown while `mimirHaltRD` failed, e.g. because
   * the block height is unknown: a confirmed `HALTTRADING` / `HALT{CHAIN}CHAIN` must not be hidden behind "unknown".
   */
  confirmedMimirHalt?: MimirHalt
  protocol: Chain
  midgardStatusRD: RD.RemoteData<Error, boolean>
}

// On the pools overview the warning is rendered under the tabs, with the protocol-limit
// banner. Everywhere else it stays at the top of the page. One element, one place.
const HaltBannerSlotContext = createContext<JSX.Element | null>(null)

export const HaltBannerSlotProvider = HaltBannerSlotContext.Provider

export const useHaltBannerSlot = (): JSX.Element | null => useContext(HaltBannerSlotContext)

type HaltedChainsWarningProps = {
  protocols: HaltedProtocol[]
  /**
   * Protocol chosen on the pools overview (THOR, MAYA, or Chainflip).
   * Other pages ignore it and keep filtering by the chains in the URL.
   */
  poolProtocol?: string
}

type HaltedChainsState = {
  chain: Chain
  haltedChain: boolean
  haltedTrading: boolean
  pausedLP: boolean
  pausedLPDeposit: boolean
}

export type PageContext = {
  isSwapPage: boolean
  isPoolPage: boolean
  isDepositPage: boolean
  // Chains the user is actively engaging with on the current page.
  // When undefined the page is not asset-scoped and every relevant protocol surfaces.
  // When defined the alerts are filtered down to messages about these chains only.
  selectedChains?: Chain[]
  // Pools overview only: the protocol switch. Halt lines for the other protocol are hidden.
  // Chainflip has no THOR/MAYA halt lines, so both are hidden.
  poolProtocol?: string
}

// Placeholder while there is no mimir. NOT "no halt": see `mimirUnknown`
const EMPTY_MIMIR: MimirHalt = {
  HALTTHORCHAIN: false,
  haltGlobalTrading: false,
  pauseGlobalLp: false,
  haltStatusUnknown: false
} as MimirHalt

// Reverse the asset-string transform the swap route applies (handles synth + raw form)
// so we can recover a Chain to filter halt messages against.
const chainFromRouteAssetString = (raw?: string): O.Option<Chain> => {
  if (!raw) return O.none
  const decoded = decodeURIComponent(raw).replace('_synth_', '/')
  return FP.pipe(
    getAssetFromNullableString(decoded),
    O.map((asset) => asset.chain)
  )
}

/**
 * Classify the current route for halt / Midgard banners.
 *
 * Swap lives under `/pools/swap/...`, so a naive `includes('/pools')` check would
 * treat Swap as a pool/LP page and surface liquidity-only warnings there.
 */
export const getHaltPageContext = (pathname: string): PageContext => {
  const isPoolDetailPage = pathname.includes('/pools/detail')
  const isSwapPage = pathname.includes('/swap')
  const isDepositPage = pathname.includes('/deposit') || pathname.includes('/liquidity')
  // Pool overview only — never Swap, deposit, or pool-detail trading.
  const isPoolPage = pathname.includes('/pools') && !isPoolDetailPage && !isSwapPage && !isDepositPage

  // Pull chains out of the URL where the page has a concrete asset selection
  // so alerts can be filtered to the swap pair / pool asset instead of dumping
  // every halt every time.
  let selectedChains: Chain[] | undefined
  if (isSwapPage) {
    const swapMatch = matchPath(poolsRoutes.swap.template, pathname)
    const params = swapMatch?.params as { source?: string; target?: string } | undefined
    const chains = FP.pipe(
      [chainFromRouteAssetString(params?.source), chainFromRouteAssetString(params?.target)],
      A.compact
    )
    selectedChains = chains.length > 0 ? Array.from(new Set(chains)) : undefined
  } else if (isDepositPage) {
    const depositMatch = matchPath(poolsRoutes.deposit.template, pathname)
    const params = depositMatch?.params as { asset?: string } | undefined
    const chain = FP.pipe(chainFromRouteAssetString(params?.asset), O.toNullable)
    selectedChains = chain ? [chain] : undefined
  }

  return { isSwapPage, isPoolPage, isDepositPage, selectedChains }
}

// A globally halted protocol is only relevant to the user if at least one of their
// selected chains actually routes through that protocol. e.g. a ZEC→DASH swap on
// MAYA shouldn't surface a THOR-halt banner since THOR has no role in that pair.
const isProtocolRelevant = (protocol: Chain, selectedChains?: Chain[]): boolean => {
  if (!selectedChains || selectedChains.length === 0) return true
  if (protocol === THORChain) return selectedChains.some(isChainOfThor)
  return selectedChains.some(isChainOfMaya)
}

/**
 * Pools overview follows the protocol switch. Swap and deposit keep the chain filter.
 * With no pool protocol (callers that only classify the route) every protocol stays in scope.
 */
export const isHaltProtocolInScope = (protocol: Chain, page: PageContext): boolean => {
  if (page.isPoolPage && page.poolProtocol) return protocol === page.poolProtocol
  return isProtocolRelevant(protocol, page.selectedChains)
}

const buildGlobalHaltMessage = (
  resolvedProtocols: ResolvedProtocolData[],
  page: PageContext,
  intl: IntlShape
): string | undefined => {
  const halted = resolvedProtocols
    .filter(isProtocolGloballyHalted)
    .filter((p) => isHaltProtocolInScope(p.protocol, page))
  if (halted.length === 0) return undefined

  const haltedNames = halted.map((p) => p.protocol)
  // Only advertise routes that can actually serve this page's chains — never
  // "Maya still available" beside Maya per-chain trading halt lines.
  const alternativesList = intl.formatList(getSwapAlternativeLabels(resolvedProtocols, page.selectedChains), {
    type: 'disjunction'
  })

  // Use the THORChain-specific message only if THORChain is the only halted protocol and the full-chain halt is set
  const onlyThorchainFullyHalted =
    halted.length === 1 && halted[0].protocol === THORChain && halted[0].mimirHalt.HALTTHORCHAIN
  if (onlyThorchainFullyHalted) {
    return intl.formatMessage({ id: 'halt.thorchain' }, { alternatives: alternativesList })
  }

  return intl.formatMessage(
    { id: 'halt.trading' },
    { protocols: intl.formatList(haltedNames, { type: 'conjunction' }), alternatives: alternativesList }
  )
}

export const buildPerProtocolMessages = (
  { protocol, inboundHaltedChains, mimirHalt }: ResolvedProtocolData,
  page: PageContext,
  intl: IntlShape
): string[] => {
  const { isSwapPage, isPoolPage, isDepositPage, selectedChains } = page
  // Pools overview shows one protocol. Swap/deposit drop a protocol that cannot serve the pair.
  if (!isHaltProtocolInScope(protocol, page)) return []
  // Skip per-chain messages when the protocol is fully halted globally — covered by the global halt message
  if (isProtocolGloballyHalted({ protocol, inboundHaltedChains, mimirHalt, midgard: true })) return []

  const messages: string[] = []
  // When the page tells us which chains the user has selected, restrict messages
  // to those chains so the user only sees halts that affect their current swap/deposit.
  const isRelevant = (chain: Chain): boolean => !selectedChains || selectedChains.includes(chain)
  const haltedChainsState: HaltedChainsState[] = Object.keys(DEFAULT_ENABLED_CHAINS)
    .filter(isRelevant)
    .map((chain) => ({
      chain,
      haltedChain: mimirHalt[`HALT${chain}CHAIN`] || false,
      haltedTrading: mimirHalt[`HALT${chain}TRADING`] || false,
      pausedLP: mimirHalt[`PAUSELP${chain}`] || false,
      pausedLPDeposit: mimirHalt[getPoolDepositPauseMimirKey(chain) as keyof MimirHalt] || false
    }))

  // A full chain halt strictly implies a trading halt — keep these in one variable
  // so the trading-only message can exclude chains already mentioned in the broader
  // chain-halt message and avoid the redundant duplicate warning.
  const fullyHaltedChains = FP.pipe(
    haltedChainsState,
    A.filter(({ haltedChain }) => haltedChain),
    A.map(({ chain }) => chain),
    unionChains(inboundHaltedChains.filter(isRelevant))
  )

  if (isSwapPage || isPoolPage) {
    if (fullyHaltedChains.length === 1) {
      messages.push(intl.formatMessage({ id: 'halt.chain' }, { chain: fullyHaltedChains[0], dex: protocol }))
    } else if (fullyHaltedChains.length > 1) {
      messages.push(intl.formatMessage({ id: 'halt.chains' }, { chains: fullyHaltedChains.join(', '), protocol }))
    }
  }

  if (isSwapPage) {
    const haltedTradingChains = haltedChainsState
      .filter(({ haltedTrading }) => haltedTrading)
      .map(({ chain }) => chain)
      .filter((chain) => !fullyHaltedChains.includes(chain))
    if (haltedTradingChains.length > 0) {
      // Name the protocol; do not append "still available" alternatives (those belong
      // only on the global-halt message, and must not list this same protocol).
      messages.push(
        intl.formatMessage({ id: 'halt.chain.trading' }, { protocol, chains: haltedTradingChains.join(', ') })
      )
    }
  }

  if (isPoolPage || isDepositPage) {
    // The pool page already names fully halted chains in the chain-halt message above,
    // so leave them out of the LP lines there (same as the trading-only message).
    const pausedLPs = haltedChainsState
      .filter(({ pausedLP }) => pausedLP)
      .map(({ chain }) => chain)
      .filter((chain) => !isPoolPage || !fullyHaltedChains.includes(chain))
    const pausedLPsDeposits = haltedChainsState
      .filter(({ pausedLPDeposit }) => pausedLPDeposit)
      .map(({ chain }) => chain)
      .filter((chain) => !isPoolPage || !fullyHaltedChains.includes(chain))

    // Global LP pause covers every chain of this protocol, so per-chain LP lines would only repeat it
    if (mimirHalt.pauseGlobalLp) {
      messages.push(intl.formatMessage({ id: 'halt.chain.pauseall' }))
    } else {
      if (pausedLPs.length > 0) {
        messages.push(intl.formatMessage({ id: 'halt.chain.pause' }, { chains: pausedLPs.join(', ') }))
      }
      // A per-chain LP pause already covers deposits for that chain
      const depositOnlyPaused = pausedLPsDeposits.filter((chain) => !pausedLPs.includes(chain))
      if (depositOnlyPaused.length > 0) {
        messages.push(
          intl.formatMessage(
            { id: 'halt.chain.pauseDeposits' },
            { chains: depositOnlyPaused.join(', '), protocol: chainToString(protocol) }
          )
        )
      }
    }
  }

  return messages
}

const HaltedChainsWarning = ({ protocols, poolProtocol }: HaltedChainsWarningProps) => {
  const intl = useIntl()
  const location = useLocation()
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [hasRendered, setHasRendered] = useState(false)

  const pageContext: PageContext = useMemo(() => {
    const ctx = getHaltPageContext(location.pathname)
    // Only the pools overview is scoped by the protocol switch. A swap of a
    // THOR+MAYA pair still needs both, which the chain filter already handles.
    if (!ctx.isPoolPage || !poolProtocol) return ctx
    return { ...ctx, poolProtocol }
  }, [location.pathname, poolProtocol])

  const RENDER_DELAY_MS = 200
  useEffect(() => {
    const timer = setTimeout(() => setHasRendered(true), RENDER_DELAY_MS)
    return () => clearTimeout(timer)
  }, [])

  // Keep last successful values per protocol so refetch pending states don't clear warnings
  const lastSuccessRefs = useRef(
    new Map<Chain, { inboundHaltedChains: Chain[]; mimirHalt: MimirHalt; midgard: boolean }>()
  )

  const { resolvedProtocols, hasAnyData } = useMemo(() => {
    let hasData = false
    const resolved: ResolvedProtocolData[] = protocols.map(
      ({ protocol, haltedChainsRD, mimirHaltRD, confirmedMimirHalt, midgardStatusRD }) => {
        if (!RD.isInitial(haltedChainsRD) || !RD.isInitial(mimirHaltRD) || !RD.isInitial(midgardStatusRD)) {
          hasData = true
        }

        const prev = lastSuccessRefs.current.get(protocol) ?? {
          inboundHaltedChains: [] as Chain[],
          mimirHalt: EMPTY_MIMIR,
          midgard: false
        }

        if (RD.isSuccess(haltedChainsRD)) prev.inboundHaltedChains = haltedChainsRD.value
        if (RD.isSuccess(mimirHaltRD)) prev.mimirHalt = mimirHaltRD.value
        if (RD.isSuccess(midgardStatusRD)) prev.midgard = midgardStatusRD.value
        lastSuccessRefs.current.set(protocol, prev)

        return {
          protocol,
          inboundHaltedChains:
            RD.isSuccess(haltedChainsRD) || RD.isPending(haltedChainsRD) ? prev.inboundHaltedChains : [],
          // On failure only the halts proven by mimir alone are shown (`confirmedMimirHalt`, e.g. while the height is
          // unknown), or none (EMPTY_MIMIR) - that is NOT "no halt": `mimirUnknown` raises the "halt status unknown"
          // message and hides the protocol as alternative
          mimirHalt:
            RD.isSuccess(mimirHaltRD) || RD.isPending(mimirHaltRD)
              ? prev.mimirHalt
              : { ...(confirmedMimirHalt ?? EMPTY_MIMIR), haltStatusUnknown: false },
          // A failed `inbound_addresses` blocks deposits as well (see `resolveHaltState`), so it is unknown too
          mimirUnknown: RD.isFailure(mimirHaltRD) || RD.isFailure(haltedChainsRD),
          midgard: RD.isSuccess(midgardStatusRD) || RD.isPending(midgardStatusRD) ? prev.midgard : false
        }
      }
    )

    return { resolvedProtocols: resolved, hasAnyData: hasData }
  }, [protocols])

  const uniqueMessages = useMemo(() => {
    const seen = new Set<string>()
    const ordered: string[] = []
    const push = (msg: string) => {
      if (!seen.has(msg)) {
        seen.add(msg)
        ordered.push(msg)
      }
    }

    // Halt status could not be loaded: deposits stay blocked (fail closed). Swaps are not blocked
    // by an unknown status alone, the node quote decides (`resolveSwapHaltState`); known halts still block them.
    // Shown on every page, always first, so it is not lost behind other messages.
    // RUNE sends are blocked only by an unknown THORChain status (`isRuneSendDisabled` reads the THOR halt state),
    // so the RUNE wording is used only when THORChain is one of the unknown protocols.
    const unknownProtocols = resolvedProtocols
      .filter(({ mimirUnknown }) => mimirUnknown)
      .filter(({ protocol }) => isHaltProtocolInScope(protocol, pageContext))
      .map(({ protocol }) => protocol)
    if (unknownProtocols.length > 0) {
      push(
        intl.formatMessage(
          { id: unknownProtocols.includes(THORChain) ? 'halt.unknown' : 'halt.unknown.noRuneSends' },
          { protocols: intl.formatList(unknownProtocols, { type: 'conjunction' }) }
        )
      )
    }

    // One combined global-halt message (cross-protocol, with alternatives)
    if (pageContext.isSwapPage || pageContext.isPoolPage) {
      const globalMsg = buildGlobalHaltMessage(resolvedProtocols, pageContext, intl)
      if (globalMsg) push(globalMsg)
    }

    // Per-protocol chain/trading/LP messages (skipped for protocols already covered globally)
    for (const data of resolvedProtocols) {
      for (const msg of buildPerProtocolMessages(data, pageContext, intl)) push(msg)
    }

    // Midgard offline (per-protocol — protocol name is embedded so no dedup collision).
    // LP shares / add-liquidity depend on Midgard; Swap quotes still work via aggregator
    // fallbacks, so do not surface this on the Swap screen.
    // Filter to the protocol that actually serves one of the selected chains so a Maya
    // outage doesn't pop up while the user is depositing on a THOR-only pool (and vice versa).
    if (pageContext.isDepositPage || pageContext.isPoolPage) {
      for (const { protocol, midgard } of resolvedProtocols) {
        if (!midgard && isHaltProtocolInScope(protocol, pageContext)) {
          push(intl.formatMessage({ id: 'midgard.status.offline' }, { protocol }))
        }
      }
    }

    return ordered
  }, [resolvedProtocols, pageContext, intl])

  // A different set of alerts opens the ticker again (it collapses after one pass)
  const messagesKey = uniqueMessages.join('|')
  useEffect(() => {
    setIsCollapsed(false)
  }, [messagesKey])

  // Null, not an empty box: the pools slot uses :empty to collapse when neither banner has anything to say.
  if (!hasRendered || !hasAnyData || uniqueMessages.length === 0) {
    return null
  }

  if (isCollapsed) {
    return (
      <div
        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-warning0 bg-warning0/10 hover:bg-warning0/20"
        onClick={() => setIsCollapsed(false)}
        title="Warning - Click to expand">
        <ExclamationTriangleIcon className="h-6 w-6 text-warning0" />
      </div>
    )
  }

  // Plays once, then folds into the warning icon; clicking the icon plays it again.
  return (
    <NewsTicker
      key={messagesKey}
      messages={uniqueMessages}
      onDismiss={() => setIsCollapsed(true)}
      onComplete={() => setIsCollapsed(true)}
      badgeLabel="NETWORK"
    />
  )
}

export default HaltedChainsWarning
