import * as RD from '@devexperts/remote-data-ts'
import { FeeOption, Fees, Network, Tx } from '@xchainjs/xchain-client'
import { Address, AnyAsset, BaseAmount, Chain } from '@xchainjs/xchain-util'
import type { UTXO } from '@xchainjs/xchain-utxo-providers'
import BigNumber from 'bignumber.js'
import { option as O } from 'fp-ts'
import * as Rx from 'rxjs'

import { WalletType, WalletAddress, HDMode } from '../../../shared/wallet/types'
import { LiveData } from '../../helpers/rx/liveData'
import { AssetWithDecimal, AssetWithAmount } from '../../types/asgardex'
import { PoolAddress } from '../midgard/midgardTypes'
import { TxStagesRD } from '../thorchain/types'
import type { UtxoSelectionPreferences } from '../utxo/coinControl.types'
import { ApiError, TxHashRD } from '../wallet/types'

export type TxTypes = 'DEPOSIT' | 'SWAP' | 'WITHDRAW' | 'APPROVE' | 'SEND'

export type Chain$ = Rx.Observable<O.Option<Chain>>

export type AssetWithDecimalLD = LiveData<Error, AssetWithDecimal>
export type AssetWithDecimalRD = RD.RemoteData<Error, AssetWithDecimal>

export type FeeRD = RD.RemoteData<Error, BaseAmount>
export type FeeLD = LiveData<Error, BaseAmount>

export type FeesRD = RD.RemoteData<Error, Fees>
export type FeesLD = LiveData<Error, Fees>

export type Memo = string

export type SymDepositMemo = { rune: Memo; asset: Memo }

export type SymDepositAddresses = {
  asset: O.Option<WalletAddress>
  dex: O.Option<WalletAddress>
}

export type DepositFees = { inFee: BaseAmount; outFee: BaseAmount; refundFee: BaseAmount }
export type DepositAssetFees = DepositFees & { asset: AnyAsset }

/**
 * Sym. deposit fees
 *
 */
export type SymDepositFees = {
  /** fee for RUNE txs */
  readonly rune: DepositFees
  /** fee for asset txs */
  readonly asset: DepositAssetFees
}

export type SymDepositFeesRD = RD.RemoteData<Error, SymDepositFees>
export type SymDepositFeesLD = LiveData<Error, SymDepositFees>

export type SymDepositFeesParams = {
  readonly asset: AnyAsset
}

export type SymDepositFeesHandler = (asset: AnyAsset, protocolAsset: AnyAsset) => SymDepositFeesLD
export type ReloadSymDepositFeesHandler = (asset: AnyAsset, protocolAsset: AnyAsset) => void

export type DepositParams = {
  readonly poolAddress: PoolAddress
  readonly asset: AnyAsset
  readonly amount: BaseAmount
  readonly memo: string
  readonly sender: Address
  readonly walletAccount: number
  readonly walletIndex: number
  readonly walletType: WalletType
  readonly hdMode: HDMode
  readonly protocol: Chain
  /** UTXO and ADA only. Sweep so the network fee comes out of the inputs. */
  readonly sendMax?: boolean
}

export type SymDepositAmounts = { rune: BaseAmount; asset: BaseAmount }

export type SymDepositParams = {
  readonly poolAddress: PoolAddress
  readonly asset: AnyAsset
  readonly amounts: SymDepositAmounts
  readonly memos: SymDepositMemo
  readonly runeWalletType: WalletType
  readonly runeWalletAccount: number
  readonly runeWalletIndex: number
  readonly runeHDMode: HDMode
  readonly runeSender: Address
  readonly assetWalletAccount: number
  readonly assetWalletIndex: number
  readonly assetWalletType: WalletType
  readonly assetHDMode: HDMode
  readonly assetSender: Address
  readonly protocol: Chain
}

export type SendTxParams = {
  walletType: WalletType
  asset: AnyAsset
  sender: Address
  recipient: Address
  amount: BaseAmount
  memo: Memo
  feeOption?: FeeOption
  walletAccount: number
  walletIndex: number
  feeAsset?: AnyAsset
  gasLimit?: BigNumber
  feeAmount?: BaseAmount
  hdMode: HDMode
  allowOwnerOffCurve?: boolean
  destinationTag?: number
  sendMax?: boolean
  selectedUtxos?: UTXO[]
  utxoSelectionPreferences?: UtxoSelectionPreferences
  /**
   * UTXO chains only. Floors the fee rate at the inbound vault's `gas_rate`.
   * Set for THORChain/MAYAChain inbounds; leave unset for ordinary sends, where `gas_rate`
   * is padded well above what a plain transfer needs.
   */
  useNodeFeeRate?: boolean
  /**
   * UTXO chains only, with `useNodeFeeRate`. The protocol whose vault receives the tx, so that
   * its `gas_rate` is the one applied. Defaults to the chain's home protocol.
   */
  nodeFeeRateProtocol?: Chain
}

export type SendPoolTxParams = SendTxParams & {
  router: O.Option<Address>
  protocol: Chain
}

export type LedgerAddressParams = { chain: Chain; network: Network }

/**
 * State to reflect status of a swap by doing different requests
 */
export type SwapState = {
  // Number of current step
  readonly step: number
  // Constant total amount of steps
  readonly stepsTotal: 3
  // swap transaction
  readonly swapTx: TxHashRD
  // RD of all requests
  readonly swap: RD.RemoteData<ApiError, boolean>
}

export type SwapState$ = Rx.Observable<SwapState>

export type SwapTxState = {
  readonly swapTx: TxHashRD
}
export type StreamingTxState = {
  readonly streamingTx: TxStagesRD
}
export type StreamingTxState$ = Rx.Observable<StreamingTxState>
export type SwapTxState$ = Rx.Observable<SwapTxState>
export type SwapCFTxState$ = Rx.Observable<SwapTxState>

/**
 * Parameters to send swap tx into (IN) a pool
 */
export type SwapTxParams = {
  readonly poolAddress: PoolAddress
  readonly asset: AnyAsset
  readonly amount: BaseAmount
  readonly memo: string
  readonly walletType: WalletType
  readonly sender: Address
  readonly walletAccount: number
  readonly walletIndex: number
  readonly hdMode: HDMode
  readonly protocol: Chain
  readonly sendMax?: boolean
}

export type SwapStateHandler = (p: SwapTxParams) => SwapState$
export type SwapHandler = (p: SwapTxParams) => SwapTxState$
export type SwapCFHandler = (p: SendTxParams) => SwapCFTxState$

/** Optional post-broadcast registration for OneClick (aggregator.submitOneClickDeposit). */
export type OneClickRegisterDeposit = (txHash: string, depositAddress: string) => Promise<void>

export type SwapOneClickHandler = (p: SendTxParams, registerDeposit?: OneClickRegisterDeposit) => SwapCFTxState$

export type PoolFeeLD = LiveData<Error, AssetWithAmount>

export type SwapFees = {
  /** Inbound tx fee */
  readonly inFee: AssetWithAmount
  /** Outbound tx fee */
  readonly outFee: AssetWithAmount
}

export type SwapFeesRD = RD.RemoteData<Error, SwapFees>
export type SwapFeesLD = LiveData<Error, SwapFees>

export type SwapFeesParams = {
  readonly inAsset: AnyAsset
  readonly memo: string
  readonly outAsset: AnyAsset
  /** Spender address. UTXO fee estimation scans this address's UTXOs. */
  readonly sender?: string
  /**
   * UTXO chains. Protocol (THORChain / MAYAChain) whose vault receives the swap, so the estimate
   * uses the same `gas_rate` the send pays. Unset: the chain's home protocol.
   */
  readonly inboundProtocol?: Chain
  /** UTXO chains. Set for Chainflip / OneClick: a plain transfer, paid without node `gas_rate`. */
  readonly plainTransfer?: boolean
  /** UTXO chains. Set when the swap is a MAX sweep (`transferMax`): all UTXOs, no change output. */
  readonly sendMax?: boolean
  /**
   * Ledger LTC/BCH non-MAX only. Those sends still pay coinselect's byte count.
   * Keystore, Vultisig, BTC, and MAX stay on the selector size.
   */
  readonly ledgerLegacy?: boolean
}

export type SwapFeesHandler = (p: SwapFeesParams) => SwapFeesLD
export type ReloadSwapFeesHandler = (p: SwapFeesParams) => void

/**
 * State to reflect status of an Pool deposit by doing different requests
 */
export type DepositState = {
  // Number of current step
  readonly step: number
  // Constant total amount of steps
  readonly stepsTotal: 3
  // deposit transaction
  readonly depositTx: TxHashRD
  // RD of all requests
  readonly deposit: RD.RemoteData<ApiError, boolean>
}

export type DepositState$ = Rx.Observable<DepositState>

export type DepositStateHandler = (p: DepositParams) => DepositState$

export type SymDepositTxs = { rune: TxHashRD; asset: TxHashRD }

export type SymDepositValidationResult = { pool: boolean; node: boolean }
export type SymDepositFinalityResult = { rune: Tx; asset: Tx }

/**
 * State to reflect the status of a sym. deposit by doing different requests
 */
export type SymDepositState = {
  // Number of current step
  readonly step: number
  // Constant total amount of steps
  readonly stepsTotal: 5
  // Deposit transactions
  readonly depositTxs: SymDepositTxs
  // RD for all needed steps
  readonly deposit: RD.RemoteData<ApiError, boolean>
  // For ledger app switch
  readonly waitingForUser: boolean
}

export type SymDepositState$ = Rx.Observable<SymDepositState>

export type SymDepositStateHandler = (p: SymDepositParams) => SymDepositState$

export type WithdrawFees = {
  /** Inbound tx fee */
  inFee: BaseAmount
  /** Outbound tx fee */
  outFee: BaseAmount
}

/**
 * Withdraw fees
 */
export type SymWithdrawFees = {
  rune: WithdrawFees
  asset: AssetWithAmount
}

export type SymWithdrawFeesRD = RD.RemoteData<Error, SymWithdrawFees>
export type SymWithdrawFeesLD = LiveData<Error, SymWithdrawFees>

export type SymWithdrawFeesHandler = (asset: AnyAsset, protocolAsset: AnyAsset) => SymWithdrawFeesLD
export type ReloadWithdrawFeesHandler = (asset: AnyAsset, protocolAsset: AnyAsset) => void

/**
 * State to reflect status of a sym / saver. withdraw by doing different requests
 */
export type WithdrawState = {
  // Number of current step
  readonly step: number
  // Constant total amount of steps
  readonly stepsTotal: 3
  // withdraw transaction
  readonly withdrawTx: TxHashRD
  // RD for all needed steps
  readonly withdraw: RD.RemoteData<ApiError, boolean>
}

export type WithdrawState$ = Rx.Observable<WithdrawState>

export type SymWithdrawParams = {
  readonly memo: Memo
  readonly network: Network
  readonly walletAddress: Address
  readonly walletType: WalletType
  readonly walletAccount: number
  readonly walletIndex: number
  readonly hdMode: HDMode
  readonly protocol: Chain
}

export type TradeWithdrawParams = {
  readonly asset: AnyAsset
  readonly amount: BaseAmount
  readonly memo: Memo
  readonly network: Network
  readonly walletAddress: Address
  readonly walletType: WalletType
  readonly walletAccount: number
  readonly walletIndex: number
  readonly hdMode: HDMode
  readonly protocol: Chain
}

export type SymWithdrawStateHandler = (p: SymWithdrawParams) => WithdrawState$

export type PoolWithdrawParams = {
  readonly poolAddress: PoolAddress
  readonly asset: AnyAsset
  readonly amount: BaseAmount
  readonly memo: Memo
  readonly network: Network
  readonly walletType: WalletType
  readonly walletAccount: number
  readonly walletIndex: number
  readonly sender: Address
  readonly hdMode: HDMode
  readonly protocol: Chain
}

export type PoolWithdrawStateHandler = (p: PoolWithdrawParams) => WithdrawState$

export type TradeWithdrawStateHandler = (p: TradeWithdrawParams) => WithdrawState$

/**
 * State to reflect status for sending
 *
 * Three steps are needed:
 * 1. Health check
 * 2. Send tx
 * 3. Check status of tx
 *
 */
export type SendTxState = {
  // State of steps (current step + total number of steps)
  readonly steps: { current: number; readonly total: 3 }
  // RD of all steps
  readonly status: TxHashRD
}

type SendTxState$ = Rx.Observable<SendTxState>

export type SendTxStateHandler = (p: SendTxParams) => SendTxState$
