import { ADAChain } from '@xchainjs/xchain-cardano'
import { Network } from '@xchainjs/xchain-client'
import { getTokenAddress } from '@xchainjs/xchain-evm'

import { NEARAsset } from '@xchainjs/xchain-near'
import { AssetXRP } from '@xchainjs/xchain-ripple'
import { SUIAsset } from '@xchainjs/xchain-sui'

import { validateAddress as validateTRONAddress } from '@xchainjs/xchain-tron'
import {
  Address,
  AnyAsset,
  assetAmount,
  AssetAmount,
  assetFromString,
  AssetType,
  baseAmount,
  BaseAmount,
  bn,
  Chain,
  isSecuredAsset,
  isSynthAsset,
  SecuredAsset,
  TokenAsset
} from '@xchainjs/xchain-util'
import BigNumber from 'bignumber.js'
import { array as A, function as FP, option as O } from 'fp-ts'

import {
  AssetATOM,
  AssetBCH,
  AssetBTC,
  AssetDOGE,
  AssetETH,
  AssetAVAX,
  AssetBSC,
  AssetLTC,
  AssetRuneNative,
  AssetCacao,
  AssetMaya,
  AssetBETH,
  ADAAsset,
  AssetARB,
  AssetAETH,
  AssetDASH,
  SOLAsset,
  AssetZEC,
  AssetTRX
} from '../../shared/utils/asset'
import { isSupportedChain } from '../../shared/utils/chain'
import { THORChain, CACAO_DECIMAL } from '../../shared/utils/chainIds'
import { AssetTGTERC20, DEFAULT_PRICE_ASSETS, USD_PRICE_ASSETS } from '../const'
import { EVMZeroAddress } from '../services/evm/const'
import { ARB_TOKEN_WHITELIST } from '../types/generated/mayachain/arberc20whitelist'
import { AVAX_TOKEN_WHITELIST } from '../types/generated/thorchain/avaxerc20whitelist'
import { BASE_TOKEN_WHITELIST } from '../types/generated/thorchain/baseerc20whitelist'
import { BSC_TOKEN_WHITELIST } from '../types/generated/thorchain/bscerc20whitelist'
import { ETH_TOKEN_WHITELIST } from '../types/generated/thorchain/etherc20whitelist'
import { TRON_TOKEN_WHITELIST } from '../types/generated/thorchain/trontrc20whitelist'
import { PricePoolAsset } from '../views/pools/Pools.types'
import { getEVMChecksumAddress } from './addressHelper'
import {
  getChainAsset,
  isBchChain,
  isBtcChain,
  isDashChain,
  isDogeChain,
  isEthChain,
  isLtcChain,
  isZecChain
} from './chainHelper'
import { isEvmChain, isEvmChainAsset } from './evmHelper'
import { eqAsset, eqString } from './fp/eq'
import { sequenceTOption } from './fpHelpers'

/**
 * Decimal for any asset handled by THORChain and provided by Midgard
 *
 * Note 1: THORChain will only ever treat assets to be `1e8`
 * Note 2: `THORCHAIN_DECIMAL` has to be used for pools/swap/liquidity only,
 * at wallet parts we will get information about decimal from agardex client libs
 * (eg. `asgardex-binance|bitcoin|ethereum` and others)
 *
 * */
export const THORCHAIN_DECIMAL = 8

/**
 * Checks whether an asset is an RuneNative asset
 */
export const isRuneNativeAsset = (asset: AnyAsset): boolean => eqAsset.equals(asset, AssetRuneNative)

/**
 * Checks whether an asset is an RUJI asset
 */
export const isRujiAsset = (asset: AnyAsset): boolean =>
  asset.chain === THORChain && asset.symbol.toUpperCase() === 'RUJI'

/**
 * Checks whether an asset is a Rune (native or non-native) asset
 */
export const isRuneAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetRuneNative.chain && asset.symbol.toUpperCase() === AssetRuneNative.symbol.toUpperCase()
/**
 * Checks whether an asset is a LTC asset
 */
export const isLtcAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetLTC.chain && asset.symbol.toUpperCase() === AssetLTC.symbol.toUpperCase()

/**
 * Checks whether an asset is a BCH asset
 */
export const isBchAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetBCH.chain && asset.symbol.toUpperCase() === AssetBCH.symbol.toUpperCase()

/**
 * Checks whether an asset is a Dash asset
 */
export const isDashAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetDASH.chain && asset.symbol.toUpperCase() === AssetDASH.symbol.toUpperCase()

/**
 * Checks whether an asset is a ZEC asset
 */
export const isZecAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetZEC.chain && asset.symbol.toUpperCase() === AssetZEC.symbol.toUpperCase()

/**
 * Checks whether an asset is a native | synth | trade Cacao asset
 */
export const isCacaoAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetCacao.chain && asset.symbol.toUpperCase() === AssetCacao.symbol.toUpperCase()

/**
 * Checks whether an asset is a native | synth | trade Maya asset
 */
export const isMayaAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetMaya.chain && asset.symbol.toUpperCase() === AssetMaya.symbol.toUpperCase()

/**
 * Checks whether an asset is a native | synth | trade BTC asset
 */
export const isBtcAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetBTC.chain && asset.symbol.toUpperCase() === AssetBTC.symbol.toUpperCase()
/**
 * Checks whether an asset is a native | synth | trade BTC asset
 */
export const isBtcSecuredAsset = (asset: SecuredAsset): boolean =>
  asset.chain === AssetBTC.chain && asset.symbol.toUpperCase() === AssetBTC.symbol.toUpperCase()

/**
 * Checks whether an asset is a native | synth | trade ETH asset
 */
export const isEthAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetETH.chain && asset.symbol.toUpperCase() === AssetETH.symbol.toUpperCase()

/**
 * Checks whether an asset is a native | synth | trade BETH asset
 */
export const isBASEAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetBETH.chain && asset.symbol.toUpperCase() === AssetBETH.symbol.toUpperCase()

/**
 * Checks whether an asset is an ARB asset
 */
export const isArbAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetARB.chain && asset.symbol.toUpperCase() === AssetARB.symbol.toUpperCase()

/**
 * Checks whether an asset is an ARB ETH asset
 */
export const isAethAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetAETH.chain && asset.symbol.toUpperCase() === AssetAETH.symbol.toUpperCase()

/**
 * Checks whether an asset is an AVAX asset
 */
export const isAvaxAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetAVAX.chain && asset.symbol.toUpperCase() === AssetAVAX.symbol.toUpperCase()

/**
 * Checks whether an asset is an AVAX asset
 */
export const isBaseAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetBETH.chain && asset.symbol.toUpperCase() === AssetBETH.symbol.toUpperCase()

/**
 * Checks whether an asset is an BSC asset
 */
export const isBscAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetBSC.chain && asset.symbol.toUpperCase() === AssetBSC.symbol.toUpperCase()

/**
 * Checks whether an asset is a DOGE asset
 */
export const isDogeAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetDOGE.chain && asset.symbol.toUpperCase() === AssetDOGE.symbol.toUpperCase()
/**
 * Checks whether an asset is a Ada asset
 */
export const isAdaAsset = (asset: AnyAsset): boolean =>
  asset.chain === ADAAsset.chain && asset.symbol.toUpperCase() === ADAAsset.symbol.toUpperCase()

/**
 * Checks whether an asset is a Ripple asset
 */
export const isXrpAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetXRP.chain && asset.symbol.toUpperCase() === AssetXRP.symbol.toUpperCase()

/**
 * Checks whether an asset is a Solana asset
 */
export const isSolAsset = (asset: AnyAsset): boolean =>
  asset.chain === SOLAsset.chain && asset.symbol.toUpperCase() === SOLAsset.symbol.toUpperCase()

/**
 * Checks whether an asset is a TRON asset
 */
export const isTrxAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetTRX.chain && asset.symbol.toUpperCase() === AssetTRX.symbol.toUpperCase()

export const isSuiAsset = (asset: AnyAsset): boolean =>
  asset.chain === SUIAsset.chain && asset.symbol.toUpperCase() === SUIAsset.symbol.toUpperCase()

export const isNearAsset = (asset: AnyAsset): boolean =>
  asset.chain === NEARAsset.chain && asset.symbol.toUpperCase() === NEARAsset.symbol.toUpperCase()

/**
 * Checks whether an asset is a ATOM asset
 */
export const isAtomAsset = (asset: AnyAsset): boolean =>
  asset.chain === AssetATOM.chain && asset.symbol.toUpperCase() === AssetATOM.symbol.toUpperCase()

/**
 * Check whether an asset is in a list
 */
export const assetInList =
  (asset: AnyAsset) =>
  (list: AnyAsset[]): boolean =>
    FP.pipe(
      list,
      A.findFirst((assetInList) => {
        return eqAsset.equals(assetInList, asset)
      }),
      O.isSome
    )

/**
 * Checks whether an ERC20 asset is white listed or not
 */
export const assetInERC20Whitelist = (asset: AnyAsset): boolean =>
  FP.pipe(
    ETH_TOKEN_WHITELIST,
    A.map(({ asset }) => asset),
    assetInList(asset)
  )

/**
 * Gets icon url from white list
 */
export const iconUrlInERC20Whitelist = (asset: AnyAsset): O.Option<string> =>
  FP.pipe(
    ETH_TOKEN_WHITELIST,
    A.findFirst(({ asset: assetInList }) => assetInList.symbol.toUpperCase() === asset.symbol.toUpperCase()),
    O.chain(({ iconUrl }) => iconUrl)
  )
/**
 * Checks whether an ERC20 asset is white listed or not
 */
const assetInARBERC20Whitelist = (asset: AnyAsset): boolean =>
  FP.pipe(
    ARB_TOKEN_WHITELIST,
    A.map(({ asset }) => asset),
    assetInList(asset)
  )

/**
 * Gets icon url from white list
 */
export const iconUrlInARBERC20Whitelist = (asset: AnyAsset): O.Option<string> =>
  FP.pipe(
    ARB_TOKEN_WHITELIST,
    A.findFirst(({ asset: assetInList }) => assetInList.symbol.toUpperCase() === asset.symbol.toUpperCase()),
    O.chain(({ iconUrl }) => iconUrl)
  )

/**
 * Checks whether an ERC20 asset is white listed or not
 */
const assetInAVAXERC20Whitelist = (asset: AnyAsset): boolean =>
  FP.pipe(
    AVAX_TOKEN_WHITELIST,
    A.map(({ asset }) => asset),
    assetInList(asset)
  )

/**
 * Gets icon url from white list
 */
export const iconUrlInAVAXERC20Whitelist = (asset: AnyAsset): O.Option<string> =>
  FP.pipe(
    AVAX_TOKEN_WHITELIST,
    A.findFirst(({ asset: assetInList }) => assetInList.symbol.toUpperCase() === asset.symbol.toUpperCase()),
    O.chain(({ iconUrl }) => iconUrl)
  )

/**
 * Checks whether an ERC20 asset is white listed or not
 */
const assetInBSCERC20Whitelist = (asset: AnyAsset): boolean =>
  FP.pipe(
    BSC_TOKEN_WHITELIST,
    A.map(({ asset }) => asset),
    assetInList(asset)
  )

/**
 * Gets icon url from white list
 */
export const iconUrlInBSCERC20Whitelist = (asset: AnyAsset): O.Option<string> =>
  FP.pipe(
    BSC_TOKEN_WHITELIST,
    A.findFirst(({ asset: assetInList }) => assetInList.symbol.toUpperCase() === asset.symbol.toUpperCase()),
    O.chain(({ iconUrl }) => iconUrl)
  )

/**
 * Gets icon url from white list
 */
export const iconUrlInBASEERC20Whitelist = (asset: AnyAsset): O.Option<string> =>
  FP.pipe(
    BASE_TOKEN_WHITELIST,
    A.findFirst(({ asset: assetInList }) => assetInList.symbol.toUpperCase() === asset.symbol.toUpperCase()),
    O.chain(({ iconUrl }) => iconUrl)
  )

/**
 * Checks whether a TRC20 asset is white listed or not
 */
const assetInTRONTRC20Whitelist = (asset: AnyAsset): boolean =>
  FP.pipe(
    TRON_TOKEN_WHITELIST,
    A.map(({ asset }) => asset),
    assetInList(asset)
  )

/**
 * Gets icon url from TRON TRC20 white list
 */
export const iconUrlInTRONTRC20Whitelist = (asset: AnyAsset): O.Option<string> =>
  FP.pipe(
    TRON_TOKEN_WHITELIST,
    A.findFirst(({ asset: assetInList }) => assetInList.symbol.toUpperCase() === asset.symbol.toUpperCase()),
    O.chain(({ iconUrl }) => iconUrl)
  )
/**
 * Checks whether ETH/ERC20 asset is whitelisted or not
 * based on following rules:
 * (1) Check on `mainnet` only
 * (2) Always accept ETH
 * (3) ERC20 asset needs to be listed in `ERC20Whitelist`
 */
export const validAssetForETH = (asset: AnyAsset /* ETH or ERC20 asset */, network: Network): boolean =>
  network !== Network.Mainnet /* (1) */ || isEthAsset(asset) /* (2) */ || assetInERC20Whitelist(asset)

/**
 * Checks whether ETH/ERC20 asset is whitelisted or not
 * based on following rules:
 * (1) Check on `mainnet` only
 * (2) Always accept ETH
 * (3) ERC20 asset needs to be listed in `ARBERC20Whitelist`
 */
export const validAssetForARB = (asset: AnyAsset /* ETH or ERC20 asset */, network: Network): boolean =>
  network !== Network.Mainnet /* (1) */ ||
  isArbAsset(asset) ||
  isAethAsset(asset) /* (2) */ ||
  assetInARBERC20Whitelist(asset)

/**
 * Checks whether AVAX/ERC20 asset is whitelisted or not
 * based on following rules:
 * (1) Check on `mainnet` only
 * (2) Always accept AVAX
 * (3) ERC20 asset needs to be listed in `AVAXERC20Whitelist`
 */
export const validAssetForAVAX = (asset: AnyAsset /* AVAX or ERC20 asset */, network: Network): boolean =>
  network !== Network.Mainnet /* (1) */ || isAvaxAsset(asset) /* (2) */ || assetInAVAXERC20Whitelist(asset)

/**
 * Checks whether BSC/ERC20 asset is whitelisted or not
 * based on following rules:
 * (1) Check on `mainnet` only
 * (2) Always accept BSC
 * (3) ERC20 asset needs to be listed in `ERC20Whitelist`
 * BSC-USD is corrupted. Temporary fix until xchainjs fixes the issue
 */
export const validAssetForBSC = (asset: AnyAsset /* BSC or ERC20 asset */, network: Network): boolean => {
  return network !== Network.Mainnet || isBscAsset(asset) || assetInBSCERC20Whitelist(asset) // Check additional conditions
}

/**
 * Checks whether TRX/TRC20 asset is whitelisted or not
 * based on following rules:
 * (1) Check on `mainnet` only
 * (2) Always accept TRX
 * (3) TRC20 asset needs to be listed in `TRONTRC20Whitelist`
 */
export const validAssetForTRON = (asset: AnyAsset /* TRX or TRC20 asset */, network: Network): boolean =>
  network !== Network.Mainnet /* (1) */ || isTrxAsset(asset) /* (2) */ || assetInTRONTRC20Whitelist(asset)

/**
 * Checks whether an ERC20 address is black listed or not
 */
const addressInList = (address: Address, list: TokenAsset[]): boolean => {
  const oChecksumAddress = getEVMChecksumAddress(address)
  return FP.pipe(
    list,
    A.findFirst(
      FP.flow(
        getEVMTokenAddress,
        (oAddressInList) => sequenceTOption(oAddressInList, oChecksumAddress),
        O.map(([itemAddress, checksumAddress]) => eqString.equals(itemAddress, checksumAddress)),
        O.getOrElse<boolean>(() => false)
      )
    ),
    O.isSome
  )
}

const erc20WhiteListAssetOnly = FP.pipe(
  ETH_TOKEN_WHITELIST,
  A.map(({ asset }) => asset)
)

const arbTokenWhiteListAssetOnly = FP.pipe(
  ARB_TOKEN_WHITELIST,
  A.map(({ asset }) => asset)
)

const avaxTokenWhiteListAssetOnly = FP.pipe(
  AVAX_TOKEN_WHITELIST,
  A.map(({ asset }) => asset)
)

const baseTokenWhiteListAssetOnly = FP.pipe(
  BASE_TOKEN_WHITELIST,
  A.map(({ asset }) => asset)
)
const bscTokenWhiteListAssetOnly = FP.pipe(
  BSC_TOKEN_WHITELIST,
  A.map(({ asset }) => asset)
)
const tronTokenWhiteListAssetOnly = FP.pipe(
  TRON_TOKEN_WHITELIST,
  A.map(({ asset }) => asset)
)
/**
 * Checks whether an ERC20 address is white listed or not
 */
export const addressInERC20Whitelist = (address: Address): boolean => addressInList(address, erc20WhiteListAssetOnly)

/**
 * Checks whether an ERC20 address is white listed or not
 */
export const addressInArbWhitelist = (address: Address): boolean => addressInList(address, arbTokenWhiteListAssetOnly)

/**
 * Checks whether an ERC20 address is white listed or not
 */
export const addressInAvaxWhitelist = (address: Address): boolean => addressInList(address, avaxTokenWhiteListAssetOnly)
/**
 * Checks whether an ERC20 address is white listed or not
 */
export const addressInBaseWhitelist = (address: Address): boolean => addressInList(address, baseTokenWhiteListAssetOnly)

/**
 * Checks whether an ERC20 address is white listed or not
 */
export const addressInBscWhitelist = (address: Address): boolean => addressInList(address, bscTokenWhiteListAssetOnly)

/**
 * Checks whether a TRC20 address is white listed or not
 */
export const addressInTRONTRC20Whitelist = (address: Address): boolean =>
  addressInTRONList(address, tronTokenWhiteListAssetOnly)

/**
 * Extracts TRON token address from asset symbol
 * TRON token symbols are in format: SYMBOL-ADDRESS (e.g., "USDT-TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t")
 */
const getTRONTokenAddress = (asset: TokenAsset): O.Option<Address> =>
  FP.pipe(O.fromNullable(getTokenAddress(asset)), O.filter(validateTRONAddress))

/**
 * TRON-specific address matching function
 * Uses Base58Check address validation instead of EVM checksumming
 */
const addressInTRONList = (address: Address, list: TokenAsset[]): boolean => {
  // Validate the input address is a valid TRON address
  if (!validateTRONAddress(address)) return false

  return FP.pipe(
    list,
    A.findFirst(
      FP.flow(
        getTRONTokenAddress,
        O.map((tokenAddress) => eqString.equals(tokenAddress, address)),
        O.getOrElse<boolean>(() => false)
      )
    ),
    O.isSome
  )
}

/**
 * Check whether an asset is TGT asset
 */
export const isTgtERC20Asset = (asset: AnyAsset): boolean => eqAsset.equals(asset, AssetTGTERC20)

/**
 * Get a token address as a checksummed address for EVM-compatible chains
 */
export const getEVMTokenAddress: (asset: TokenAsset) => O.Option<Address> = FP.flow(
  getTokenAddress,
  O.fromNullable,
  O.chain(getEVMChecksumAddress)
)

/**
 * Get token address as a checksum address for any EVM-compatible chain.
 * Returns `O.none` if the chain is not EVM-compatible.
 */
export const getEVMTokenAddressForChain = (sourceChain: Chain, asset: TokenAsset): O.Option<Address> =>
  isEvmChain(sourceChain) ? getEVMTokenAddress(asset) : O.none

/**
 * Get address (as check sum address) from an ETH or ETH token asset
 */
export const getEVMAssetAddress = (asset: AnyAsset): O.Option<Address> =>
  isEvmChainAsset(asset) ? O.some(EVMZeroAddress) : getEVMTokenAddress(asset as TokenAsset)

/**
 * Check whether an asset is an ERC20 asset
 */
export const isEVMTokenAsset: (asset: TokenAsset) => boolean = FP.flow(getEVMTokenAddress, O.isSome)

// Type guard for `PricePoolAsset`
export const isPricePoolAsset = (asset: AnyAsset): asset is PricePoolAsset =>
  // all of PoolAsset except BSC.BNB -> see `PricePoolAsset`
  [...DEFAULT_PRICE_ASSETS, ...USD_PRICE_ASSETS].includes(asset)

// How should this work for synths tobefixed
export const isChainAsset = (asset: AnyAsset): boolean =>
  isSupportedChain(asset.chain) && eqAsset.equals(asset, getChainAsset(asset.chain))

/**
 * Chain id to print with a ticker. Undefined when it repeats the ticker, as with BTC and ETH.
 * RUNE on THOR and tokens such as USDT on ETH still return the chain id.
 */
export const distinctChainId = (asset: AnyAsset): string | undefined =>
  asset.chain.toUpperCase() === asset.ticker.toUpperCase() ? undefined : asset.chain

/**
 * Chain id for a label that already shows a synth or secured pill.
 * Those types keep the pill and drop the chain line.
 */
export const assetChainQualifier = (asset: AnyAsset): string | undefined =>
  isSynthAsset(asset) || isSecuredAsset(asset) ? undefined : distinctChainId(asset)

/** Compact name for a progress row. "BTC" when the chain repeats the ticker, otherwise "ETH.USDT". */
export const assetChainTicker = (asset: AnyAsset): string => {
  const chain = distinctChainId(asset)
  return chain ? `${chain}.${asset.ticker}` : asset.ticker
}

export const isUSDAsset = ({ ticker }: AnyAsset): boolean =>
  ticker.includes('USD') || ticker.includes('UST') || ticker.includes('DAI') || ticker.includes('usdt')

export const isUtxoAssetChain = ({ chain }: AnyAsset) =>
  isBtcChain(chain) ||
  isBchChain(chain) ||
  isLtcChain(chain) ||
  isDogeChain(chain) ||
  isDashChain(chain) ||
  isZecChain(chain)

/** Chains that support transferMax (sendKeystoreMaxTx): UTXO clients + Cardano. */
export const isMaxSweepAsset = (asset: AnyAsset): boolean => isUtxoAssetChain(asset) || asset.chain === ADAChain

/**
 * Derives the new isSendMax value from a percent-slider change.
 * Returns `percents === 100` for chains that support transferMax (UTXO + Cardano).
 * Returns `undefined` for all other chains — callers should leave isSendMax unchanged.
 */
export const sendMaxFromPercent = (asset: AnyAsset, percents: number): boolean | undefined =>
  isMaxSweepAsset(asset) ? percents === 100 : undefined

/**
 * Whether a Max swap of `asset` through `protocol` sweeps the wallet (`transferMax`).
 * OneClick swaps exactly the quoted amount (EXACT_INPUT) and keeps any surplus, so it never sweeps:
 * it sends the quoted amount and the rest comes back as change. Chainflip and THOR / MAYA sweep.
 * Shared by the send (`useSwapExecution`) and the fee estimate (`Swap.tsx`) so the two cannot drift.
 */
export const isMaxSweepSwap = (asset: AnyAsset, protocol: string | undefined): boolean =>
  isMaxSweepAsset(asset) && protocol !== 'OneClick'

// Assuming you have an appropriate `isTokenAsset` predicate function
export const isTokenAsset = (asset: AnyAsset): asset is TokenAsset => asset.type === AssetType.TOKEN

/**
 * Update ETH token (ERC20) addresses to be based on checksum addresses
 * Other assets then ETH tokens (ERC20) won't be updated and will be returned w/o any changes
 */
export const updateEthChecksumAddress = (asset: AnyAsset): AnyAsset =>
  FP.pipe(
    asset,
    // ETH chain only
    O.fromPredicate(({ chain }) => isEthChain(chain)),
    // ETH asset only
    O.chain(O.fromPredicate(isTokenAsset)),
    // Get token address as checksum address
    O.chain(FP.flow(getTokenAddress, O.fromNullable)),
    // Update asset for using a checksum address
    O.map((address) => ({ ...asset, symbol: `${asset.ticker}-${address}` })),
    // Return same asset in case of no updates
    O.getOrElse(() => asset)
  )

/**
 * Helper to get Midgard assets properly
 */
export const midgardAssetFromString: (assetString: string) => O.Option<AnyAsset> = FP.flow(
  assetFromString,
  O.fromNullable,
  // FOR ETH tokens we need to update its addresses to have a valid check sum address
  // Because ERC20 assets from Midgard might start with 0X rather than 0x
  // And 0X isn't recognized as valid address in ethers lib
  O.map(updateEthChecksumAddress)
)

/**
 * Helper to convert decimal of asset amounts
 *
 * It can be used to convert Midgard/THORChain amounts,
 * which are always based on 1e8 decimal into any 1e(n) decimal
 *
 * Examples:
 * ETH.ETH: 1e8 -> 1e18
 * ETH.USDT: 1e8 -> 1e6
 *
 * @param amount BaseAmount to convert
 * @param decimal Target decimal
 */
export const convertBaseAmountDecimal = (amount: BaseAmount, decimal: number): BaseAmount => {
  const decimalDiff = decimal - amount.decimal

  // Use BN pow — `10 ** n` as a JS number loses precision for large n (e.g. NEAR 24).
  // Always keep BaseAmount integer (no fractional base units).
  const amountBN =
    decimalDiff < 0
      ? amount
          .amount()
          .dividedBy(bn(10).pow(-decimalDiff))
          // Never use `BigNumber`s with decimal within `BaseAmount`
          // that's why we need to set `decimalPlaces` to `0`
          // round down is needed to make sure amount of currency is still available
          // without that, `dividedBy` might round up and provide an currency amount which does not exist
          .decimalPlaces(0, BigNumber.ROUND_DOWN)
      : amount.amount().multipliedBy(bn(10).pow(decimalDiff)).decimalPlaces(0, BigNumber.ROUND_DOWN)
  return baseAmount(amountBN, decimal)
}

/**
 * Helper to convert a `BaseAmount`
 * into a `BaseAmount` with max. decimal of `1e8`.
 *
 * If decimal of `BaseAmount` is less than `1e8`, it will be unchanged.
 *
 * Examples:
 *
 * 1e12 -> 1e8
 * upTo1e8BaseAmount(baseAmount(123456789012, 12)) // baseAmount(12345678, 8)
 *
 * 1e6 -> 1e6
 * upTo1e8BaseAmount(baseAmount(123456, 6)) // baseAmount(123456, 6)
 */
export const max1e8BaseAmount = (amount: BaseAmount): BaseAmount =>
  amount.decimal <= THORCHAIN_DECIMAL ? amount : convertBaseAmountDecimal(amount, THORCHAIN_DECIMAL)

export const max1e10BaseAmount = (amount: BaseAmount): BaseAmount =>
  amount.decimal <= CACAO_DECIMAL ? amount : convertBaseAmountDecimal(amount, CACAO_DECIMAL)

/**
 * Helper to convert a `BaseAmount`
 * into `1e8` decimal based `BaseAmount`
 */
export const to1e8BaseAmount = (amount: BaseAmount): BaseAmount => convertBaseAmountDecimal(amount, THORCHAIN_DECIMAL)

/**
 * Helper to convert a `BaseAmount`
 * into `1e10` decimal based `BaseAmount`
 */
export const to1e10BaseAmount = (amount: BaseAmount): BaseAmount => convertBaseAmountDecimal(amount, CACAO_DECIMAL)

/**
 * Helper to convert a `AssetAmount`
 * into two sigfig `AssetAmount`
 */
export const getTwoSigfigAssetAmount = (amount: AssetAmount) => {
  const amountIntegerValue = amount.amount().integerValue(BigNumber.ROUND_DOWN)
  const precisionCount = amountIntegerValue.gt(0) ? amountIntegerValue.toString().length + 2 : 2
  return assetAmount(amount.amount().toPrecision(precisionCount))
}

/**
 * Creates an asset from `nullable` string
 */
export const getAssetFromNullableString = (assetString?: string): O.Option<AnyAsset> =>
  FP.pipe(
    O.fromNullable(assetString),
    O.map((s: string) => {
      if (s.split('-').length === 3) {
        // for secured assets
        const [chain, symbol] = s.split(/-(.*)/s)
        if (!chain || !symbol) return null

        // Extract the ticker from the symbol (first part before `-` if it exists)
        const ticker = symbol.split('-')[0]

        return { chain: chain.trim(), symbol: symbol.trim(), ticker: ticker.trim(), type: AssetType.SECURED }
      }

      return assetFromString(s)
    }),
    O.chain(O.fromNullable)
  )
