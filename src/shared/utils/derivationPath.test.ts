import { BTCChain } from '@xchainjs/xchain-bitcoin'
import { ADAChain, Client as AdaClient, defaultAdaParams } from '@xchainjs/xchain-cardano'
import { Network, RootDerivationPaths } from '@xchainjs/xchain-client'
import {
  Client as CosmosClient,
  ClientLedger as CosmosClientLedger,
  defaultClientConfig as defaultCosmosParams
} from '@xchainjs/xchain-cosmos'
import { ETHChain } from '@xchainjs/xchain-ethereum'
import { Client as NearClient, NEARChain, defaultNearParams } from '@xchainjs/xchain-near'
import {
  Client as XrpClient,
  ClientLedger as XrpClientLedger,
  XRPChain,
  defaultXRPParams
} from '@xchainjs/xchain-ripple'
import {
  Client as SolClient,
  ClientLedger as SolClientLedger,
  SOLChain,
  defaultSolanaParams
} from '@xchainjs/xchain-solana'
import { Client as SuiClient, SUIChain, defaultSuiParams } from '@xchainjs/xchain-sui'
import {
  Client as TronClient,
  ClientLedger as TronClientLedger,
  TRONChain,
  defaultTRONParams
} from '@xchainjs/xchain-tron'
import { Chain } from '@xchainjs/xchain-util'

import { getDerivationPaths as getCosmosLedgerPaths } from '../../main/api/ledger/cosmos/common'
import { getDerivationPaths as getXrpLedgerPaths } from '../../main/api/ledger/ripple/common'
import { getDerivationPaths as getSolLedgerPaths } from '../../main/api/ledger/solana/common'
import { getDerivationPaths as getTronLedgerPaths } from '../../main/api/ledger/tron/common'
import { WalletType } from '../wallet/types'
import { GAIAChain, THORChain } from './chainIds'
import { getChainDerivationPath, getKeystoreDerivation } from './derivationPath'

describe('shared/utils/derivationPath — getKeystoreDerivation', () => {
  it('THOR default account/index → standard prefix + index 0', () => {
    const { rootDerivationPaths, walletIndex } = getKeystoreDerivation(THORChain, {
      hdMode: 'default',
      account: 0,
      index: 0
    })
    expect(rootDerivationPaths[Network.Mainnet]).toBe("m/44'/931'/0'/0/")
    expect(walletIndex).toBe(0)
  })

  it('THOR account 2 / index 5 → account in prefix, index returned', () => {
    const { rootDerivationPaths, walletIndex } = getKeystoreDerivation(THORChain, {
      hdMode: 'default',
      account: 2,
      index: 5
    })
    expect(rootDerivationPaths[Network.Mainnet]).toBe("m/44'/931'/2'/0/")
    expect(walletIndex).toBe(5)
  })

  it('ETH metamask mode → shared-account prefix', () => {
    const { rootDerivationPaths } = getKeystoreDerivation(ETHChain, { hdMode: 'metamask', account: 3, index: 1 })
    // metamask uses a fixed account segment (m/44'/60'/0'/0/)
    expect(rootDerivationPaths[Network.Mainnet]).toBe("m/44'/60'/0'/0/")
  })

  it('ETH ledgerlive mode → account varies in the path', () => {
    const { rootDerivationPaths } = getKeystoreDerivation(ETHChain, { hdMode: 'ledgerlive', account: 3, index: 1 })
    expect(rootDerivationPaths[Network.Mainnet]).toBe("m/44'/60'/3'/0/")
  })

  it('BTC testnet honors coin-type 1', () => {
    const { rootDerivationPaths } = getKeystoreDerivation(BTCChain, { hdMode: 'p2wpkh', account: 0, index: 0 })
    expect(rootDerivationPaths[Network.Testnet]).toBe("m/84'/1'/0'/0/")
    expect(rootDerivationPaths[Network.Mainnet]).toBe("m/84'/0'/0'/0/")
  })

  it('customPath wins: prefix + trailing index extracted', () => {
    const { rootDerivationPaths, walletIndex } = getKeystoreDerivation(ETHChain, {
      hdMode: 'default',
      account: 0,
      index: 0,
      customPath: "m/44'/60'/7'/0/9"
    })
    expect(rootDerivationPaths[Network.Mainnet]).toBe("m/44'/60'/7'/0/")
    expect(walletIndex).toBe(9)
  })

  it('rejects custom paths with a hardened final segment', () => {
    expect(() =>
      getKeystoreDerivation(ETHChain, {
        hdMode: 'default',
        account: 0,
        index: 0,
        customPath: "m/44'/60'/0'/0/9'"
      })
    ).toThrow(/Hardened final path segment/)
  })
})

/**
 * Ledger labels (`getChainDerivationPath`) must match what main's Ledger client
 * derives: main passes `getDerivationPaths(account)` as `rootDerivationPaths`
 * and the Ledger client appends the index via `getFullDerivationPath`.
 * The transport is a stub — only path building is exercised, no device I/O.
 */
describe('shared/utils/derivationPath — Ledger labels match main ledger derivation', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const transport = { decorateAppAPIMethods: () => undefined } as any
  const cases: Array<
    [Chain, (account: number, network: Network) => RootDerivationPaths, (r: RootDerivationPaths) => unknown]
  > = [
    [
      SOLChain,
      getSolLedgerPaths,
      (r) => new SolClientLedger({ ...defaultSolanaParams, transport, rootDerivationPaths: r })
    ],
    [
      XRPChain,
      getXrpLedgerPaths,
      (r) => new XrpClientLedger({ ...defaultXRPParams, transport, rootDerivationPaths: r })
    ],
    [
      TRONChain,
      getTronLedgerPaths,
      (r) => new TronClientLedger({ ...defaultTRONParams, transport, rootDerivationPaths: r })
    ],
    [
      GAIAChain,
      getCosmosLedgerPaths,
      (r) => new CosmosClientLedger({ ...defaultCosmosParams, transport, rootDerivationPaths: r })
    ]
  ]

  it.each(cases)('%s label equals the ledger client path', (chain, ledgerPaths, makeClient) => {
    for (const [account, index] of [
      [0, 0],
      [2, 5]
    ]) {
      // `getFullDerivationPath` is `protected` on most xchainjs clients
      const client = makeClient(ledgerPaths(account, Network.Mainnet)) as {
        getFullDerivationPath: (i: number) => string
      }
      expect(getChainDerivationPath(chain, account, index, Network.Mainnet, undefined, WalletType.Ledger).path).toBe(
        client.getFullDerivationPath(index)
      )
    }
  })
})

// `getFullDerivationPath` is `protected` on most xchainjs clients
type PathClient = { getFullDerivationPath: (i: number) => string }

/**
 * Keystore clients for these chains are built from library defaults (no `rootDerivationPaths`
 * from the app), so `getChainDerivationPath` must equal what the installed xchainjs client
 * derives — a library bump that moves a path fails here.
 */
describe('shared/utils/derivationPath — keystore paths match the xchainjs client', () => {
  const cases: Array<[Chain, () => unknown]> = [
    [SUIChain, () => new SuiClient({ ...defaultSuiParams })],
    [SOLChain, () => new SolClient({ ...defaultSolanaParams })],
    [NEARChain, () => new NearClient({ ...defaultNearParams })],
    [XRPChain, () => new XrpClient({ ...defaultXRPParams })],
    [TRONChain, () => new TronClient({ ...defaultTRONParams })],
    [GAIAChain, () => new CosmosClient({ ...defaultCosmosParams })]
  ]

  it.each(cases)('%s', (chain, makeClient) => {
    const client = makeClient() as PathClient
    for (const index of [0, 1, 7]) {
      expect(getChainDerivationPath(chain, 0, index).path).toBe(client.getFullDerivationPath(index))
    }
  })

  // xchain-cardano: `getFullDerivationPath` is the account key; addresses use payment key `…/0/0`
  it('ADA', () => {
    const client = new AdaClient({ ...defaultAdaParams }) as unknown as PathClient
    for (const index of [0, 1, 7]) {
      expect(getChainDerivationPath(ADAChain, 0, index).path).toBe(`${client.getFullDerivationPath(index)}/0/0`)
    }
  })

  it("SUI index 0 is m/44'/784'/0'/0' (user report: the page said m/44'/0'/0'/0/0)", () => {
    expect(getChainDerivationPath(SUIChain, 0, 0).path).toBe("m/44'/784'/0'/0'")
  })

  it('SOL keystore and Ledger differ', () => {
    expect(getChainDerivationPath(SOLChain, 2, 5).path).toBe("m/44'/501'/5'")
    expect(getChainDerivationPath(SOLChain, 2, 5, Network.Mainnet, undefined, WalletType.Ledger).path).toBe(
      "m/44'/501'/2'/0/5'"
    )
  })
})
