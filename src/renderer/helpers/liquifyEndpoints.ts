import { Network } from '@xchainjs/xchain-client'

import { THORNODE_API_BASE_URLS } from '../../shared/thorchain/const'

// Prefer the Liquify gateway for THORChain. The public `*.thorchain.network`
// hosts no longer resolve, so Midgard is Liquify only and THORNode is Liquify
// then the optional Asgardex-hosted node from VITE_ASGARDEX_THORNODE_API.
//
// MAYAChain stays on the public hosts first. `api-maya.liquify.com` and
// `midgard-maya.liquify.com` currently never answer, and the query client waits
// on the first URL with no timeout before trying the next. That wait blocks
// the whole aggregator quote.
//
// Mainnet only: stagenet/testnet keep the xchainjs network defaults.
export const LIQUIFY_THORNODE_URLS = THORNODE_API_BASE_URLS

const LIQUIFY_MIDGARD_URLS = ['https://gateway.liquify.com/chain/thorchain_midgard']
// MAYA: public nodes first, Liquify as fallback. Liquify's MAYA hosts hung without answering (2026-12-11), and the
// MAYA clients set no request timeout, so as primary they stalled every MAYA quote and left the pool list empty.
const LIQUIFY_MAYANODE_URLS = ['https://mayanode.mayachain.info', 'https://api-maya.liquify.com']
const LIQUIFY_MAYA_MIDGARD_URLS = ['https://midgard.mayachain.info', 'https://midgard-maya.liquify.com']

const API_RETRIES = 3

/**
 * Endpoint overrides for `@xchainjs/xchain-aggregator` — Liquify primary, public
 * node fallback — covering both the Thorchain (thornode + midgard) and Mayachain
 * (mayanode + maya midgard) protocols. Returns `{}` for non-mainnet networks so
 * the aggregator keeps its own network defaults.
 */
export const liquifyAggregatorConfig = (network: Network) =>
  network === Network.Mainnet
    ? {
        thornodeConfig: { apiRetries: API_RETRIES, thornodeBaseUrls: LIQUIFY_THORNODE_URLS },
        midgardConfig: { apiRetries: API_RETRIES, midgardBaseUrls: LIQUIFY_MIDGARD_URLS },
        mayanodeConfig: { apiRetries: API_RETRIES, mayanodeBaseUrls: LIQUIFY_MAYANODE_URLS },
        mayaMidgardConfig: { apiRetries: API_RETRIES, midgardBaseUrls: LIQUIFY_MAYA_MIDGARD_URLS }
      }
    : {}
