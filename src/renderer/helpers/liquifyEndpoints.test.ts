import { Network } from '@xchainjs/xchain-client'

import { liquifyAggregatorConfig } from './liquifyEndpoints'

describe('helpers/liquifyEndpoints liquifyAggregatorConfig', () => {
  // Liquify's MAYA hosts (api-maya / midgard-maya.liquify.com) hang without answering (2026-12-11): as primary,
  // every MAYA pools / quote request waited on them, so MAYA quotes stalled and the pool list stayed empty.
  it('queries the public MAYA nodes first and keeps Liquify as fallback', () => {
    const config = liquifyAggregatorConfig(Network.Mainnet)
    expect(config.mayanodeConfig?.mayanodeBaseUrls).toEqual([
      'https://mayanode.mayachain.info',
      'https://api-maya.liquify.com'
    ])
    expect(config.mayaMidgardConfig?.midgardBaseUrls).toEqual([
      'https://midgard.mayachain.info',
      'https://midgard-maya.liquify.com'
    ])
  })

  it('keeps the network defaults off mainnet', () => {
    expect(liquifyAggregatorConfig(Network.Stagenet)).toEqual({})
  })
})
