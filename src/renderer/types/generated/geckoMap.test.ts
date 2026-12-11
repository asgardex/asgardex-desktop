import { DEFAULT_ENABLED_CHAINS } from '../../../shared/utils/chain'
import { getChainAsset } from '../../helpers/chainHelper'
import { GECKO_MAP } from './geckoMap'

// The wallet's CoinGecko fallback (`AssetsView`) prices an asset only when its symbol is in `GECKO_MAP`:
// a native coin without a pool (SUI, NEAR) or with a halted pool otherwise shows no price at all.
describe('types/generated/geckoMap', () => {
  it.each(Object.keys(DEFAULT_ENABLED_CHAINS))('has a CoinGecko id for the native coin of %s', (chain) => {
    const symbol = getChainAsset(chain).symbol.toUpperCase()
    expect(GECKO_MAP[symbol], symbol).toBeTruthy()
  })
})
