import { ARBChain } from '@xchainjs/xchain-arbitrum'
import { AVAXChain } from '@xchainjs/xchain-avax'
import { BASEChain } from '@xchainjs/xchain-base'
import { BCHChain } from '@xchainjs/xchain-bitcoincash'
import { BSCChain } from '@xchainjs/xchain-bsc'
import { ADAChain } from '@xchainjs/xchain-cardano'
import { Network, RootDerivationPaths } from '@xchainjs/xchain-client'
import { ETHChain } from '@xchainjs/xchain-ethereum'

import { XRPChain } from '@xchainjs/xchain-ripple'
import { SOLChain } from '@xchainjs/xchain-solana'

import { TRONChain } from '@xchainjs/xchain-tron'
import { Chain } from '@xchainjs/xchain-util'

import { getDerivationPath as getEvmDerivationPath } from '../evm/ledger'
import { EvmHDMode } from '../evm/types'
import { UtxoHDMode } from '../utxo/types'
import { HDMode, KeystoreChainHDSettings, WalletType } from '../wallet/types'
import {
  THORChain,
  MAYAChain,
  GAIAChain,
  BTCChain,
  DASHChain,
  DOGEChain,
  LTCChain,
  ZECChain,
  NEARChain,
  SUIChain
} from './chainIds'

export type ChainDerivationInfo = {
  path: string
  description: string
}

/**
 * Get derivation path information for any supported chain.
 *
 * Source of truth for the path an address is derived from. Keystore chains with HD
 * settings get their client `rootDerivationPaths` from it (`getKeystoreDerivation`).
 * XRP / TRON / GAIA / SUI / SOL / NEAR / ADA keystore clients use library defaults, so
 * their cases mirror the xchainjs client derivation — pinned in `derivationPath.test.ts`.
 * SUI / SOL / NEAR / ADA have a single index slot, so `account` is ignored for them.
 *
 * `walletType` matters where keystore and Ledger derive differently (SOL).
 */
export const getChainDerivationPath = (
  chain: Chain,
  account: number,
  index: number,
  network: Network = Network.Mainnet,
  hdMode?: HDMode,
  walletType: WalletType = WalletType.Keystore
): ChainDerivationInfo => {
  const coinType = network === Network.Testnet ? "1'" : "0'"

  switch (chain) {
    // Bitcoin family (UTXO chains with multiple derivation options)
    case BTCChain: {
      const utxoMode = (hdMode as UtxoHDMode) || 'p2wpkh'
      switch (utxoMode) {
        case 'p2wpkh':
          return {
            path: `m/84'/${coinType}/${account}'/0/${index}`,
            description: `Native Segwit P2WPKH (m/84'/${coinType}/${account}'/0/${index})`
          }
        case 'p2tr':
          return {
            path: `m/86'/${coinType}/${account}'/0/${index}`,
            description: `Taproot P2TR (m/86'/${coinType}/${account}'/0/${index})`
          }
        default:
          return {
            path: `m/84'/${coinType}/${account}'/0/${index}`,
            description: `Native Segwit P2WPKH (m/84'/${coinType}/${account}'/0/${index})`
          }
      }
    }

    // Other UTXO chains - they typically use P2WPKH derivation
    case BCHChain:
      return {
        path: `m/44'/145'/${account}'/0/${index}`,
        description: `BIP44 (m/44'/145'/${account}'/0/${index})`
      }
    case LTCChain:
      return {
        path: `m/84'/2'/${account}'/0/${index}`,
        description: `P2WPKH (m/84'/2'/${account}'/0/${index})`
      }
    case DASHChain:
      return {
        path: `m/44'/5'/${account}'/0/${index}`,
        description: `BIP44 (m/44'/5'/${account}'/0/${index})`
      }
    case DOGEChain:
      return {
        path: `m/44'/3'/${account}'/0/${index}`,
        description: `BIP44 (m/44'/3'/${account}'/0/${index})`
      }

    // Ethereum family (EVM chains with multiple derivation modes)
    case ETHChain:
    case BSCChain:
    case AVAXChain:
    case ARBChain:
    case BASEChain: {
      // Map any non-EVM hdMode (incl. the generic 'default') to 'ledgerlive',
      // whose account-0 path (m/44'/60'/0'/0/) matches the historical EVM default.
      const evmModes: EvmHDMode[] = ['legacy', 'ledgerlive', 'metamask']
      const evmMode: EvmHDMode = evmModes.includes(hdMode as EvmHDMode) ? (hdMode as EvmHDMode) : 'ledgerlive'
      const basePath = getEvmDerivationPath(account, evmMode)
      const description = `${evmMode.toUpperCase()} (${basePath}${index})`
      return {
        path: `${basePath}${index}`,
        description
      }
    }

    // Cosmos family
    case GAIAChain:
      return {
        path: `m/44'/118'/${account}'/0/${index}`,
        description: `Cosmos (m/44'/118'/${account}'/0/${index})`
      }
    case THORChain:
      return {
        path: `m/44'/931'/${account}'/0/${index}`,
        description: `THORChain (m/44'/931'/${account}'/0/${index})`
      }
    case MAYAChain:
      return {
        path: `m/44'/931'/${account}'/0/${index}`,
        description: `MAYAChain (m/44'/931'/${account}'/0/${index})`
      }

    // Other chains with standard BIP44 derivation
    // xchain-cardano: account key m/1852'/1815'/{index}' (hardcoded); payment key …/0/0
    case ADAChain:
      return {
        path: `m/1852'/1815'/${index}'/0/0`,
        description: `Cardano (m/1852'/1815'/${index}'/0/0)`
      }
    case XRPChain:
      return {
        path: `m/44'/144'/${account}'/0/${index}`,
        description: `Ripple (m/44'/144'/${account}'/0/${index})`
      }
    // Keystore: xchain-solana derives `m/44'/501'/{index}'`.
    // Ledger: main passes `m/44'/501'/{account}'/0/` and the client appends a hardened index.
    case SOLChain:
      return walletType === WalletType.Ledger
        ? {
            path: `m/44'/501'/${account}'/0/${index}'`,
            description: `Solana (m/44'/501'/${account}'/0/${index}')`
          }
        : {
            path: `m/44'/501'/${index}'`,
            description: `Solana (m/44'/501'/${index}')`
          }
    // xchain-sui
    case SUIChain:
      return {
        path: `m/44'/784'/${index}'/0'`,
        description: `Sui (m/44'/784'/${index}'/0')`
      }
    // xchain-near
    case NEARChain:
      return {
        path: `m/44'/397'/${index}'`,
        description: `NEAR (m/44'/397'/${index}')`
      }
    case ZECChain:
      return {
        path: `m/44'/133'/${account}'/0/${index}`,
        description: `Zcash (m/44'/133'/${account}'/0/${index})`
      }
    case TRONChain:
      return {
        path: `m/44'/195'/${account}'/0/${index}`,
        description: `TRON (m/44'/195'/${account}'/0/${index})`
      }

    default:
      return {
        path: `m/44'/0'/${account}'/0/${index}`,
        description: `Default BIP44 (m/44'/0'/${account}'/0/${index})`
      }
  }
}

/**
 * Split a full BIP32 path into its rootDerivationPath prefix (ending in `/`) and
 * the trailing address index. e.g. `m/44'/931'/0'/0/5` → `{ prefix: "m/44'/931'/0'/0/", index: 5 }`.
 * Hardened final segments (`…/9'`) are rejected — xchain clients take a non-hardened walletIndex.
 */
const splitPathPrefixIndex = (fullPath: string): { prefix: string; index: number } => {
  const trimmed = fullPath.trim()
  const lastSlash = trimmed.lastIndexOf('/')
  const prefix = trimmed.slice(0, lastSlash + 1)
  const lastSeg = trimmed.slice(lastSlash + 1)
  if (lastSeg.endsWith("'")) {
    throw new Error(`Hardened final path segment is not supported: ${lastSeg}`)
  }
  const index = Number(lastSeg) || 0
  return { prefix, index }
}

/**
 * Convert a keystore HD selection into what an xchainjs client needs:
 * `rootDerivationPaths` (the per-network path prefix the client derives from) and
 * the `walletIndex` to pass to `getAddressAsync` / signing.
 *
 * When `customPath` is set it wins — the client derives from its prefix at its
 * trailing index. Otherwise the standard per-network path from
 * `getChainDerivationPath` is used (so testnet coin-type `1'` is honored).
 */
export const getKeystoreDerivation = (
  chain: Chain,
  settings: KeystoreChainHDSettings
): { rootDerivationPaths: RootDerivationPaths; walletIndex: number } => {
  const custom = settings.customPath?.trim()
  if (custom && custom.length > 0) {
    const { prefix, index } = splitPathPrefixIndex(custom)
    return {
      rootDerivationPaths: { [Network.Mainnet]: prefix, [Network.Testnet]: prefix, [Network.Stagenet]: prefix },
      walletIndex: index
    }
  }
  const prefixFor = (network: Network): string =>
    splitPathPrefixIndex(getChainDerivationPath(chain, settings.account, settings.index, network, settings.hdMode).path)
      .prefix
  return {
    rootDerivationPaths: {
      [Network.Mainnet]: prefixFor(Network.Mainnet),
      [Network.Testnet]: prefixFor(Network.Testnet),
      [Network.Stagenet]: prefixFor(Network.Stagenet)
    },
    walletIndex: settings.index
  }
}

/**
 * Check if a chain supports multiple derivation path options
 */
export const chainSupportsMultipleDerivationPaths = (chain: Chain): boolean => {
  switch (chain) {
    case BTCChain: // Bitcoin supports P2WPKH and P2TR
    case ETHChain:
    case BSCChain:
    case AVAXChain:
    case ARBChain:
    case BASEChain: // EVM chains support legacy, ledgerlive, metamask
      return true
    default:
      return false
  }
}

/**
 * Get available derivation path options for chains that support multiple paths
 */
export const getChainDerivationOptions = (
  chain: Chain,
  account: number,
  index: number,
  network: Network = Network.Mainnet
): ChainDerivationInfo[] => {
  switch (chain) {
    case BTCChain:
      return [
        getChainDerivationPath(chain, account, index, network, 'p2wpkh'),
        getChainDerivationPath(chain, account, index, network, 'p2tr')
      ]
    case ETHChain:
    case BSCChain:
    case AVAXChain:
    case ARBChain:
    case BASEChain:
      return [
        getChainDerivationPath(chain, account, index, network, 'ledgerlive'),
        getChainDerivationPath(chain, account, index, network, 'legacy'),
        getChainDerivationPath(chain, account, index, network, 'metamask')
      ]
    default:
      return [getChainDerivationPath(chain, account, index, network)]
  }
}
