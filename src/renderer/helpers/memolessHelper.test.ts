import { AssetBTC } from '@xchainjs/xchain-bitcoin'
import { Network } from '@xchainjs/xchain-client'
import { AssetETH } from '@xchainjs/xchain-ethereum'
import { AssetTCY } from '@xchainjs/xchain-thorchain'
import { ReferenceMemoPreflightResponse, ReferenceMemoResponse, TxStatusResponse } from '@xchainjs/xchain-thornode'
import { AssetType, TokenAsset } from '@xchainjs/xchain-util'
import { either as E } from 'fp-ts'

import { AssetRuneNative } from '../../shared/utils/asset'
import { MemolessAsset, MemolessRegistration } from '../services/thorchain/memoless'
import {
  assetAmountToThorBase,
  getSwapMemoLimit,
  isBankSendDisabled,
  isMemoForDestination,
  isActiveVaultAddress,
  isMemolessEligible,
  getMemolessReferenceLength,
  getMemolessSwapOutcome,
  isMemolessHalted,
  isShownDeposit,
  isMemolessSourceAsset,
  verifyMemolessRegistration
} from './memolessHelper'
import { parseMimir } from './mimirLookup'

const memolessAssets: MemolessAsset[] = [
  { asset: 'THOR.RUNE', decimals: 8, status: 'Available', isToken: false },
  { asset: 'THOR.TCY', decimals: 8, status: 'Available', isToken: false },
  { asset: 'BTC.BTC', decimals: 8, status: 'Available', isToken: false },
  { asset: 'ETH.ETH', decimals: 8, status: 'Unavailable', isToken: false }
]

const AssetUSDT: TokenAsset = {
  chain: 'ETH',
  symbol: 'USDT-0XDAC17F958D2EE523A2206206994597C13D831EC7',
  ticker: 'USDT',
  type: AssetType.TOKEN
}

// A real mainnet registration (BTC → RUNE to the Asgardex address), as returned by the registrar
// and THORNode on 2026-11-23.
const MEMO = '=:r:thor1rr6rahhd4sy76a7rdxkjaen2q4k4pw2g06w7qp:2399157480/1/0:dx:30'
const registration: MemolessRegistration = {
  success: true,
  internal_api_id: 'e1403d8c374b7395615412c13293ab75',
  asset: 'BTC.BTC',
  memo: MEMO,
  reference: '23906',
  reference_length: 5,
  height: '28787658',
  registration_hash: 'E307BFEAA9C5EA80036D6C1D4BC78E4DA3A9F96F7D6B956FFF0C448ED2B66648',
  registered_by: 'thor1uszfy2dyd2rcjxxpy6wjuv450muljac6ssr70k',
  decimals: 8,
  minimum_amount_to_send: '0.00123906',
  suggested_in_asset_amount: '0.02023906'
}
const stored: ReferenceMemoResponse = {
  asset: 'BTC.BTC',
  memo: MEMO,
  reference: '23906',
  height: '28787658',
  registration_hash: registration.registration_hash,
  registered_by: registration.registered_by,
  used_by_txs: []
}
const check: ReferenceMemoPreflightResponse = {
  reference: '23906',
  available: false,
  can_register: false,
  expires_at: '28791258',
  usage_count: '0',
  max_use: '1',
  memo: MEMO
}
const params = {
  asset: 'BTC.BTC',
  memo: MEMO,
  requestedAmount: '0.02',
  registration,
  stored,
  check,
  lastHeight: 28787700,
  referenceLength: 5,
  amountPrecision: 3,
  sourceDecimals: 8
}

describe('helpers/memolessHelper', () => {
  describe('isMemolessHalted', () => {
    it('is not halted when unset or 0', () => {
      expect(isMemolessHalted({})).toBe(false)
      expect(isMemolessHalted({ HALTMEMOLESS: 0 })).toBe(false)
    })
    it('is halted for any value above 0 (a switch, not a block height)', () => {
      expect(isMemolessHalted({ HALTMEMOLESS: 1 })).toBe(true)
      expect(isMemolessHalted({ HALTMEMOLESS: 90 })).toBe(true)
      expect(isMemolessHalted({ HALTMEMOLESS: 99999999 })).toBe(true)
    })
    it('fails closed on a malformed value', () => {
      expect(isMemolessHalted({ HALTMEMOLESS: Number.NaN })).toBe(true)
      expect(isMemolessHalted(parseMimir({ HALTMEMOLESS: 'yes' }))).toBe(true)
    })
    it('reads the key in any casing', () => {
      expect(isMemolessHalted({ HaltMemoless: 1 })).toBe(true)
      expect(isMemolessHalted(parseMimir({ HaltMemoless: 'yes' }))).toBe(true)
      expect(isMemolessHalted({ HaltMemoless: 0 })).toBe(false)
    })
    it('is halted when MEMOLESSTXNTTL is 0 or less, or malformed', () => {
      expect(isMemolessHalted({ MEMOLESSTXNTTL: 3600 })).toBe(false)
      expect(isMemolessHalted({ MEMOLESSTXNTTL: 0 })).toBe(true)
      expect(isMemolessHalted({ MemolessTxnTTL: -1 })).toBe(true)
      expect(isMemolessHalted(parseMimir({ MEMOLESSTXNTTL: 'x' }))).toBe(true)
    })
  })

  describe('getMemolessReferenceLength', () => {
    it('uses the THORNode default (99999 → 5) while mimir does not set it', () => {
      expect(getMemolessReferenceLength({})).toBe(5)
    })
    it('is the digit count of MEMOLESSTXNREFCOUNT', () => {
      expect(getMemolessReferenceLength({ MEMOLESSTXNREFCOUNT: 100 })).toBe(3)
      expect(getMemolessReferenceLength({ MemolessTxnRefCount: 999999 })).toBe(6)
    })
    it('is unknown for 0, negative, malformed or conflicting values', () => {
      expect(getMemolessReferenceLength({ MEMOLESSTXNREFCOUNT: 0 })).toBeUndefined()
      expect(getMemolessReferenceLength({ MEMOLESSTXNREFCOUNT: -5 })).toBeUndefined()
      expect(getMemolessReferenceLength(parseMimir({ MEMOLESSTXNREFCOUNT: 'x' }))).toBeUndefined()
      expect(getMemolessReferenceLength({ MEMOLESSTXNREFCOUNT: 99999, MemolessTxnRefCount: 999 })).toBeUndefined()
    })
  })

  describe('isShownDeposit', () => {
    const status = (asset: string, amount: string): Pick<TxStatusResponse, 'tx'> => ({
      tx: { coins: [{ asset, amount }], gas: [] }
    })
    it('matches the exact asset and amount', () => {
      expect(isShownDeposit(status('BTC.BTC', '2023906'), 'BTC.BTC', '2023906')).toBe(true)
      expect(isShownDeposit(status('btc.btc', '2023906'), 'BTC.BTC', '2023906')).toBe(true)
    })
    it('rejects another amount with the same reference digits', () => {
      expect(isShownDeposit(status('BTC.BTC', '12023906'), 'BTC.BTC', '2023906')).toBe(false)
    })
    it('rejects another asset or a tx without coins', () => {
      expect(isShownDeposit(status('LTC.LTC', '2023906'), 'BTC.BTC', '2023906')).toBe(false)
      expect(isShownDeposit({}, 'BTC.BTC', '2023906')).toBe(false)
    })
  })

  describe('getMemolessSwapOutcome', () => {
    const outTx = (memo: string) => ({ coins: [], gas: [], memo })
    it('is pending without an outbound', () => {
      expect(getMemolessSwapOutcome({})).toBe('pending')
      expect(getMemolessSwapOutcome({ out_txs: [] })).toBe('pending')
    })
    it('is swapped for an OUT outbound', () => {
      expect(getMemolessSwapOutcome({ out_txs: [outTx('OUT:ABC')] })).toBe('swapped')
    })
    it('is refunded for a sent refund outbound, also next to an OUT', () => {
      expect(getMemolessSwapOutcome({ out_txs: [outTx('REFUND:ABC')] })).toBe('refunded')
      expect(getMemolessSwapOutcome({ out_txs: [outTx('OUT:ABC'), outTx('refund:ABC')] })).toBe('refunded')
    })
    it('stays pending while a planned outbound (refund or not) is not sent yet', () => {
      const planned = (refund: boolean) => ({
        chain: 'BTC',
        to_address: 'bc1q',
        coin: { asset: 'BTC.BTC', amount: '1' },
        refund
      })
      expect(getMemolessSwapOutcome({ planned_out_txs: [planned(true)] })).toBe('pending')
      // A streaming swap: the OUT is sent, the planned refund of the rest is not yet
      expect(
        getMemolessSwapOutcome({ planned_out_txs: [planned(false), planned(true)], out_txs: [outTx('OUT:ABC')] })
      ).toBe('pending')
      expect(
        getMemolessSwapOutcome({
          planned_out_txs: [planned(false), planned(true)],
          out_txs: [outTx('OUT:ABC'), outTx('REFUND:ABC')]
        })
      ).toBe('refunded')
    })
  })

  describe('isMemolessSourceAsset', () => {
    it('accepts a listed, available gas asset', () => {
      expect(isMemolessSourceAsset(AssetBTC, memolessAssets)).toBe(true)
    })
    it('rejects an asset the registrar lists as unavailable', () => {
      expect(isMemolessSourceAsset(AssetETH, memolessAssets)).toBe(false)
    })
    it('rejects THORChain assets while they are switched off', () => {
      expect(isMemolessSourceAsset(AssetRuneNative, memolessAssets)).toBe(false)
    })
    it('accepts listed THORChain assets when allowed (bank send to the thorchain module)', () => {
      expect(isMemolessSourceAsset(AssetRuneNative, memolessAssets, true)).toBe(true)
      // xchainjs types TCY as TOKEN
      expect(isMemolessSourceAsset(AssetTCY, memolessAssets, true)).toBe(true)
    })
    it('rejects an unlisted THORChain asset', () => {
      expect(isMemolessSourceAsset(AssetRuneNative, [], true)).toBe(false)
    })
    it('rejects tokens', () => {
      expect(isMemolessSourceAsset(AssetUSDT, memolessAssets)).toBe(false)
    })
    it('rejects an unlisted asset', () => {
      expect(isMemolessSourceAsset(AssetBTC, [])).toBe(false)
    })
  })

  describe('isMemoForDestination', () => {
    const btcAddress = 'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh'
    const evmAddress = '0x52908400098527886E0F7030069857D2E4169EE7'
    it('accepts a memo paying the entered recipient', () => {
      expect(isMemoForDestination(`=:BTC.BTC:${btcAddress}:0/1/0:dx:30`, btcAddress)).toBe(true)
      expect(isMemoForDestination(`=:ETH.ETH:${evmAddress.toLowerCase()}:100`, evmAddress)).toBe(true)
    })
    it('rejects a memo paying another address', () => {
      expect(isMemoForDestination(`=:BTC.BTC:bc1qattacker:0/1/0:dx:30`, btcAddress)).toBe(false)
    })
    it('rejects a memo without a destination or not a swap', () => {
      expect(isMemoForDestination('=:BTC.BTC', btcAddress)).toBe(false)
      expect(isMemoForDestination(`+:BTC.BTC:${btcAddress}`, btcAddress)).toBe(false)
    })
  })

  describe('isActiveVaultAddress', () => {
    // Two active LTC vaults during a churn: a quote may name either
    const vaults = ['ltc1q270tdrdl3p6utzd9chstx5dvnk0q3v2a4ek4qz', 'ltc1qf4ahcw020s5032hraf4nnv5m4m3fsdv34zwm53']
    it('accepts any active vault', () => {
      expect(isActiveVaultAddress('ltc1q270tdrdl3p6utzd9chstx5dvnk0q3v2a4ek4qz', vaults)).toBe(true)
      expect(isActiveVaultAddress('ltc1qf4ahcw020s5032hraf4nnv5m4m3fsdv34zwm53', vaults)).toBe(true)
      expect(
        isActiveVaultAddress('0x52908400098527886E0F7030069857D2E4169EE7', [
          '0x52908400098527886e0f7030069857d2e4169ee7'
        ])
      ).toBe(true)
    })
    it('rejects any other address, or no known vaults', () => {
      // A retiring vault is not in the active list
      expect(isActiveVaultAddress('ltc1qjkmshg5uld03h0ys32f6h2v2x5f0d25rty97gc', vaults)).toBe(false)
      expect(isActiveVaultAddress('ltc1q270tdrdl3p6utzd9chstx5dvnk0q3v2a4ek4qz', [])).toBe(false)
    })
  })

  describe('isBankSendDisabled', () => {
    it('treats an unset key as enabled (protocol default)', () => {
      expect(isBankSendDisabled({})).toBe(false)
    })
    it('reads the mimir value', () => {
      expect(isBankSendDisabled({ BANKSENDENABLED: 1 })).toBe(false)
      expect(isBankSendDisabled({ BANKSENDENABLED: 0 })).toBe(true)
      expect(isBankSendDisabled({ BANKSENDENABLED: -1 })).toBe(true)
    })
    it('fails closed on a malformed value', () => {
      expect(isBankSendDisabled({ BANKSENDENABLED: NaN })).toBe(true)
    })
    it('reads the key in any casing', () => {
      expect(isBankSendDisabled({ BankSendEnabled: 0 })).toBe(true)
      expect(isBankSendDisabled(parseMimir({ BankSendEnabled: 'yes' }))).toBe(true)
      expect(isBankSendDisabled({ BankSendEnabled: 1 })).toBe(false)
    })
    it('fails closed on a malformed value parsed from /mimir', () => {
      expect(isBankSendDisabled(parseMimir({ BANKSENDENABLED: 'yes' }))).toBe(true)
      expect(isBankSendDisabled(parseMimir({ BANKSENDENABLED: '' }))).toBe(true)
    })
  })

  describe('isMemolessEligible', () => {
    const base = {
      network: Network.Mainnet,
      isThorchainRoute: true,
      sourceAsset: AssetBTC,
      memolessAssets,
      memolessHalted: false,
      sourceChainHalted: false
    }
    it('is eligible on mainnet for a THORChain route', () => {
      expect(isMemolessEligible(base)).toBe(true)
    })
    it('is mainnet only', () => {
      expect(isMemolessEligible({ ...base, network: Network.Stagenet })).toBe(false)
      expect(isMemolessEligible({ ...base, network: Network.Testnet })).toBe(false)
    })
    it('needs a THORChain route', () => {
      expect(isMemolessEligible({ ...base, isThorchainRoute: false })).toBe(false)
    })
    it('is off while memoless or the source chain is halted', () => {
      expect(isMemolessEligible({ ...base, memolessHalted: true })).toBe(false)
      expect(isMemolessEligible({ ...base, sourceChainHalted: true })).toBe(false)
    })
  })

  describe('getSwapMemoLimit', () => {
    it('reads the limit of a streaming swap memo', () => {
      expect(getSwapMemoLimit(MEMO)?.toFixed()).toBe('2399157480')
    })
    it('reads the limit of a plain swap memo', () => {
      expect(getSwapMemoLimit('SWAP:ETH.ETH:0xabc:1000')?.toFixed()).toBe('1000')
    })
    it('returns undefined without a limit or for other memos', () => {
      expect(getSwapMemoLimit('=:ETH.ETH:0xabc')).toBeUndefined()
      expect(getSwapMemoLimit('+:BTC.BTC:thor1abc')).toBeUndefined()
      expect(getSwapMemoLimit('=:ETH.ETH:0xabc:1e9/1/0')).toBeUndefined()
    })
  })

  describe('assetAmountToThorBase', () => {
    it('converts to 1e8 base units', () => {
      expect(assetAmountToThorBase('0.02023906')).toBe('2023906')
      expect(assetAmountToThorBase('1.023906')).toBe('102390600')
      expect(assetAmountToThorBase('3')).toBe('300000000')
    })
    it('drops digits beyond the 8th decimal', () => {
      expect(assetAmountToThorBase('1.000239069')).toBe('100023906')
    })
    it('rejects malformed amounts', () => {
      expect(assetAmountToThorBase('')).toBeUndefined()
      expect(assetAmountToThorBase('-1')).toBeUndefined()
      expect(assetAmountToThorBase('1e-8')).toBeUndefined()
      expect(assetAmountToThorBase('abc')).toBeUndefined()
    })
  })

  describe('verifyMemolessRegistration', () => {
    it('returns the deposit when THORNode confirms the registration', () => {
      expect(verifyMemolessRegistration(params)).toEqual(
        E.right({
          asset: 'BTC.BTC',
          memo: MEMO,
          reference: '23906',
          registrationHash: registration.registration_hash,
          amount: '0.02023906',
          amountThorBase: '2023906',
          expiresAtHeight: 28791258,
          blocksRemaining: 28791258 - 28787700
        })
      )
    })
    it('rejects a memo the registrar altered (e.g. affiliate stripped)', () => {
      const altered = '=:r:thor1rr6rahhd4sy76a7rdxkjaen2q4k4pw2g06w7qp:2399157480/1/0'
      expect(verifyMemolessRegistration({ ...params, registration: { ...registration, memo: altered } })).toEqual(
        E.left('memo_mismatch')
      )
      expect(verifyMemolessRegistration({ ...params, stored: { ...stored, memo: altered } })).toEqual(
        E.left('memo_mismatch')
      )
      expect(verifyMemolessRegistration({ ...params, check: { ...check, memo: altered } })).toEqual(
        E.left('memo_mismatch')
      )
    })
    it('rejects when the amount resolves to another reference', () => {
      expect(verifyMemolessRegistration({ ...params, check: { ...check, reference: '23907' } })).toEqual(
        E.left('reference_mismatch')
      )
    })
    it('accepts a zero-padded reference', () => {
      const padded = { ...params, registration: { ...registration, reference: '06000' } }
      expect(
        verifyMemolessRegistration({
          ...padded,
          stored: { ...stored, reference: '6000' },
          check: { ...check, reference: '06000' }
        })
      ).toSatisfy(E.isRight)
    })
    it('compares long references exactly', () => {
      expect(
        verifyMemolessRegistration({
          ...params,
          registration: { ...registration, reference: '12345678901234567890' },
          stored: { ...stored, reference: '12345678901234567890' },
          check: { ...check, reference: '12345678901234567891' }
        })
      ).toEqual(E.left('reference_mismatch'))
    })
    it('rejects a different asset', () => {
      expect(verifyMemolessRegistration({ ...params, stored: { ...stored, asset: 'LTC.LTC' } })).toEqual(
        E.left('asset_mismatch')
      )
    })
    it('rejects a memo without price protection', () => {
      const noLimit = '=:r:thor1rr6rahhd4sy76a7rdxkjaen2q4k4pw2g06w7qp:0/1/0:dx:30'
      expect(
        verifyMemolessRegistration({
          ...params,
          memo: noLimit,
          registration: { ...registration, memo: noLimit },
          stored: { ...stored, memo: noLimit },
          check: { ...check, memo: noLimit }
        })
      ).toEqual(E.left('no_price_limit'))
    })
    it('rejects a suggested amount below the requested or minimum amount', () => {
      expect(verifyMemolessRegistration({ ...params, requestedAmount: '0.03' })).toEqual(
        E.left('amount_below_requested')
      )
      expect(
        verifyMemolessRegistration({
          ...params,
          registration: { ...registration, minimum_amount_to_send: '0.1' }
        })
      ).toEqual(E.left('amount_below_minimum'))
    })
    it('rejects malformed amounts', () => {
      expect(
        verifyMemolessRegistration({ ...params, registration: { ...registration, suggested_in_asset_amount: 'x' } })
      ).toEqual(E.left('invalid_amount'))
    })
    it('rejects a used or expired reference', () => {
      expect(verifyMemolessRegistration({ ...params, check: { ...check, usage_count: '1' } })).toEqual(E.left('used'))
      expect(verifyMemolessRegistration({ ...params, lastHeight: 28791258 })).toEqual(E.left('expired'))
      expect(verifyMemolessRegistration({ ...params, check: { ...check, expires_at: '0' } })).toEqual(E.left('expired'))
    })
    it('treats a malformed usage count or max use as used', () => {
      expect(verifyMemolessRegistration({ ...params, check: { ...check, usage_count: '' } })).toEqual(E.left('used'))
      expect(verifyMemolessRegistration({ ...params, check: { ...check, max_use: 'x' } })).toEqual(E.left('used'))
    })
    it('encodes an asset with fewer than 8 decimals (6, e.g. XRP) into THORChain 1e8 units', () => {
      // 6 decimals - 5 reference digits leave 1 decimal for the requested amount
      const xrp = {
        ...params,
        asset: 'XRP.XRP',
        requestedAmount: '12.1',
        amountPrecision: 1,
        sourceDecimals: 6,
        registration: {
          ...registration,
          asset: 'XRP.XRP',
          decimals: 6,
          minimum_amount_to_send: '0.023906',
          suggested_in_asset_amount: '12.123906'
        },
        stored: { ...stored, asset: 'XRP.XRP' }
      }
      expect(verifyMemolessRegistration(xrp)).toEqual(
        E.right(expect.objectContaining({ amount: '12.123906', amountThorBase: '1212390600' }))
      )
      // The reference sits in the asset's own last digits, two places above the 1e8 end
      expect(assetAmountToThorBase('12.123906')?.slice(-7, -2)).toBe('23906')
      // A suggested amount below the request (reference not added on top) is refused
      expect(
        verifyMemolessRegistration({
          ...xrp,
          registration: { ...xrp.registration, suggested_in_asset_amount: '12.023906' }
        })
      ).toEqual(E.left('amount_below_requested'))
    })
    it('rejects an amount that raises the requested digits, not only adds the reference', () => {
      // Same reference (23906) as the valid 0.02023906, but 0.01 BTC more than requested
      expect(
        verifyMemolessRegistration({
          ...params,
          registration: { ...registration, suggested_in_asset_amount: '0.03023906' }
        })
      ).toEqual(E.left('amount_above_requested'))
    })
    it('rejects an amount the source wallet cannot send exactly', () => {
      // Truncates to the same 1e8 units as 0.02023906, but BTC has 8 decimals
      expect(
        verifyMemolessRegistration({
          ...params,
          registration: { ...registration, suggested_in_asset_amount: '0.020239061' }
        })
      ).toEqual(E.left('invalid_amount'))
    })
    it('rejects a registration whose reference length differs from mimir', () => {
      expect(verifyMemolessRegistration({ ...params, referenceLength: 6 })).toEqual(E.left('reference_mismatch'))
      expect(verifyMemolessRegistration({ ...params, registration: { ...registration, reference_length: 4 } })).toEqual(
        E.left('reference_mismatch')
      )
    })
    it('rejects an unknown chain height', () => {
      expect(verifyMemolessRegistration({ ...params, lastHeight: 0 })).toEqual(E.left('unknown_height'))
    })
  })
})
