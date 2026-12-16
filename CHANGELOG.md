<!-- markdownlint-disable MD024 MD025 -->

<!--
  Note: From v1.44.0 the release workflow also auto-generates GitHub Release notes
  from PR labels (see RELEASE.md / .github/release.yml). This file is still the
  in-repo human changelog — keep it updated when cutting releases.
-->

# 1.48.0 (2026-12-16)

PRs merged to `develop` since tag `v1.47.2`.

## Add

- feat(wallet): enable, disable and edit a chain's keystore derivation (profile, path, account, index, Find my funds) from its row on the assets card; trade wallets show their deposit address even without assets [#1329](https://github.com/asgardex/asgardex-desktop/pull/1329)
- feat(wallet): switch to private mode after ten idle minutes (on by default, Settings → General). A header eye turns private mode on or off [#1335](https://github.com/asgardex/asgardex-desktop/pull/1335)
- feat(wallet): name balance JSON exports `<YYYYMMDD>-<HHMMSS>-<wallet>.json` so they sort by date, and open the save dialog in the last export folder [#1319](https://github.com/asgardex/asgardex-desktop/pull/1319)
- feat(swap): on mainnet, "Send from any wallet" quotes an eligible THORChain swap without a connected wallet. Enter the destination address, then the app shows the deposit amount and expiry and tracks the deposit through received, mismatched, expired, swapped, or refunded [#1326](https://github.com/asgardex/asgardex-desktop/pull/1326)
- feat(swap): Rapid, Streaming, and Instant stay on the swap card under the quote, each with a one-line description. The interval and the swap count appear only while Streaming is selected [#1339](https://github.com/asgardex/asgardex-desktop/pull/1339)

## Update/Fixes

- chore(electron): upgrade Electron 35.2.1 → 45.6.0 (Node 24.23.0) and electron-builder 24 → 26.18.1, clearing all 46 Electron advisories. Build tooling (vite, rollup, esbuild, lightningcss, typescript) no longer ships inside the app [#1332](https://github.com/asgardex/asgardex-desktop/pull/1332)
- fix(deps): bump `bigint-buffer` 1.0.1 → 1.1.5, the version `@solana/buffer-layout-utils` requires. 1.0.1 failed to build on Windows (MSVC) and overflowed a stack buffer on 32-byte input [#1332](https://github.com/asgardex/asgardex-desktop/pull/1332)
- fix(security): harden the main process against untrusted renderer content: every renderer is sandboxed, navigation and new windows are limited to the app page, permission requests are checked against the app origin, and production builds carry a Content Security Policy [#1328](https://github.com/asgardex/asgardex-desktop/pull/1328)
- fix(security): open external links with the re-serialised URL, and limit RUNEBond links to `runebond.com`, `www.runebond.com`, `app.runebond.com` and node-profile `<node>.runebond.com` hosts; a lint guard keeps `ipcMain` inside the app IPC module [#1331](https://github.com/asgardex/asgardex-desktop/pull/1331)
- fix(swap): quote trade swaps with `liquidity_tolerance_bps`, so streamed trade swaps with a few basis points of slip are no longer rejected; a price impact above the slip tolerance no longer disables the swap [#1315](https://github.com/asgardex/asgardex-desktop/pull/1315)
- fix(bonds): while THORChain has bonding paused, show a notice and disable bonding, provider whitelisting and operator fee changes; unbond and leave keep working [#1317](https://github.com/asgardex/asgardex-desktop/pull/1317)
- fix(ui): show chain icons beside addresses after creating a vault, require the vault password to export a fast or encrypted vault, and add an Add wallet row to the wallet menu [#1321](https://github.com/asgardex/asgardex-desktop/pull/1321)
- fix(ui): mark Vultisig wallets with the Vultisig logo instead of the (V) badge [#1330](https://github.com/asgardex/asgardex-desktop/pull/1330)
- fix(swap): a OneClick Max swap sends the quoted amount instead of sweeping the wallet, since OneClick keeps any surplus (UTXO chains and Cardano) [#1341](https://github.com/asgardex/asgardex-desktop/pull/1341)
- fix(swap): show "No swap route found" instead of asking to enable a protocol that is already on but halted for the pair, and for a pair no protocol supports (previously an empty error) [#1340](https://github.com/asgardex/asgardex-desktop/pull/1340)
- chore(deps): upgrade `@vultisig/sdk` 6.1.0 → 11.1.0. Fast-vault signing no longer times out, Solana Max keeps the rent reserve, and NEAR errors are clearer [#1334](https://github.com/asgardex/asgardex-desktop/pull/1334)
- fix(wallet): load ZEC and ADA balances for Vultisig vaults, and EVM balances in Ledger and Vultisig mode [#1334](https://github.com/asgardex/asgardex-desktop/pull/1334)
- fix(wallet): price SUI, NEAR, ZEC, XRP and TRX from CoinGecko when they have no usable pool [#1334](https://github.com/asgardex/asgardex-desktop/pull/1334)
- fix(mayachain): try the public MAYANode and Midgard endpoints before Liquify, whose MAYA hosts hung and left pools empty [#1334](https://github.com/asgardex/asgardex-desktop/pull/1334)
- fix(settings): show the real keystore derivation path for SUI, XRP, TRON, GAIA, SOL, NEAR and ADA, correct the SOL and ADA paths, and show "Not supported" instead of a Ledger form for SUI, NEAR and ZEC [#1338](https://github.com/asgardex/asgardex-desktop/pull/1338)
- docs(readme): Vultisig is no longer labelled beta [#1332](https://github.com/asgardex/asgardex-desktop/pull/1332)
- fix(ui): the halt and Midgard alert ticker scrolls through once, then collapses to the warning icon. Clicking the icon plays it again, and a new set of alerts opens it again [#1346](https://github.com/asgardex/asgardex-desktop/pull/1346)
- fix(icons): trade, synth, and secured asset icons fill the coloured ring, including at fractional zoom [#1342](https://github.com/asgardex/asgardex-desktop/pull/1342)
- fix(deps): pin `@ledgerhq/hw-app-btc`'s `tiny-secp256k1` 1.1.6 → 1.1.7 and `bitcoinjs-lib` 5.2.0 → 5.2.3, clearing three advisories in the Ledger Bitcoin, Bitcoin Cash, Dash, Dogecoin, and Litecoin clients [#1345](https://github.com/asgardex/asgardex-desktop/pull/1345)
- fix(swap): UTXO swap inbound fees use the sender's inputs and the same fee rate the send pays, for BTC, LTC, and BCH, including Ledger and Vultisig. A MAX amount updates to the no-change sweep once that fee arrives. Ledger LTC, BCH, and DASH rates above the client ceiling fall back to the provider estimate. Every UTXO fee stays between the relay minimum and a per-chain ceiling, so a bad node `gas_rate` cannot underpay a swap or overpay a send [#1324](https://github.com/asgardex/asgardex-desktop/pull/1324)

## Chores

- chore(deps): bump `form-data` to 4.0.6, `pbkdf2` to 3.1.7, `browserify-sign` to 4.2.6, `elliptic` to 6.6.1, `readable-stream` to 3.6.2 under `browserify-sign` and `hash-base`, and `react-router-dom` to 6.30.6 [#1331](https://github.com/asgardex/asgardex-desktop/pull/1331)

# 1.47.2 (2026-11-13)

Patch on `v1.47.1`.

## Update/Fixes

- fix(trade): a chain-asset trade deposit reserves the network fee. Max on a UTXO chain or Cardano sweeps so the fee comes out of the inputs. Token deposits are unchanged. A UTXO failure shows the error message instead of `UtxoError: …` [#1312](https://github.com/asgardex/asgardex-desktop/pull/1312)
- fix(liquify): send keyed THORNode RPC to the gateway root. `https://gateway.liquify.com/chain/thorchain_rpc` returns 404 once the API key is set, which failed trade-asset sends with `Bad status on response: 404` [#1312](https://github.com/asgardex/asgardex-desktop/pull/1312)

# 1.47.1 (2026-11-12)

PRs merged to `develop` since tag `v1.47.0`.

## Add

- feat(pools): replace the active and pending pool tables with a searchable, sortable table, summary tiles, and a status chip per pool (chain halted, trading halted, LP paused, deposits paused, or status unknown). Swap and Add follow that status [#1301](https://github.com/asgardex/asgardex-desktop/pull/1301)
- feat(pools): pool pages show the selected protocol's halt banners, and an Operational state when swaps, deposits, and withdrawals are available [#1307](https://github.com/asgardex/asgardex-desktop/pull/1307)
- feat(settings): restyle the settings tab to match the pools page, and translate the labels that were still hardcoded English [#1300](https://github.com/asgardex/asgardex-desktop/pull/1300)
- Bond provider refactor, block III part 2: browse nodes listed on RUNEBond, compare fee, minimum bond and free room, and request a whitelist slot (0.1 RUNE, approved by the operator) [#1292](https://github.com/asgardex/asgardex-desktop/pull/1292)

## Update/Fixes

- fix(swap): compare amounts in each asset's own decimals, and use the correct pool depth for a CACAO or trade-asset max [#1302](https://github.com/asgardex/asgardex-desktop/pull/1302)
- fix(chainflip): map BSC so BNB and BSC USDT stay in the wallet and the swap view, and skip unknown chains instead of blanking the wallet [#1299](https://github.com/asgardex/asgardex-desktop/pull/1299)
- fix(halt): when halt status cannot be confirmed, treat it as unknown and block swaps, liquidity actions, and RUNE sends [#1297](https://github.com/asgardex/asgardex-desktop/pull/1297)
- fix(halt): block a withdrawal only for a proven chain halt or LP pause. Unknown status, an inbound trading halt, and a deposit-only pause leave withdrawals open [#1305](https://github.com/asgardex/asgardex-desktop/pull/1305)
- fix(halt): an expired `NODEPAUSECHAINGLOBAL` no longer halts every chain while the block height is unknown; the LP Manage button follows the withdraw rule (chain halt or LP pause only), so an unknown halt status no longer locks LP positions; the Trade Assets table no longer crashes while it refreshes [#1310](https://github.com/asgardex/asgardex-desktop/pull/1310)
- fix(favourites): keep saved favourite lists when reading them fails, instead of overwriting them with an empty list [#1303](https://github.com/asgardex/asgardex-desktop/pull/1303)
- fix(thorchain): read `HALT{CHAIN}CHAIN` and `HALTTHORCHAIN`, and treat a mimir halt as active from that block on [#1273](https://github.com/asgardex/asgardex-desktop/pull/1273) [#1281](https://github.com/asgardex/asgardex-desktop/pull/1281)
- fix(mayachain): detect `HALTMAYACHAIN` even when MAYA is not in the user's chains, and ignore unset (negative) mimir values [#1281](https://github.com/asgardex/asgardex-desktop/pull/1281)
- fix(thorchain): build the LP deposit pause key from the gas asset (`PAUSELPDEPOSIT-BSC-BNB`) and show the LP pause banners [#1286](https://github.com/asgardex/asgardex-desktop/pull/1286)
- fix(midgard): stay on the saved Liquify host when `midgard.thorchain.network` does not resolve, and treat a short scanner lag as usable [#1306](https://github.com/asgardex/asgardex-desktop/pull/1306)
- fix(liquify): add the API key as an `X-API-KEY` header in the main process, and send keyed THORNode requests to the gateway root [#1290](https://github.com/asgardex/asgardex-desktop/pull/1290) [#1295](https://github.com/asgardex/asgardex-desktop/pull/1295)
- fix(bonds): open only plain https links, keep RUNEBond profiles and logos on runebond.com, and require a full THORChain address for the referral [#1298](https://github.com/asgardex/asgardex-desktop/pull/1298)
- fix(fees): use SUI fees for SUI sends, and error on an unmapped chain instead of quoting a RUNE fee [#1274](https://github.com/asgardex/asgardex-desktop/pull/1274)
- fix(balances): keep only the latest balance load, and recover a MAYA client stuck after HTTP 429 [#1272](https://github.com/asgardex/asgardex-desktop/pull/1272)
- fix(ui): keep table rows on screen while they refresh, so the pools page does not jump [#1285](https://github.com/asgardex/asgardex-desktop/pull/1285)
- fix(icons): point SOL.USDC at the Trust Wallet logo [#1284](https://github.com/asgardex/asgardex-desktop/pull/1284)
- Remove the Radix wallet client. XRD send, swaps, and liquidity are no longer in the app [#1264](https://github.com/asgardex/asgardex-desktop/pull/1264)

## Chores

- chore(deps): bump `@xchainjs/*` to the 2026-11-02 releases (`xchain-aggregator` 3.2.6, `xchain-evm` 2.1.4, THORChain query 5.0.0, wallet 2.0.39) [#1275](https://github.com/asgardex/asgardex-desktop/pull/1275)
- chore(deps): bump `@xchainjs/*` to the 2026-11-11 releases (`xchain-aggregator` 3.3.0 adds Chainflip BSC on mainnet; bitcoin, doge, and litecoin pin `bitcoinjs-lib` 6.1.8) [#1304](https://github.com/asgardex/asgardex-desktop/pull/1304)
- chore(deps): bump `@tanstack/react-table` from 8.21.3 to 9.3.1 [#1266](https://github.com/asgardex/asgardex-desktop/pull/1266)
- chore(deps): bump `observable-hooks` to 4.2.4, `electron-updater` to 6.8.9, and `@chainflip/sdk` to 2.3.2 [#1265](https://github.com/asgardex/asgardex-desktop/pull/1265) [#1304](https://github.com/asgardex/asgardex-desktop/pull/1304)
- docs(linux): AppStream metainfo, screenshots, and release notes for Flathub [#1283](https://github.com/asgardex/asgardex-desktop/pull/1283)

# 1.47.0 (2026-10-23)

PRs merged to `develop` since tag `v1.46.1`.

## Add

- feat(pools): market and limit trading on the pool chart, for L1 and trade-asset pairs: a swap ticket beside the chart, limit-price lines drawn on the candles, and a list of this wallet's recent swaps for the pair with the swap receipt at the top [#1247](https://github.com/asgardex/asgardex-desktop/pull/1247)
- feat(pools): limit orders fetch a fresh quote when triggered and open the wallet confirmation (never auto-signed); a quote worse than the limit fails the order, identical duplicate orders are blocked, and failed or filled orders can be removed [#1247](https://github.com/asgardex/asgardex-desktop/pull/1247)
- feat(pools): the limit trigger price comes from THORNode every 6 seconds and is shown in the panel with its last check time and update interval [#1247](https://github.com/asgardex/asgardex-desktop/pull/1247)
- feat(pools): pin favourite assets in the trading asset dropdown, sharing the swap menu favourites; trade-asset swaps are noted as affiliate free [#1247](https://github.com/asgardex/asgardex-desktop/pull/1247)
- feat(pools): picking the chart asset in the ticket opens that pool and keeps the other side of the pair [#1260](https://github.com/asgardex/asgardex-desktop/pull/1260)
- Bond provider refactor, block II: bonds section [#1249](https://github.com/asgardex/asgardex-desktop/pull/1249)
- Bond provider refactor, block III: RUNEBond integration (list, update and delist a node, finder-fee vault top-up, approve whitelist requests) [#1255](https://github.com/asgardex/asgardex-desktop/pull/1255)
- feat(ui): pin favourite assets at the top of the asset menu, saved per network [#1246](https://github.com/asgardex/asgardex-desktop/pull/1246)

## Update/Fixes

- fix: OneClick lists Base, Tron, and Zcash in the swap picker, using the wallet's native gas asset (ETH on Base, TRX, ZEC) [#1262](https://github.com/asgardex/asgardex-desktop/pull/1262)
- fix: a THOR or MAYA inbound check names the vault or the router that does not match the published address [#1262](https://github.com/asgardex/asgardex-desktop/pull/1262)
- fix(evm): ERC-20 wallet sends drop the memo, which `xchain-evm` 2.1.3 rejects; THOR and MAYA swaps pay the quote inbound address and confirm that vault is still the published one [#1261](https://github.com/asgardex/asgardex-desktop/pull/1261)
- fix: quiet production main-process logs, send Ledger ETH through `ethereum.publicnode.com`, and add the missing Ledger deposit error text [#1259](https://github.com/asgardex/asgardex-desktop/pull/1259)
- fix(bonds): the bond and RUNEBond tx windows cannot be closed while a send is pending; a RUNEBond target bond must be greater than the minimum [#1256](https://github.com/asgardex/asgardex-desktop/pull/1256)
- MayaChain delisted Radix. Swaps and liquidity for XRD are unavailable. Send on the Radix network still works, and the Radix client loads only when XRD is enabled or a Radix screen is opened. [#1225](https://github.com/asgardex/asgardex-desktop/issues/1225) [#1228](https://github.com/asgardex/asgardex-desktop/pull/1228) [#1233](https://github.com/asgardex/asgardex-desktop/pull/1233) [#1234](https://github.com/asgardex/asgardex-desktop/pull/1234) [#1235](https://github.com/asgardex/asgardex-desktop/pull/1235)
- fix: keep BTC Taproot swaps on the Taproot wallet; MAYAChain is left out of Taproot quotes [#1243](https://github.com/asgardex/asgardex-desktop/pull/1243)
- fix(ui): label Ledger mode and badge Vultisig in the header [#1244](https://github.com/asgardex/asgardex-desktop/pull/1244)
- fix: floor the UTXO inbound fee at the destination protocol's `gas_rate` [#1230](https://github.com/asgardex/asgardex-desktop/pull/1230)
- fix(tron): pass the swap into the inbound fee quote, so a native TRX swap is no longer priced as a TRC20 transfer [#1232](https://github.com/asgardex/asgardex-desktop/pull/1232)
- perf: keep swap and pool screens stable while data reloads; block a stale trade quote and drop held data on network change [#1237](https://github.com/asgardex/asgardex-desktop/pull/1237)
- perf: keep heavy chain clients and the swap aggregator off startup [#1227](https://github.com/asgardex/asgardex-desktop/pull/1227)

## Chores

- chore(deps): bump `@xchainjs/*` to the 2026-10-22 releases (`xchain-aggregator` 3.2.5, `xchain-evm` 2.1.3, THORChain query 4.0.1, MAYAChain query 3.0.1) [#1261](https://github.com/asgardex/asgardex-desktop/pull/1261)
- chore(deps): bump `@xchainjs/*` for the delisted-chain release (THORChain query 4.0.0, MAYAChain query 3.0.0, Maya AMM 5.0.0) [#1242](https://github.com/asgardex/asgardex-desktop/pull/1242)
- chore(deps): bump `@xchainjs/xchain-aggregator` to 3.2.3 to align on `@xchainjs/xchain-tron` 3.0.12 [#1236](https://github.com/asgardex/asgardex-desktop/pull/1236)
- chore(deps): stub the unused `@polkadot/api` from the Vultisig SDK [#1226](https://github.com/asgardex/asgardex-desktop/pull/1226)
- test(swap): always try ADA in the pre-fix sendMax counterexample, fixing a flaky CI test [#1257](https://github.com/asgardex/asgardex-desktop/pull/1257)

# 1.46.1 (2026-10-09)

PRs merged to `develop` since tag `v1.46.0`.

## Update/Fixes

- fix(swap): a max ADA swap no longer spends the entire wallet balance [#1218](https://github.com/asgardex/asgardex-desktop/pull/1218)
- fix(evm): set `maxFeePerGas` explicitly so BSC transactions build when the base fee is zero [#1219](https://github.com/asgardex/asgardex-desktop/pull/1219)
- fix(swap): fee-estimate placeholder memos no longer write the slippage tolerance into the THORChain limit field [#1222](https://github.com/asgardex/asgardex-desktop/pull/1222)
- fix(swap): a max native RUNE swap leaves the flat 0.02 RUNE ante on the account instead of subtracting a quoted inbound fee that can still be zero [#1224](https://github.com/asgardex/asgardex-desktop/pull/1224)

## Chores

- chore(deps): bump `@xchainjs/*` to the 2026-10-06 releases (`xchain-evm` keeps `maxFeePerGas` when the base fee is zero, `xchain-zcash` accepts ZIP 320 `tex1` recipients, THORNode/Midgard/Mayanode clients regenerated) [#1224](https://github.com/asgardex/asgardex-desktop/pull/1224)

# 1.46.0 (2026-09-24)

PRs merged to `develop` since tag `v1.45.3`.

## Add

- feat(near): NEAR wallet client and Near Intents (OneClick) trading [#1195](https://github.com/asgardex/asgardex-desktop/pull/1195)
- feat(zec): enable THORChain routing for Zcash [#1194](https://github.com/asgardex/asgardex-desktop/pull/1194)
- feat(swap): static decentralization score on quotes (THORChain 90, MAYAChain 73, Chainflip 58, NEAR Intents 25) [#1211](https://github.com/asgardex/asgardex-desktop/pull/1211)

## Update/Fixes

- fix(oneclick): request 60 bps so the partner share stays 30, and collect every OneClick affiliate fee in one ANY_INPUT pot instead of the per-chain address map [#1211](https://github.com/asgardex/asgardex-desktop/pull/1211)
- fix(swap): allow ETH↔NEAR via Near Intents [#1197](https://github.com/asgardex/asgardex-desktop/pull/1197)
- fix(ui): unlock error on the password field, stored-address confirmation, language names, logo gleam, single search border [#1210](https://github.com/asgardex/asgardex-desktop/pull/1210)
- fix(evm): EIP-1559 tip and base-fee headroom for plain transfers [#1196](https://github.com/asgardex/asgardex-desktop/pull/1196)
- fix(swap): stop synth sunset copy on an empty asset picker [#1203](https://github.com/asgardex/asgardex-desktop/pull/1203)
- Bond provider refactor, block I [#1205](https://github.com/asgardex/asgardex-desktop/pull/1205)

## Chores

- chore(deps): bump `@vultisig/sdk` from 2.19.19 to 6.1.0 [#1199](https://github.com/asgardex/asgardex-desktop/pull/1199)
- chore(deps): bump `ethers` to 6.17.0 [#1103](https://github.com/asgardex/asgardex-desktop/pull/1103)
- chore(deps): bump `axios` from 1.18.1 to 1.20.0 [#1163](https://github.com/asgardex/asgardex-desktop/pull/1163)
- chore(deps): bump `@headlessui/react` from 2.2.4 to 2.2.10 [#1174](https://github.com/asgardex/asgardex-desktop/pull/1174)
- chore(deps): bump `react-redux` from 9.1.2 to 9.3.0 [#1198](https://github.com/asgardex/asgardex-desktop/pull/1198)
- chore(dev-deps): bump the dev-dependencies group [#1204](https://github.com/asgardex/asgardex-desktop/pull/1204)

# 1.45.3 (2026-08-27)

PRs merged to `develop` since tag `v1.45.2` / release branch for 1.45.2.

## Update/Fixes

- fix(swap): show OneClick affiliate from aggregator echoed `appFees` (no more false `free`); protocol-tuned swap details for Chainflip/OneClick (hide THOR streaming + slip controls); outbound fee uses quote destination asset + USD (not stale sats); don’t freeze all swap routes when THOR Midgard is down (affiliate USD gate + empty-pool pair fallback) [#1191](https://github.com/asgardex/asgardex-desktop/pull/1191)
- fix(swap): stop lastblock polls from re-firing quotes every 60s [#1190](https://github.com/asgardex/asgardex-desktop/pull/1190)
- fix: Chainflip submit UX (channel-open in tx modal), aggregator 3.0.1 broker expiry, asset search ranks native ETH first, smarter halt banners, sticky protocol + pause requotes on confirm [#1188](https://github.com/asgardex/asgardex-desktop/pull/1188)
- fix(thor/maya): never auto-retry keystore `MsgDeposit` broadcasts [#1182](https://github.com/asgardex/asgardex-desktop/pull/1182)
- fix(swap): restore ERC20 Approve CTA when quote is approval-blocked [#1178](https://github.com/asgardex/asgardex-desktop/pull/1178)
- fix(evm): EIP-1559 tip+baseFee headroom for THOR/MAYA pool deposit txs [#1179](https://github.com/asgardex/asgardex-desktop/pull/1179)
- fix(swap): skip quote requests for trading-halted THOR/MAYA routes [#1177](https://github.com/asgardex/asgardex-desktop/pull/1177)

## Chores

- chore(deps): bump `@xchainjs/xchain-aggregator` to 3.0.2 (OneClick affiliateFee from echoed appFees) [#1191](https://github.com/asgardex/asgardex-desktop/pull/1191)
- chore(deps): bump `@xchainjs/*` + Chainflip deposit-channel for aggregator 3.0 [#1181](https://github.com/asgardex/asgardex-desktop/pull/1181)
- chore(deps): bump axios to 1.18.1 to match xchainjs [#1173](https://github.com/asgardex/asgardex-desktop/pull/1173)
- chore(deps): bump `@reduxjs/toolkit` from 2.3.0 to 2.12.0 [#1160](https://github.com/asgardex/asgardex-desktop/pull/1160)

# 1.45.2 (2026-08-13)

PRs merged to `develop` since tag `v1.45.1` / release branch for 1.45.1.

## Update/Fixes

- fix(sol): floor Solana priority fee so OneClick token swaps can broadcast [#1168](https://github.com/asgardex/asgardex-desktop/pull/1168)
- fix(thorchain): cut Liquify load from swap `tx/stages` polling (block-time floor, no pending double-fire, incomplete max-age) [#1164](https://github.com/asgardex/asgardex-desktop/pull/1164)
- fix(flatpak): rename app id to `com.asgardex.Asgardex` (asgardex.com), harden host keystore/Vultisig migration, pin Windows NSIS guid [#1165](https://github.com/asgardex/asgardex-desktop/pull/1165)

## Chores

- chore(deps): bump `@xchainjs/*` packages to latest [#1157](https://github.com/asgardex/asgardex-desktop/pull/1157)
- chore: drop direct `uuid` dependency; use `crypto.randomUUID()` for phrase-confirm keys [#1167](https://github.com/asgardex/asgardex-desktop/pull/1167)

# 1.45.1 (2026-08-07)

PRs merged to `develop` since tag `v1.45.0` ([#1138](https://github.com/asgardex/asgardex-desktop/pull/1138)), plus [#1158](https://github.com/asgardex/asgardex-desktop/pull/1158) (EVM Max send fix; merge with or before this release).

## Add

- feat(keystore): HD Find my funds for EVM, THOR/MAYA, and UTXO chains [#1152](https://github.com/asgardex/asgardex-desktop/pull/1152)

## Update/Fixes

- fix(evm): reclamp native Max send at broadcast so fee re-quotes cannot overshoot balance (Max no longer fails with dust insufficient-funds) [#1158](https://github.com/asgardex/asgardex-desktop/pull/1158)
- fix(security): update `keyv` to 5.6.0 via resolutions (supply-chain mitigation) [#1154](https://github.com/asgardex/asgardex-desktop/pull/1154)
- fix: source UTXO inbound fee rates from the node `gas_rate` [#1150](https://github.com/asgardex/asgardex-desktop/pull/1150)
- fix(swap): surface routing protocol in chart panel + track OneClick (NEAR Intents) swaps [#1143](https://github.com/asgardex/asgardex-desktop/pull/1143)
- remove native Kujira (KUJI) chain client — no longer listed on THOR/MAYA pools; drop `@xchainjs/xchain-kujira` [#1151](https://github.com/asgardex/asgardex-desktop/pull/1151)

## Chores

- chore: THOR lastblock 60s poll, Liquify RPC key, Asgardex node fallbacks [#1147](https://github.com/asgardex/asgardex-desktop/pull/1147)
- chore(deps): bump `@xchainjs/*` packages to latest [#1140](https://github.com/asgardex/asgardex-desktop/pull/1140)
- chore(deps): bump `@vultisig/sdk` from 0.22.5 to 2.19.19 [#1131](https://github.com/asgardex/asgardex-desktop/pull/1131)
- ci: pass `VITE_ASGARDEX_ONECLICK_AFFILIATES` into production builds [#1149](https://github.com/asgardex/asgardex-desktop/pull/1149)
- ci(actions): bump actions/checkout from 6.0.3 to 7.0.1 [#1145](https://github.com/asgardex/asgardex-desktop/pull/1145)
- ci(actions): bump actions/setup-node from 6.4.0 to 7.0.0 [#1139](https://github.com/asgardex/asgardex-desktop/pull/1139)
- ci(actions): bump actions/setup-python from 6.3.0 to 7.0.0 [#1146](https://github.com/asgardex/asgardex-desktop/pull/1146)
- docs: interactive architecture map and maintenance guide [#1155](https://github.com/asgardex/asgardex-desktop/pull/1155)
- docs: backfill CHANGELOG for 1.44.0, 1.45.0, and post-1.45 develop [#1148](https://github.com/asgardex/asgardex-desktop/pull/1148)

# 1.45.0 (2026-07-22)

## Add

- Chainflip: Tron support + bump `@chainflip/sdk` to 2.2.1 [#1112](https://github.com/asgardex/asgardex-desktop/pull/1112)
- 24-word seed phrase option + randomized keystore id [#1120](https://github.com/asgardex/asgardex-desktop/pull/1120)
- Flatpak Linux build target + auto-import native keystores on first sandbox run [#1111](https://github.com/asgardex/asgardex-desktop/pull/1111)

## Update/Fixes

- Vultisig: re-prompt on expired password cache + center confirm modal [#1137](https://github.com/asgardex/asgardex-desktop/pull/1137)
- Vultisig: don't re-prompt for vault password once unlocked [#1134](https://github.com/asgardex/asgardex-desktop/pull/1134)
- Vultisig: add TRON to wallet balance observables [#1118](https://github.com/asgardex/asgardex-desktop/pull/1118)
- fees: don't hang fee estimation for phrase-less wallets (e.g. TRON/XRP) [#1135](https://github.com/asgardex/asgardex-desktop/pull/1135)
- keystore: polyfill `crypto.timingSafeEqual` for renderer unlock [#1115](https://github.com/asgardex/asgardex-desktop/pull/1115)
- Flatpak: scope home access to `~/.config/ASGARDEX`, license path, lint fixes
- header: show RUNE ticker and refresh RUNE/TCY icons [#1113](https://github.com/asgardex/asgardex-desktop/pull/1113)
- style: hover feedback on mobile drawer menu rows [#1121](https://github.com/asgardex/asgardex-desktop/pull/1121)

## Chores / docs

- bump `@xchainjs/*` packages [#1114](https://github.com/asgardex/asgardex-desktop/pull/1114) [#1140](https://github.com/asgardex/asgardex-desktop/pull/1140)
- harden CI workflows for supply-chain rules [#1122](https://github.com/asgardex/asgardex-desktop/pull/1122)
- document Linux Ledger udev rules and Flatpak build/install/keystore paths

# 1.44.0 (2026-06-19)

## Add

- NEAR Intents (OneClick) swap protocol integration [#1061](https://github.com/asgardex/asgardex-desktop/pull/1061)
- BTC Taproot (P2TR) keystore balances and send path [#1052](https://github.com/asgardex/asgardex-desktop/pull/1052)
- surface swap output destination at signing (THOR/MAYA) [#1107](https://github.com/asgardex/asgardex-desktop/pull/1107)

## Update/Fixes

- fix Ledger BTC address dedup / HD mode matching [#1053](https://github.com/asgardex/asgardex-desktop/pull/1053)
- fix MAYA pool decimal resolution (Midgard depth scale) [#1057](https://github.com/asgardex/asgardex-desktop/pull/1057)
- keep swap UI reachable when Midgard endpoints fail [#1059](https://github.com/asgardex/asgardex-desktop/pull/1059)
- ungate swap feature buttons; improve fallbacks when controls would disappear
- fix nested-button DOM warning in ProtocolSwitch dropdown [#1095](https://github.com/asgardex/asgardex-desktop/pull/1095)
- surface silent failures, theme colors, i18n for hardcoded strings [#1062](https://github.com/asgardex/asgardex-desktop/pull/1062)
- pin `pbkdf2` / `browserify-sign` to fix renderer `readable-stream` crash [#1082](https://github.com/asgardex/asgardex-desktop/pull/1082)
- migrate RxJS `toPromise()` → `lastValueFrom` for RxJS 7 [#1078](https://github.com/asgardex/asgardex-desktop/pull/1078)
- header stats layout on narrow viewports [#1054](https://github.com/asgardex/asgardex-desktop/pull/1054)
- send form: tooltip for EVM pool-transaction toggle

## Chores

- automate release pipeline (draft release on `release/**` push) [#1063](https://github.com/asgardex/asgardex-desktop/pull/1063)
- add Dependabot for npm + GitHub Actions [#1064](https://github.com/asgardex/asgardex-desktop/pull/1064)
- remove Storybook [#1060](https://github.com/asgardex/asgardex-desktop/pull/1060)
- upgrade ESLint to 9 [#1081](https://github.com/asgardex/asgardex-desktop/pull/1081)
- bump RxJS 7, Vitest 4, electron-vite 5, electron-log 5, Prettier 3.8, xchainjs, and related deps
- shape GitHub release-draft notes (ASGARDEX header, summary, folded deps) [#1096](https://github.com/asgardex/asgardex-desktop/pull/1096)

# 1.43.3

## Add

- add SUI chain integration [#1037](https://github.com/asgardex/asgardex-desktop/pull/1037)
- add Chainflip pools UI [#1048](https://github.com/asgardex/asgardex-desktop/pull/1048)

## Update/Fixes

- upgrade Vultisig MPC SDK from 0.4.3 to 0.22.5 — structured PSBT signing, token discovery, tx simulation [#1042](https://github.com/asgardex/asgardex-desktop/pull/1042)
- fix Vultisig vault creation QR code clipping [#1039](https://github.com/asgardex/asgardex-desktop/pull/1039)
- fix MAYA Midgard pool endpoint asset casing [#1044](https://github.com/asgardex/asgardex-desktop/pull/1044)
- fix duplicate chain halt warning messages [#1047](https://github.com/asgardex/asgardex-desktop/pull/1047)
- fix pie chart label overlap on wallet chart [#1049](https://github.com/asgardex/asgardex-desktop/pull/1049)
- fix Ledger add-address spinner hanging — bound transport creation with a timeout and clearer error message [#1043](https://github.com/asgardex/asgardex-desktop/pull/1043)
- add transfer max for ADA [#1045](https://github.com/asgardex/asgardex-desktop/pull/1045)

## Chores

- bump `@chainflip/sdk` to 2.1.1 to fix transaction-tracking log spam [#1041](https://github.com/asgardex/asgardex-desktop/pull/1041)
- update xchainjs packages [#1045](https://github.com/asgardex/asgardex-desktop/pull/1045)
- bump and lock axios, bump vulnerable dependencies [#1046](https://github.com/asgardex/asgardex-desktop/pull/1046)
- pin `pbkdf2` (3.1.2) and `browserify-sign` (4.2.1) — newer releases ship a browser-incompatible `readable-stream` that crashed the renderer on load (build passes, only fails at runtime) [#1082](https://github.com/asgardex/asgardex-desktop/pull/1082)

# 1.43.2

## Update/Fixes

- migrate all NineRealms endpoints to Liquify (`gateway.liquify.com`) [#1038](https://github.com/asgardex/asgardex-desktop/pull/1038)
- auto-migrate existing users' stored NineRealms URLs on app launch [#1038](https://github.com/asgardex/asgardex-desktop/pull/1038)
- wire ledger client URLs to read from stored settings [#1038](https://github.com/asgardex/asgardex-desktop/pull/1038)
- update tx tracker to `track.thorchain.org` [#1038](https://github.com/asgardex/asgardex-desktop/pull/1038)

# 1.43.1

## Update/Fixes

- fix Vultisig password confirmation modal and swap confirmation flows [#1030](https://github.com/asgardex/asgardex-desktop/pull/1030)
- fix Vultisig Cosmos transaction signing [#1030](https://github.com/asgardex/asgardex-desktop/pull/1030)
- fix swap route display and switch button styling [#1030](https://github.com/asgardex/asgardex-desktop/pull/1030)
- fix SendForm and TradingPanel Vultisig wallet handling [#1030](https://github.com/asgardex/asgardex-desktop/pull/1030)

# 1.43.0

## Add

- add THORChain rapid swap mode with 3 swap modes: Rapid, Streaming, Instant [#1027](https://github.com/asgardex/asgardex-desktop/pull/1027)
- add compact trading panel with inline swap execution and limit orders [#1021](https://github.com/asgardex/asgardex-desktop/pull/1021)
- add Vultisig MPC wallet integration with 5 additional chains [#1012](https://github.com/asgardex/asgardex-desktop/pull/1012) [#1016](https://github.com/asgardex/asgardex-desktop/pull/1016)
- add charting and wallet chart integration [#1013](https://github.com/asgardex/asgardex-desktop/pull/1013) [#1015](https://github.com/asgardex/asgardex-desktop/pull/1015)
- add save JSON balances export with LP positions [#1019](https://github.com/asgardex/asgardex-desktop/pull/1019)

## Update/Fixes

- redesign TxModal with vertical step-based progress and pulse animation [#1024](https://github.com/asgardex/asgardex-desktop/pull/1024)
- fix SDK disposal error recovery [#1022](https://github.com/asgardex/asgardex-desktop/pull/1022)
- fix price level amount symbol display [#1020](https://github.com/asgardex/asgardex-desktop/pull/1020)
- fix XRD LP share value and clean up sidebar footer [#1014](https://github.com/asgardex/asgardex-desktop/pull/1014)
- fix deprecated MayaScan URLs, replace with explorer.mayachain.info [#1011](https://github.com/asgardex/asgardex-desktop/pull/1011)
- fix memory leaks, error handling, and remove dead code [#1006](https://github.com/asgardex/asgardex-desktop/pull/1006) [#1008](https://github.com/asgardex/asgardex-desktop/pull/1008)
- lazy-load LP pool shares only on Save JSON Balances click [#1027](https://github.com/asgardex/asgardex-desktop/pull/1027)

## Refactors

- extract reusable hooks and components from Swap.tsx [#1023](https://github.com/asgardex/asgardex-desktop/pull/1023)
- refactor EVM chain service and Ledger transaction factories [#1007](https://github.com/asgardex/asgardex-desktop/pull/1007) [#1009](https://github.com/asgardex/asgardex-desktop/pull/1009)

## Chores

- upgrade xchain packages [#1017](https://github.com/asgardex/asgardex-desktop/pull/1017) [#1026](https://github.com/asgardex/asgardex-desktop/pull/1026)

# 1.42.1

## Add

- add coin control for UTXO chains — select specific UTXOs for BTC, BCH, LTC, DOGE transactions [#990](https://github.com/asgardex/asgardex-desktop/pull/990)
- integrate xchainjs UTXO 2.1.0 with sendMax, enhanced UTXO selection, and typed errors [#983](https://github.com/asgardex/asgardex-desktop/pull/983)
- add THORName/MAYAName reverse lookup and modernize interact forms [#986](https://github.com/asgardex/asgardex-desktop/pull/986)
- enable SOL swaps on THORChain [#991](https://github.com/asgardex/asgardex-desktop/pull/991)

## Update/Fixes

- fix MAYA.MAYA support for swaps, LP deposits, pricing, and UI [#976](https://github.com/asgardex/asgardex-desktop/pull/976)
- fix loading from pools page bug [#995](https://github.com/asgardex/asgardex-desktop/pull/995)
- fix trade swap stale fee asset and unlock password error [#994](https://github.com/asgardex/asgardex-desktop/pull/994)
- fix coin control threading through Ledger IPC pipeline [#993](https://github.com/asgardex/asgardex-desktop/pull/993)
- fix THORName/MAYAName extraction bugs and add missing i18n keys [#989](https://github.com/asgardex/asgardex-desktop/pull/989)
- fix bugs across major component files [#984](https://github.com/asgardex/asgardex-desktop/pull/984)
- fix Tailwind v4 styling issues across codebase [#982](https://github.com/asgardex/asgardex-desktop/pull/982)
- update `@xchainjs/xchain-zcash` to 1.3.1 for Zcash NU6.1 consensus support [#975](https://github.com/asgardex/asgardex-desktop/pull/975) [#988](https://github.com/asgardex/asgardex-desktop/pull/988)
- upgrade xchain packages [#988](https://github.com/asgardex/asgardex-desktop/pull/988)

## Performance

- optimize React rendering with memoization and reduced re-renders [#978](https://github.com/asgardex/asgardex-desktop/pull/978)
- limit concurrent balance requests with batched reloading [#979](https://github.com/asgardex/asgardex-desktop/pull/979)
- optimize combineShares and pool detail lookups from O(n²) to O(n) [#980](https://github.com/asgardex/asgardex-desktop/pull/980)
- RxJS memory and retry optimizations [#981](https://github.com/asgardex/asgardex-desktop/pull/981)

## Chores

- upgrade Tailwind CSS from v3 to v4 [#977](https://github.com/asgardex/asgardex-desktop/pull/977)
- remove dead CRA artifacts, unused deps, and replace framer-motion with CSS [#992](https://github.com/asgardex/asgardex-desktop/pull/992)
- remove unused deps, upgrade theme package, replace hardcoded colors [#985](https://github.com/asgardex/asgardex-desktop/pull/985)
- update GH actions configuration [#973](https://github.com/asgardex/asgardex-desktop/pull/973)

# 1.42.0 (2026-02-04)

## Add

- add EVM gas multiplier setting in Expert Mode to adjust gas fees for transactions [#969](https://github.com/asgardex/asgardex-desktop/pull/969)
- add configurable EVM RPC endpoints in Expert Mode with per-network URL editing, validation, and health checks [#966](https://github.com/asgardex/asgardex-desktop/pull/966)
- add custom RPC URL support for Ledger transactions on EVM chains [#968](https://github.com/asgardex/asgardex-desktop/pull/968)

## Update/Fixes

- fix Chainflip service errors from blocking the application when temporarily unavailable [#971](https://github.com/asgardex/asgardex-desktop/pull/971)
- refactor balance reload logic to centralize wallet type determination [#967](https://github.com/asgardex/asgardex-desktop/pull/967)
- refactor enhanced client logic into shared factory to reduce code duplication [#965](https://github.com/asgardex/asgardex-desktop/pull/965)

# 1.41.5 (2025-12-12)

## Add

- add trade deposit modal for depositing assets into supported trading protocols [#955](https://github.com/asgardex/asgardex-desktop/pull/955)
- add LUSD and DAI asset support for ETH token pools [#943](https://github.com/asgardex/asgardex-desktop/pull/943)
- add transaction slideshow for tracking active swaps across multiple protocols [#941](https://github.com/asgardex/asgardex-desktop/pull/941)
- add collapsible swap view with detailed settings and transaction information [#948](https://github.com/asgardex/asgardex-desktop/pull/948)
- add manual refresh button for THOR balances and improved unstake controls [#957](https://github.com/asgardex/asgardex-desktop/pull/957)

## Update/Fixes

- fix XRP transaction status tracking for trade deposits
- fix ledger mode issues with manual recipient address entry [#942](https://github.com/asgardex/asgardex-desktop/pull/942)
- fix Arbitrum fee calculations and update xchainjs packages [#946](https://github.com/asgardex/asgardex-desktop/pull/946)
- fix Thorchain node address explorer navigation to use RuneScan [#951](https://github.com/asgardex/asgardex-desktop/pull/951)
- fix chainflip channel ID tracking and optimize quote fetch logic [#947](https://github.com/asgardex/asgardex-desktop/pull/947)
- remove affiliate fees from trade swaps for Thorchain and Mayachain [#952](https://github.com/asgardex/asgardex-desktop/pull/952)
- remove synth assets from asset selection [#945](https://github.com/asgardex/asgardex-desktop/pull/945)
- cleanup unused modules and dependencies [#950](https://github.com/asgardex/asgardex-desktop/pull/950)

# 1.41.4 (2025-11-21)

## Add

- add chainflip aggregator package update with boost option [#937](https://github.com/asgardex/asgardex-desktop/pull/937)
- add cacao pool UI [#931](https://github.com/asgardex/asgardex-desktop/pull/931)
- add import tokens UI [#932](https://github.com/asgardex/asgardex-desktop/pull/932)
- add custom ERC20 support [#927](https://github.com/asgardex/asgardex-desktop/pull/927)
- add synth warning for minting [#929](https://github.com/asgardex/asgardex-desktop/pull/929)

## Update/Fixes

- fix missing i18n translations [#935](https://github.com/asgardex/asgardex-desktop/pull/935)
- fix chain icon visibility for collapse open state [#936](https://github.com/asgardex/asgardex-desktop/pull/936)
- update unit tests for chain utils
- ready for new release [#926](https://github.com/asgardex/asgardex-desktop/pull/926)

# 1.41.3 (2025-10-27)

## Update/Fixes

- switch RPC providers, Ankr is no longer viable [#925](https://github.com/asgardex/asgardex-desktop/pull/925)
- update to default gas prices, improve loading for trade assets [#924](https://github.com/asgardex/asgardex-desktop/pull/924)

# 1.41.2 (2025-10-24)

## Add

- add Solana ledger support [#920](https://github.com/asgardex/asgardex-desktop/pull/920)
- add TRON USDT support

## Update/Fixes

- fix chainflip fees and add protocol helper [#922](https://github.com/asgardex/asgardex-desktop/pull/922)
- update prettier rules for Tailwind CSS
- update ESLint configuration and packages
- code cleanup and formatting improvements

# 1.41.1 (2025-10-16)

## Add

- add TRON ledger support
- add XRP ledger support
- add Mayachain ledger support

## Update/Fixes

- fix fee issue & add send state to send.shared [#909](https://github.com/asgardex/asgardex-desktop/pull/909)
- chainflip updates [#908](https://github.com/asgardex/asgardex-desktop/pull/908)
- add chainflip tracking components and logic [#907](https://github.com/asgardex/asgardex-desktop/pull/907)
- update build params

# 1.41.0 (2025-10-02)

## Add

- add XRP destination tag feature [#905](https://github.com/asgardex/asgardex-desktop/pull/905)
- add TRON client support [#902](https://github.com/asgardex/asgardex-desktop/pull/902)
- add transaction tracking for thorchain [#896](https://github.com/asgardex/asgardex-desktop/pull/896)

## Update/Fixes

- update send form logic with unified send view [#903](https://github.com/asgardex/asgardex-desktop/pull/903)
- add proper staple & bump aggregator package [#904](https://github.com/asgardex/asgardex-desktop/pull/904)
- update gaia to use inbound address for swap fees [#899](https://github.com/asgardex/asgardex-desktop/pull/899)
- final antd cleanup and package cleanup [#900](https://github.com/asgardex/asgardex-desktop/pull/900)
- update swap transaction modal [#894](https://github.com/asgardex/asgardex-desktop/pull/894)

# 1.40.9 (2025-09-12)

## Add

- add index & account options for ledger only mode [#886](https://github.com/asgardex/asgardex-desktop/pull/886)
- add derivation path support for UTXO chains [#838](https://github.com/asgardex/asgardex-desktop/pull/838)

## Update/Fixes

- complete antd removal and package cleanup [#885](https://github.com/asgardex/asgardex-desktop/pull/885)
- fix withdraw bug [#886](https://github.com/asgardex/asgardex-desktop/pull/886)
- modernize macOS notarization process [#884](https://github.com/asgardex/asgardex-desktop/pull/884)
- fix paragraph tag language conformity [#883](https://github.com/asgardex/asgardex-desktop/pull/883)
- form system migration from antd [#881](https://github.com/asgardex/asgardex-desktop/pull/881)
- update EVM chains to use proper gas estimation [#882](https://github.com/asgardex/asgardex-desktop/pull/882)
- various UI component migrations and improvements
- code cleanup and technical debt reduction

# 1.40.8 (2025-08-15)

## Add

- add restore wallet from phrase option [#872](https://github.com/asgardex/asgardex-desktop/pull/872)
- add provider icon for trade assets [#862](https://github.com/asgardex/asgardex-desktop/pull/862)
- add ledger only mode [#864](https://github.com/asgardex/asgardex-desktop/pull/864)

## Update/Fixes

- minor fixes and improvements [#876](https://github.com/asgardex/asgardex-desktop/pull/876)
- cleanup for ledger only mode [#875](https://github.com/asgardex/asgardex-desktop/pull/875)
- input migration [#873](https://github.com/asgardex/asgardex-desktop/pull/873)
- fixed banner issue [#871](https://github.com/asgardex/asgardex-desktop/pull/871)
- fix off-by-one error in dust threshold [#870](https://github.com/asgardex/asgardex-desktop/pull/870)
- fix get pool [#868](https://github.com/asgardex/asgardex-desktop/pull/868)
- tooltip migration [#867](https://github.com/asgardex/asgardex-desktop/pull/867)
- antd row/col removal [#863](https://github.com/asgardex/asgardex-desktop/pull/863)
- ui improvements [#862](https://github.com/asgardex/asgardex-desktop/pull/862)
- radio migration [#861](https://github.com/asgardex/asgardex-desktop/pull/861)

# 1.40.7 (2025-08-15)

## Add

- add mayachain trade assets [#855](https://github.com/asgardex/asgardex-desktop/pull/855)

## Update/Fixes

- copy label migration [#857](https://github.com/asgardex/asgardex-desktop/pull/857)
- alert migration [#856](https://github.com/asgardex/asgardex-desktop/pull/856)
- collapse migration [#854](https://github.com/asgardex/asgardex-desktop/pull/854)
- spin migration [#853](https://github.com/asgardex/asgardex-desktop/pull/853)
- filter menu removal [#852](https://github.com/asgardex/asgardex-desktop/pull/852)
- Update Yarn Version [#851](https://github.com/asgardex/asgardex-desktop/pull/851)
- merge maya eth and tc whitelist [#847](https://github.com/asgardex/asgardex-desktop/pull/847)
- update warning and error view [#844](https://github.com/asgardex/asgardex-desktop/pull/844)

# 1.40.6 (2025-07-29)

## Add

- Enhance TCY screen [#829](https://github.com/asgardex/asgardex-desktop/pull/829)
- Update route logic on swap page [#830](https://github.com/asgardex/asgardex-desktop/pull/830)
- Update default slip tolerance to 5% [#834](https://github.com/asgardex/asgardex-desktop/pull/834)

## Update/Fixes

- Fix white screen issues [#829](https://github.com/asgardex/asgardex-desktop/pull/829)
- Update xchainjs deps [#831](https://github.com/asgardex/asgardex-desktop/pull/831)
- Antd and styled components removal [#842](https://github.com/asgardex/asgardex-desktop/pull/842)
- Enhanced error handling and messaging [#841](https://github.com/asgardex/asgardex-desktop/pull/841)

# 1.40.5 (2025-07-19)

## Add

- Add Back button at no wallet view [#816](https://github.com/asgardex/asgardex-desktop/pull/816)
- Complete Tcy claim / stake / unstake [#785](https://github.com/asgardex/asgardex-desktop/pull/785)

## Update/Fixes

- Fix Ledger Address verify function & HD deriv paths [#822](https://github.com/asgardex/asgardex-desktop/pull/822)
- Fix chainflip swaps [#810](https://github.com/asgardex/asgardex-desktop/pull/810)
- Fix preview only swaps [#815](https://github.com/asgardex/asgardex-desktop/pull/815)
- Migrate from antd to tanstack [#814](https://github.com/asgardex/asgardex-desktop/pull/814)

# 1.40.4 (2025-07-3)

## Add

## Update/Fixes

- Fix Ruji swaps [#808](https://github.com/asgardex/asgardex-desktop/pull/808)
- Fix chainflip swaps [#810](https://github.com/asgardex/asgardex-desktop/pull/810)

# 1.40.3 (2025-06-28)

## Add

- Add Ripple [#781](https://github.com/asgardex/asgardex-desktop/pull/781)
- Add tolerance adjustment to streaming params [#799](https://github.com/asgardex/asgardex-desktop/pull/799)
- Add price of asset in Asset Detail [#787](https://github.com/asgardex/asgardex-desktop/pull/787)

## Update/Fixes

- Fix Ruji [#802](https://github.com/asgardex/asgardex-desktop/pull/802)
- Fix target asset list [#803](https://github.com/asgardex/asgardex-desktop/pull/803)

# 1.40.2 (2025-06-20)

## Update/Fixes

- Fix bundle conflict [#784](https://github.com/asgardex/asgardex-desktop/pull/784)
- Update bonds route view [#783](https://github.com/asgardex/asgardex-desktop/pull/783)
- update trade swap tolerance [#779](https://github.com/asgardex/asgardex-desktop/pull/779)
- fix asset select and switch button [#777](https://github.com/asgardex/asgardex-desktop/pull/777)
- headless migration [#772](https://github.com/asgardex/asgardex-desktop/pull/772)

## Add

- Add Zcash [#770](https://github.com/asgardex/asgardex-desktop/pull/770)

# 1.40.1 (2025-06-28)

## Update/Fixes

- enhance wallet creation flow [#745](https://github.com/asgardex/asgardex-desktop/pull/745)
- update to react 18 [#725](https://github.com/asgardex/asgardex-desktop/pull/725)
- styled components removal [#756](https://github.com/asgardex/asgardex-desktop/pull/756)

## Add

- Added cardano package [#623](https://github.com/asgardex/asgardex-desktop/pull/623)

# 1.40.0 (2025-5-28)

## Update/Fixes

- update imports remove duplicates [#733](https://github.com/asgardex/asgardex-desktop/pull/733)
- fixed logic for token send & ldger [#732](https://github.com/asgardex/asgardex-desktop/pull/732)
- fix logic for CJS modules [#726](https://github.com/asgardex/asgardex-desktop/pull/726)
- migrate from CRA-react scripts to Vite [#698](https://github.com/asgardex/asgardex-desktop/pull/698)

## Add

- Add protocol select for swaps [#737](https://github.com/asgardex/asgardex-desktop/pull/737)
- Add logic for tcy staking [#694](https://github.com/asgardex/asgardex-desktop/pull/694)

# 1.30.5 (2025-4-28)

## Update/Fixes

- update xchain-packages [#671](https://github.com/asgardex/asgardex-desktop/pull/673)
- performance improvements to mayachain quotes [#671](https://github.com/asgardex/asgardex-desktop/pull/673)
- remove saver features for Thorchain & Mayachain. Support for TCY coming [#677](https://github.com/asgardex/asgardex-desktop/pull/677)

## Add

- adding secured asset support [#670](https://github.com/asgardex/asgardex-desktop/pull/670)

# 1.30.4 (2025-3-28)

## Update/Fixes

- Update midgard mayachain endpoint URL [#657](https://github.com/asgardex/asgardex-desktop/pull/658)

# 1.30.3 (2025-3-28)

## Add

- Language support Korean [#631](https://github.com/asgardex/asgardex-desktop/pull/632)
- Add Chainflip quoting & swapping [#495](https://github.com/asgardex/asgardex-desktop/pull/495)
- Add BOND UNBOND support for MayaChain [#636](https://github.com/asgardex/asgardex-desktop/pull/636)

## Update/Fixes

- fix synth fee issue [#622](https://github.com/asgardex/asgardex-desktop/pull/622)
- fix Evm token helper function [#635](https://github.com/asgardex/asgardex-desktop/pull/635)
- fix Provider err BSC / AVAX [#641](https://github.com/asgardex/asgardex-desktop/pull/641)
- Update bonds view [#612](https://github.com/asgardex/asgardex-desktop/pull/612)
- fix synth issue Mayachain [#624](https://github.com/asgardex/asgardex-desktop/pull/624)
- Update interact form MayaChain & Thorchain [#644](https://github.com/asgardex/asgardex-desktop/pull/644)

# 1.30.2 (2025-1-17)

## Add

- min threshold dust amount check [#590](https://github.com/asgardex/asgardex-desktop/pull/591)
- add maya price to total wallet balance [#599](https://github.com/asgardex/asgardex-desktop/pull/599)

## Updates/Fixes

- removed all loan/lending logic [#603](https://github.com/asgardex/asgardex-desktop/pull/604)
- update Aggregator route info [#600](https://github.com/asgardex/asgardex-desktop/pull/602)
- fix token router approval flow [#601](https://github.com/asgardex/asgardex-desktop/pull/601)

# 1.30.1 (2025-1-17)

## add

- support for reading secured asset balances [#573](https://github.com/asgardex/asgardex-desktop/pull/576)

## Updates/Fixes

- fix small swap interface UI issues [#573](https://github.com/asgardex/asgardex-desktop/pull/576)
- update quote logic [#579](https://github.com/asgardex/asgardex-desktop/pull/579)
- add support for Secured Asset view & quotes [#583](https://github.com/asgardex/asgardex-desktop/pull/583)
- Update swapping support for basechain [#583](https://github.com/asgardex/asgardex-desktop/pull/583)
- fix interact view node address check [#583](https://github.com/asgardex/asgardex-desktop/pull/583)
- update fee estimates for inbound pool transactions [#588](https://github.com/asgardex/asgardex-desktop/pull/588)

# 1.30.0 (2024-12-16)

## add

- coingecko price feed for assets not it pools [#541](https://github.com/asgardex/asgardex-desktop/pull/541)
- Add Linux screen scaling [#534](https://github.com/asgardex/asgardex-desktop/pull/534)
- Add Trade asset quick withdraw [#544](https://github.com/asgardex/asgardex-desktop/pull/554)

## Updates/Fixes

- Dex switch deprecated no longer available [#544](https://github.com/asgardex/asgardex-desktop/pull/544)
- use Aggregator package to fetch quotes [#506](https://github.com/asgardex/asgardex-desktop/pull/506)
- allow testing of stagenet rune for ledger on asgardex [#562](https://github.com/asgardex/asgardex-desktop/pull/562)
- fix utxo send bug & update xchain clients [#568](https://github.com/asgardex/asgardex-desktop/pull/568)
- Updated UI to show correct outbound fee [#565](https://github.com/asgardex/asgardex-desktop/pull/565)
- updated Stagenet support to THORChain ledger [#562](https://github.com/asgardex/asgardex-desktop/pull/562)
- Only Mayachain supports Synthetic assets for swapping [#564](https://github.com/asgardex/asgardex-desktop/pull/564)

# 1.22.9 (2024-11-26)

## add

## Updates/Fixes

- remove memo (short asset) adjustment from tradeasset swaps [#496](https://github.com/asgardex/asgardex-desktop/pull/496)
- trade asset memo thornode error & swap input issue [#498](https://github.com/asgardex/asgardex-desktop/pull/498)
- remove affiliate and bps for stagenet swaps [#500](https://github.com/asgardex/asgardex-desktop/pull/500)
- fix earn disabled submit button [#481](https://github.com/asgardex/asgardex-desktop/pull/501)
- For stagenet don't apply affiliate or thorname [#512](https://github.com/asgardex/asgardex-desktop/pull/515)
- fix BCH client issue [#512](https://github.com/asgardex/asgardex-desktop/pull/499)
- fix dash assertion error [#521](https://github.com/asgardex/asgardex-desktop/pull/521)

# 1.22.8 (2024-11-05)

## add

- solana client [#439](https://github.com/asgardex/asgardex-desktop/pull/447)
- base client [#444](https://github.com/asgardex/asgardex-desktop/pull/458)
- buy & update MayaNames [#322](https://github.com/asgardex/asgardex-desktop/pull/467)

## Updates/Fixes

- update bonds view under wallet tab [#445](https://github.com/asgardex/asgardex-desktop/pull/452)
- fixed the color of tx timer [#459](https://github.com/asgardex/asgardex-desktop/pull/459)
- redesign token whitelist modal [#465](https://github.com/asgardex/asgardex-desktop/pull/465)
- remove assets from icon in settings [#469](https://github.com/asgardex/asgardex-desktop/pull/464)
- update base affiliate fee & interact form memo check [#468](https://github.com/asgardex/asgardex-desktop/pull/464)

# 1.22.7 (2024-10-24)

## Updates/Fixes

- fixed ledger trade asset bug [#427](https://github.com/asgardex/asgardex-desktop/pull/428)
- fixed cosmos url [#413](https://github.com/asgardex/asgardex-desktop/pull/418)
- fixed btc/ uxto max send [#434](https://github.com/asgardex/asgardex-desktop/pull/437)
- fixed deposit page bug [#426](https://github.com/asgardex/asgardex-desktop/pull/430)
- update error handling in savers [#424](https://github.com/asgardex/asgardex-desktop/pull/441)

# 1.22.6 (2024-10-6)

## Updates/Fixes

- fixed Maya.maya send [#378](https://github.com/asgardex/asgardex-desktop/pull/379)
- fix Evm deriv paths [#](https://github.com/asgardex/asgardex-desktop/pull/379)
- fix ledger approve [#390](https://github.com/asgardex/asgardex-desktop/pull/379)
- fix Cosmos Send Form [#391](https://github.com/asgardex/asgardex-desktop/pull/392)
- add trade Asset Handling [#381](https://github.com/asgardex/asgardex-desktop/pull/384)
- update Unlock Wallet Form [#395](https://github.com/asgardex/asgardex-desktop/pull/395)
- temp fix for PEPE decimals [#387](https://github.com/asgardex/asgardex-desktop/pull/402)

# 1.22.5 (2024-09-6)

## Add

- re-design application layout[#357](https://github.com/asgardex/asgardex-desktop/pull/357)

## Updates/Fixes

- Add trade asset table [#321](https://github.com/asgardex/asgardex-desktop/pull/322)
- add saved address to send screen [#343](https://github.com/asgardex/asgardex-desktop/pull/349)
- Update cosmos to fix client [#55](https://github.com/asgardex/asgardex-desktop/pull/358)
- fix asset mismatch and lp retrieval tool [350](https://github.com/asgardex/asgardex-desktop/pull/351)
- redesign swap screen [#359](https://github.com/asgardex/asgardex-desktop/pull/359)
- redesign asset select modal [#362](https://github.com/asgardex/asgardex-desktop/pull/362)
- Updated electron package [electron](https://github.com/asgardex/asgardex-desktop/pull/360)
- Added chain Radix [#294](https://github.com/asgardex/asgardex-desktop/pull/363)
- Auto bond | node provider address checking [#348](https://github.com/asgardex/asgardex-desktop/pull/354)
- Remove Swapping to synths, Target asset cannot be synth [#373](https://github.com/asgardex/asgardex-desktop/pull/364)

# 1.22.4 (2024-09-6)

## Updates/Fixes

- fix config for thorchain ledger [#344](https://github.com/asgardex/asgardex-desktop/pull/345)

# 1.22.3 (2024-09-5)

## Updates/Fixes

- fix mapping error for evmHdmode [#335](https://github.com/asgardex/asgardex-desktop/pull/336)
- fix rpc mapping in client [#342](https://github.com/asgardex/asgardex-desktop/pull/341)

## Add

- Rune Pool Features added [#310](https://github.com/asgardex/asgardex-desktop/pull/338)
- Add save trusted address v1 [#328](https://github.com/asgardex/asgardex-desktop/pull/341)

# 1.22.2 (2024-08-28)

## Updates/Fixes

- Update whitelists for evm [#325](https://github.com/asgardex/asgardex-desktop/pull/326)
- Update Arb consts
- Update bonding tools [#327](https://github.com/asgardex/asgardex-desktop/pull/330)

## Add

- Lending UI [#10](https://github.com/asgardex/asgardex-desktop/pull/286)

# 1.22.1 (2024-08-15)

## Updates/Fixes

- Bond tools update [#309](https://github.com/asgardex/asgardex-desktop/pull/315)
- Mayachain synth warning [#311](https://github.com/asgardex/asgardex-desktop/pull/315)

## Add

- Chain enabled disable [#281](https://github.com/asgardex/asgardex-desktop/pull/312)
- Added erc20 manual add [#313](https://github.com/asgardex/asgardex-desktop/pull/314)

# 1.22.0 (2024-07-29)

## Updates/Fixes

- Fix address indexing issue with ledger [#300](https://github.com/asgardex/asgardex-desktop/pull/300)
- Fix bsc usdt not showing [#304](https://github.com/asgardex/asgardex-desktop/pull/305)
- Fix usdt usdt crash [#305](https://github.com/asgardex/asgardex-desktop/pull/306)
- Fix white screen on bondtab [#301](https://github.com/asgardex/asgardex-desktop/pull/307)

## Add

- Streaming added to MayaChain swaps [#305](https://github.com/asgardex/asgardex-desktop/pull/306)

# 1.21.9 (2024-06-15)

## Updates/Fixes

- Update Asset table UI [#275](https://github.com/asgardex/asgardex-desktop/pull/276)
- Add MayaMidgard editable url to Advanced [#236](https://github.com/asgardex/asgardex-desktop/pull/277)
- Code Clean up and more extrapolation [#278](https://github.com/asgardex/asgardex-desktop/pull/279)
- Added accounts to ledger [#130](https://github.com/asgardex/asgardex-desktop/pull/282)
- Fix asset sorting [#287](https://github.com/asgardex/asgardex-desktop/pull/288)
- Fix arb erc20 swapping bug [#271](https://github.com/asgardex/asgardex-desktop/pull/291)

# 1.21.8 (2024-06-03)

## Updates/Fixes

- Fix UTXO send price fetch [#256](https://github.com/asgardex/asgardex-desktop/pull/257)
- Fix Maya lp Bugs & BSC.USDT [#255](https://github.com/asgardex/asgardex-desktop/pull/258)
- Update Thornode Ledger to use ClientLedger from xchainjs [#259](https://github.com/asgardex/asgardex-desktop/pull/260)
- Disable Unbonding if node is active [#233](https://github.com/asgardex/asgardex-desktop/pull/263)
- Fix no provider able to get balance [#264](https://github.com/asgardex/asgardex-desktop/pull/272)

# 1.21.7 (2024-05-23)

# Add

- Slip tolerance to Maya swaps [#226](https://github.com/asgardex/asgardex-desktop/pull/237)

## Updates/Fixes

- Fix Arb Approval [#210](https://github.com/asgardex/asgardex-desktop/pull/210)
- Remove BNB Bep2Chain & Client [#199](https://github.com/asgardex/asgardex-desktop/pull/200)
- Fix Quote swap White page error [#216](https://github.com/asgardex/asgardex-desktop/pull/216)
- Fix Master ReadMe [#214](https://github.com/asgardex/asgardex-desktop/pull/222)
- Update AVAX BSC whitelists [#220](https://github.com/asgardex/asgardex-desktop/pull/220)
- Fix Maya Asset pricing [#220](https://github.com/asgardex/asgardex-desktop/pull/220)
- Fix Cosmos Client & added Cosmos Ledger [#212](https://github.com/asgardex/asgardex-desktop/pull/213)
- Update Dropdown action menu [#194](https://github.com/asgardex/asgardex-desktop/pull/223)
- Update poolAddress & pooldetail logic for all Sends [#227](https://github.com/asgardex/asgardex-desktop/pull/232)
- Fix EVM send Dollar value bug [#230](https://github.com/asgardex/asgardex-desktop/pull/231)
- Fix Mayachain liquidity charts & stats [#224](https://github.com/asgardex/asgardex-desktop/pull/234)
- Improve Asset page performance & update Total title [#225](https://github.com/asgardex/asgardex-desktop/pull/238)
- Update Mac Os Notarization logic [#242](https://github.com/asgardex/asgardex-desktop/pull/243)
- Fix cpu hogging, reduced fetches [#246](https://github.com/asgardex/asgardex-desktop/pull/251)
- Fixed transaction modal hanging [#192](https://github.com/asgardex/asgardex-desktop/pull/252)

# 1.21.6 (2024-04-24)

# Add

- Add Arbitrum [#189](https://github.com/asgardex/asgardex-desktop/issues/189)
- Add Import option [#193 #190](https://github.com/asgardex/asgardex-desktop/issues/193)
- Add Ledger functions for Dash [#207](https://github.com/asgardex/asgardex-desktop/issues/207)
- Add EVM ledger clients [#206](https://github.com/asgardex/asgardex-desktop/issues/206)

## Updates/Fixes

- Clear source input amount when changing asset [#187](https://github.com/asgardex/asgardex-desktop/issues/187)
- Fixed ERC Approval for Ledger [#166](https://github.com/asgardex/asgardex-desktop/issues/166)
- Update UXTO fee collection for swaps [#202](https://github.com/asgardex/asgardex-desktop/issues/205)
- Swap: Clear source input amount when changing source asset [#187](https://github.com/asgardex/asgardex-desktop/issues/187)
- Ability to add new (existing) Keystore wallet [#190](https://github.com/asgardex/asgardex-desktop/issues/190)
- FIX: FeeswithRates [#205](https://github.com/asgardex/asgardex-desktop/issues/205)

# 1.21.5 (2024-03-28)

## Add

- Add MayaNode support on Bonds Tab [#175](https://github.com/asgardex/asgardex-desktop/issues/175)
- Increase min saw amount before affiliate fee [#155](https://github.com/asgardex/asgardex-desktop/issues/155)

## Updates/Fixes

- RUNE Depost: Bond -> Memo not sent. [#185](https://github.com/asgardex/asgardex-desktop/issues/185)
- Pending assets found' mistakenly suggests both assets should be RUNE [#174](https://github.com/asgardex/asgardex-desktop/issues/174)
- BNB (and AVAX) Fee outside bounds [#183](https://github.com/asgardex/asgardex-desktop/issues/183)
- Remove the limit of 1 BTC (and any other limits for other token/coin) for viewing the preview of the quotes [#186](https://github.com/asgardex/asgardex-desktop/issues/186)

# 1.21.4 (2024-03-15)

## Add

- Maya LP Support

## Updates/Fixes

- Re Order Wallet Assets [#170](https://github.com/asgardex/asgardex-desktop/issues/170)
- Fix: Lpshares Tab [#167](https://github.com/asgardex/asgardex-desktop/issues/167)
- Specify which Dex when there is a Chain Halt [#172](https://github.com/asgardex/asgardex-desktop/issues/172)

# 1.21.3 (2024-03-11)

## Add

- Please add ability to complete an LP add [#153](https://github.com/asgardex/asgardex-desktop/issues/153)
- Add Pending Tx into history [#75](https://github.com/asgardex/asgardex-desktop/issues/75)
- Fix ledger send and deposit functions [#72](https://github.com/asgardex/asgardex-desktop/issues/72)
- Update: BTC ledger [#156](https://github.com/asgardex/asgardex-desktop/issues/156)
- Swap errors from thornode not showing [#159](https://github.com/asgardex/asgardex-desktop/issues/159)
- Add Expand and Collapse All - Wallets [#165](https://github.com/asgardex/asgardex-desktop/issues/165)

## Updates/Fixes

- PR [Fixing RU and FR translations #163](https://github.com/asgardex/asgardex-desktop/pull/163) @TreefeedXavier
- PR [Added ES (Espaniol) localization](https://github.com/asgardex/asgardex-desktop/pull/164) @TreefeedXavier

# 1.21.2 (2024-02-13)

## Add

- Add: Privacy mode for savers [#128](https://github.com/asgardex/asgardex-desktop/issues/128)
- Add Kuji wallet function only [#144](https://github.com/asgardex/asgardex-desktop/issues/144)

## Update/Fixes

- Compress Send Screens [#145](https://github.com/asgardex/asgardex-desktop/issues/145)
- Withdraw lp bug [#147](https://github.com/asgardex/asgardex-desktop/issues/147)
- MAYATx route [#146](https://github.com/asgardex/asgardex-desktop/issues/146)
- Maya.Maya Asset send bug [#152](https://github.com/asgardex/asgardex-desktop/issues/152)
- Readme update
- Package Updates

# 1.21.1 (2024-01-24)

## Add

- Maya Dex Integration [#136](https://github.com/asgardex/asgardex-desktop/issues/136)
- Add Dash Wallet Functions only [#127](https://github.com/asgardex/asgardex-desktop/issues/127)

## Updates/Fixes

- Update Electron and supported Nodejs version [#82](https://github.com/asgardex/asgardex-desktop/issues/82)
- Multiple account/wallet support [#109](https://github.com/asgardex/asgardex-desktop/issues/109)
- Swap: min affiliate threshold [#138](https://github.com/asgardex/asgardex-desktop/issues/138)
- Send: force memo swap fees [#135](https://github.com/asgardex/asgardex-desktop/issues/135)
- Swap to BTC.BTC to BTC/BTC [#137](https://github.com/asgardex/asgardex-desktop/issues/137)
- usdt to wbtc or eth error [#133](https://github.com/asgardex/asgardex-desktop/issues/133)

# 1.21.0 (2023-12-18)

## Updates/Fixes

- Unbond sends amount in RUNE [#121](https://github.com/asgardex/asgardex-desktop/issues/121)
- Update send screen [#85](https://github.com/asgardex/asgardex-desktop/issues/85)
- Minior Bugs fixes

# 1.20.9 (2023-12-13)

## Add

- Fix ledger send and deposit functions [#72](https://github.com/asgardex/asgardex-desktop/issues/72) - AVAX and BSC
- Add: Privacy mode [#113](https://github.com/asgardex/asgardex-desktop/issues/113) (Savers to be added)

## Updates/Fixes

- Add up Savers Total Value, like LP Total Value[#81](https://github.com/asgardex/asgardex-desktop/issues/81)
- API key fix
- Minior Bugs fixes

# 1.20.8 (2023-12-13)

## Add

- Add Hindi language support [#101](https://github.com/asgardex/asgardex-desktop/issues/101)
- Add Maya Chain Support - Wallet functions only [#92](https://github.com/asgardex/asgardex-desktop/issues/92)

## Updates/Fixes

- Approve is not shown when changing coins [#59](https://github.com/asgardex/asgardex-desktop/issues/59)
- Avalanche not loading in Asgardex [#97](https://github.com/asgardex/asgardex-desktop/issues/97)
- Estimate Swap without un-locking wallet [#94](https://github.com/asgardex/asgardex-desktop/issues/94)
- Estimate Swap without wallet bug [#98](https://github.com/asgardex/asgardex-desktop/issues/98)
- BTC Value min value does not match the estimated fee [#99](https://github.com/asgardex/asgardex-desktop/issues/99)
- Add translations for Savers Screen [#108](https://github.com/asgardex/asgardex-desktop/issues/108)
- Make Synths more visible in drop-down [#102](https://github.com/asgardex/asgardex-desktop/issues/102)
- Fix ledger send and deposit functions [#72](https://github.com/asgardex/asgardex-desktop/issues/72)

# 1.20.7 (2023-11-21)

## Updates/Fixes

- Display Savers From a Ledger [#40](https://github.com/asgardex/asgardex-desktop/issues/40)
- Savers page not showing ledger saver [#68](https://github.com/asgardex/asgardex-desktop/issues/68)
- Savers Withdraw Outbound time not displayed [#69](https://github.com/asgardex/asgardex-desktop/issues/69)
- Update xhcainjs clients [#76](https://github.com/asgardex/asgardex-desktop/issues/76)
- Change Block Interval Range [#78](https://github.com/asgardex/asgardex-desktop/issues/78)
- Ledger issue, swapping synths [#93](https://github.com/asgardex/asgardex-desktop/issues/93)
- Delimiter for THORNames memo in Thorchain-query [#90](https://github.com/asgardex/asgardex-desktop/issues/90)
- ETH Error when low ETH balance [#86](https://github.com/asgardex/asgardex-desktop/issues/86)
- Estimate Swap without unlocking wallet [#94](https://github.com/asgardex/asgardex-desktop/issues/94)
- Force-click Thorname when sending to a Thorname. [#95](https://github.com/asgardex/asgardex-desktop/issues/95)
- Snowtrace will be discontinued [#89](https://github.com/asgardex/asgardex-desktop/issues/89)
- Track transactions [#67](https://github.com/asgardex/asgardex-desktop/issues/67)
- Update send screen [#85](https://github.com/asgardex/asgardex-desktop/issues/85) - Amount in USD

# 1.20.6 (2023-11-01)

## Add

- Show IP address [#28](https://github.com/asgardex/asgardex-desktop/issues/28)
- ADD: AVAX & BSC [#4](https://github.com/asgardex/asgardex-desktop/issues/4)
- Add THORName Support for sending Tx [#6](https://github.com/asgardex/asgardex-desktop/issues/6) (thor addresses only)
- USDC not displayed for Savers (or non native assets - e.g. Savers) [#52](https://github.com/asgardex/asgardex-desktop/issues/52)
- Savers with Ledger [#40](https://github.com/asgardex/asgardex-desktop/issues/40) ETH Only
- ADD Thorname management[#65](https://github.com/asgardex/asgardex-desktop/issues/65)

## Update / Fix

- Ledger tx gives 403 Error [#62](https://github.com/asgardex/asgardex-desktop/issues/62)
- Update Bond and Unbond to support pooled Nodes [#43](https://github.com/asgardex/asgardex-desktop/issues/43)
- USDC dollar value not displayed [#51](https://github.com/asgardex/asgardex-desktop/issues/51) (Swap page)
- Bug: Cannot add ETH via Ledger to savers [#48](https://github.com/asgardex/asgardex-desktop/issues/48)
- BUG: Saver % 100x too low [#58](https://github.com/asgardex/asgardex-desktop/issues/58)
- Stable savers do not appear [#61](https://github.com/asgardex/asgardex-desktop/issues/61)
- BTC Client won't send max amount [#56](https://github.com/asgardex/asgardex-desktop/issues/56)
- Add USD amount for Approve [#46](https://github.com/asgardex/asgardex-desktop/issues/46)
- Add check for quote endpoint expiry [#32](https://github.com/asgardex/asgardex-desktop/issues/32)
- USDC dollar value not displayed [#51](https://github.com/asgardex/asgardex-desktop/issues/51)
- BUG: Unbond no amount in memo [#57](https://github.com/asgardex/asgardex-desktop/issues/57)
- Ledger tx gives 403 Error [#62](https://github.com/asgardex/asgardex-desktop/issues/62)

## Internal

- Update xchainjs packages

# 1.20.5 (2023-10-03)

## Update / Fix

- Bond and Unbond not looking at RUNE balance [#44](https://github.com/asgardex/asgardex-desktop/issues/44)
- Implement Updated Transaction Tracking [#23](https://github.com/asgardex/asgardex-desktop/issues/23)
- Add: Deposit and Savers Option on wallet view [#30](https://github.com/asgardex/asgardex-desktop/issues/30)
- FIX: USDC swap before quote shows wrong fee decimals [#39](https://github.com/asgardex/asgardex-desktop/issues/39)
- Add liquidity fee for earn [#35](https://github.com/asgardex/asgardex-desktop/issues/35)
- Change refresh function on wallet [#47](https://github.com/asgardex/asgardex-desktop/issues/47)
- Format Wallet: Savers position# [34](https://github.com/asgardex/asgardex-desktop/issues/34)
- BUG: High fee issue with BTC swaps from a Ledger address [#45](https://github.com/asgardex/asgardex-desktop/issues/45)
- BUG: 24 Vol not being displayed (was working in prev version) [#50](https://github.com/asgardex/asgardex-desktop/issues/50)
- BUG: Get 404 when looking at LP Shares [#53](https://github.com/asgardex/asgardex-desktop/issues/53)

## Internal

- Add new blockcypher API Key [#49](https://github.com/asgardex/asgardex-desktop/issues/49)
- Remove dependency on @thorchain/asgardex-util [#33](https://github.com/asgardex/asgardex-desktop/issues/33)
- Remove Asym references from AsgardEx [#36](https://github.com/asgardex/asgardex-desktop/issues/36)
- REMOVE: Asgardex-midgard replace with xchain-midgard [#13](https://github.com/asgardex/asgardex-desktop/issues/33)
- Update packages [#42](https://github.com/asgardex/asgardex-desktop/issues/42)
- Updates to MsgDeposit page

# 1.20.4 (2023-09-08)

## Add

- [ADD: Savers withdraw] [#20](https://github.com/asgardex/asgardex-desktop/issues/20)
- [Add Affiliate tracking for Savers] [#22](https://github.com/asgardex/asgardex-desktop/issues/22)
- [Add: Savers Tab] [#31](https://github.com/asgardex/asgardex-desktop/issues/31)

## Update / Fix

- [ADD: Better TX Page View/Copy] [#15](https://github.com/asgardex/asgardex-desktop/issues/15)
- 'Shares' renamed to 'LP Shares'
- [Wallet View no function for USDC] [#21](https://github.com/asgardex/asgardex-desktop/issues/21)
- Updated Swap Details and Earn / Withdraw Details
- [Update Swap SS price efficiency and bar to reflect user input] [#26](https://github.com/asgardex/asgardex-desktop/issues/26)
- [Error NO PROVIDER ABLE TO GET BALANCE] [#19](https://github.com/asgardex/asgardex-desktop/issues/19)

## Internal

- [REMOVE: Upgrade function] [#24](https://github.com/asgardex/asgardex-desktop/issues/24)
- Add sliders to Savers Earn and Withdraw
- Changed default exploer from viewblock to thorchain.net
- Note: Ledger not fully supported for Savers [#15](https://github.com/asgardex/asgardex-desktop/issues/15)

# 1.20.3 (2023-08-26)

## Add

- [Savers] [#3](https://github.com/asgardex/asgardex-desktop/issues/3) - Earn only. No Affiliate.

## Update

- Streaming interface improvements
  - Slider Interval / Max 10 blocks. Default is 3.
  - Slider Quantity > Sub swap selection.
  - More details around Streaming Info, e.g. Swap time.

## Fix

- Streaming Dark mode style adjustment - On loading new wallet and not connected to internet display thor address.
- Error producing THORNode address with no Internet connection.

## Internal

- xchainjs/xchain-thorchain-query dependency updated
- xchainjs/xchain-thornode dependency updated to use latest version of THORNode.

# 1.20.2 (2023-08-21)

## Add

- [Streaming Swaps](Add) [#2](https://github.com/asgardex/asgardex-desktop/issues/2)
  - User can now add to any of the savers pools
  - Including the stables e.g USDC

## Internal

- Slider works on interval only, as follows
  - Slider < 1 % `:Limit/0/0` is used. Normal swap with limit, no streaming.
  - Slider > 1 and < 70 % `:0/1/0` is used. No limit, THORNode works out swap quantity.
  - Slider >= 70 and <= 100 % `:0/5/0` is used. No limit, THORNode works out swap quantity.
- force electron version 20.3.8 for node-hid
- xchainjs/xchain-thorchain dependency updated
- Updated affiliate fee to dosplay price and amount
- Fixed 'AJAX ERROR 803' in Shares by adding 500 ms delay

# 1.20.1 (2023-08-14)

## Update

- Fixed [Sending Synths Issue] [#5](https://github.com/asgardex/asgardex-desktop/issues/5)
- Reduced Affiliate Fee to 10 bps
- Fixed Slip Issue
- Fixed Issues in Swap Details.

# 1.20.0 (2023-08-11)

## Add

- [Synths Support] [#2545](https://github.com/thorchain/asgardex-electron/issues/2545)
- Affiliate Fee of 30 bps

## Update

- Quotes are now fetched from the Quote Endpoint using the xchainjs query package.
- Upgraded to the latest thorchain and cosmos xchain client packages..
- Added Synths to the asset list.
- Introduced Slip tolerance to quote request for enhanced price protection.
- Enabled [Savers UI] [#2485](https://github.com/thorchain/asgardex-electron/pull/2485) - read-only access.
- Changed 2 to 4 decimal points on the output amount.

## Internal

- Integrated xchain-thorchain-query and its related dependencies to fetch data from the quote endpoint.
- Integrated latest xchain-thornode to utilise the latest THORNode version (v116).
- Adjusted routing to accommodate synths, which is essential for [Savers] [#2431](https://github.com/thorchain/asgardex-electron/issues/2431).
- Updated routing to support synths, utilising `replace('/', '_synth_')`.
- Upgraded and activated Savers Routing for Earn and Withdrawal.
- Adjusted Asgard Midgard to comprehend Synths.
- Replaced Inbound and Outbound fees with references to Inbound_address or the Quote endpoint, and removed the flat 3 \* inbound fee.
- Enhanced the Mimir detection logic to identify functionality pauses more effectively.
- Added Affiliate Fee is 30 bps and uses THORName dx

# 1.19.2 (2023-06-30)

## Internal

-Updates xchain-thorchain package due to gas issue.

# 1.19.1 (2023-04-11)

## Internal

-Updates/refactor to support latest xchain updates for UTXO support. Keystore clients and ledger code updated.

# 1.19.0 (2023-01-xx)

## Add

- [Savers] UI [#2485](https://github.com/thorchain/asgardex-electron/pull/2485)

## Update

- [Swap] Price slip [#2519](https://github.com/thorchain/asgardex-electron/pull/2519)
- RU translation for deposit.ts by @TreefeedXavier [#2520](https://github.com/thorchain/asgardex-electron/pull/2520)
- [Swap] Re-introduce slider [#2522](https://github.com/thorchain/asgardex-electron/pull/2522)
- [Wallet] Handle Binance API limits (error 429) [#2523](https://github.com/thorchain/asgardex-electron/pull/2523)
- Upgrade to latest Midgard@2.12.2 [#2524](https://github.com/thorchain/asgardex-electron/pull/2524),
- Upgrade types / endpoints to latest THORNode@1.102.0 [#2525](https://github.com/thorchain/asgardex-electron/pull/2525)
- Upgrade types / endpoints to latest THORNode@1.103.0 [#2526](https://github.com/thorchain/asgardex-electron/pull/2526)

## Internal

- Misc. updates/refactor to support latest xchain-\* [#2527](https://github.com/thorchain/asgardex-electron/pull/2527), [#2528](https://github.com/thorchain/asgardex-electron/pull/2528), [#2529](https://github.com/thorchain/asgardex-electron/pull/2529)

# 1.18.6 (2023-01-02)

## Update

- [SymDeposit] Redesign [#2503](https://github.com/thorchain/asgardex-electron/issues/2503), [#2502](https://github.com/thorchain/asgardex-electron/pull/2502)
- [AssetInput] Add Ledger + extraContent [#2505](https://github.com/thorchain/asgardex-electron/pull/2505)
- Refactor styles for 'warning` components (TW only) [#2504](https://github.com/thorchain/asgardex-electron/pull/2504)
- [Deposit] Wallet types based on routes [#2506](https://github.com/thorchain/asgardex-electron/pull/2506)
- [SWAP] Persistent wallet state while reloading or switching asset pair [#2511](https://github.com/thorchain/asgardex-electron/pull/2511)
- Translation ru20 dec (pt2) by @TreefeedXavier [#2496](https://github.com/thorchain/asgardex-electron/pull/2496)
- [Wallet] Add `Swap` to `ActionButton` to jump to swap view with one click only [#2512](https://github.com/thorchain/asgardex-electron/pull/2512)
- [Wallet] Add `Add` to `ActionButton` to jump to LP view with one click only [#2513](https://github.com/thorchain/asgardex-electron/pull/2513)

## Fix

- External links not clickable [#2495](https://github.com/thorchain/asgardex-electron/issues/2495)
- [Send] Max value can't be negative [#2500](https://github.com/thorchain/asgardex-electron/issues/2500)
- [Swap] Fees needs to be considered for max value to swap [#2498](https://github.com/thorchain/asgardex-electron/issues/2498)
- [SymDeposit] RUNE can be selected on asset side [#2507](https://github.com/thorchain/asgardex-electron/issues/2507)
- [Deposit] Check of asset mismatch failed [#2509](https://github.com/thorchain/asgardex-electron/issues/2509)

## Internal

- Relax Mimir checks to have these on Swap / Deposit view level only [#2514](https://github.com/thorchain/asgardex-electron/pull/2514)

# 1.18.5 (2022-12-20)

## Add

- Introduce `ActionButton` [#2452](https://github.com/thorchain/asgardex-electron/pull/2452)
- [Swap] Show balances [#2446](https://github.com/thorchain/asgardex-electron/issues/2446)
- [ETH] Use `depositWithExpiry` to deposit [#2472](https://github.com/thorchain/asgardex-electron/issues/2472)
- Add `x-client-id` header to send ASGDX' identifier for any request to 9R servers [#2463](https://github.com/thorchain/asgardex-electron/issues/2463), [#2464](https://github.com/thorchain/asgardex-electron/pull/2464), [#2474](https://github.com/thorchain/asgardex-electron/pull/2474)
- [Savers] Routes [#2450](https://github.com/thorchain/asgardex-electron/pull/2450)
- Add wallet actions to assets table [#2455](https://github.com/thorchain/asgardex-electron/pull/2455)
- Savers overview [#2466](https://github.com/thorchain/asgardex-electron/pull/2466), [#2470](https://github.com/thorchain/asgardex-electron/pull/2470), [#2479](https://github.com/thorchain/asgardex-electron/pull/2479)
- Display APY/APR depending on days [#2477](https://github.com/thorchain/asgardex-electron/pull/2477)

## Update

- Add/update buttons components: `Swap|Savers|Back|ManageButton` [#2451](https://github.com/thorchain/asgardex-electron/pull/2451)
- Upgrade to latest Midgard@2.12.1 [#2469](https://github.com/thorchain/asgardex-electron/pull/2469),
- Upgrade to latest Midgard@2.11.0 [#2467](https://github.com/thorchain/asgardex-electron/pull/2467)
- Upgrade types / endpoints to latest THORNode@1.100.0 [#2468](https://github.com/thorchain/asgardex-electron/pull/2468)
- Refactor PoolsOverview [#2465](https://github.com/thorchain/asgardex-electron/pull/2465)
- Translation ru3 dec by @TreefeedXavier [#2471](https://github.com/thorchain/asgardex-electron/pull/2471)
- Upgrade types / endpoints to latest THORNode@1.100.0 [#2468](https://github.com/thorchain/asgardex-electron/pull/2468)
- Upgrade types / endpoints to latest THORNode@1.101.0 [#2475](https://github.com/thorchain/asgardex-electron/pull/2475)
- AssetsTableCollapsable: Combine balance/price [#2478](https://github.com/thorchain/asgardex-electron/pull/2478)
- Update pools routes [#2482](https://github.com/thorchain/asgardex-electron/pull/2482)
- [Ledger] Add a safety check of fees before signing txs [#2491](https://github.com/thorchain/asgardex-electron/issues/2491)
- [Ledger] Update `@ledgerhq/hw-*` packages [#2494](https://github.com/thorchain/asgardex-electron/pull/2494)

## Fix

- [Swap] Max. amount to swap needs to be equal to max. balances [#2448](https://github.com/thorchain/asgardex-electron/issues/2448)
- [PoolsOverview] Inconsistent search state [#2483](https://github.com/thorchain/asgardex-electron/issues/2483)
- [Deposit] Maximum update depth exceeded [#2487](https://github.com/thorchain/asgardex-electron/issues/2487)

## Internal

- Update to latest Electron\@22.0.0 / TypeScript@4.9.4[#2480](https://github.com/thorchain/asgardex-electron/pull/2480)
- Downgrade to Electron\@20.x.x [#2493](https://github.com/thorchain/asgardex-electron/pull/2493)
- Update CI to deprecate Ubuntu 18.x in favour of building on Ubuntu 20.04 [#2494](https://github.com/thorchain/asgardex-electron/pull/2494)
- Update CI to continue build support of `macOS-11` [#2494](https://github.com/thorchain/asgardex-electron/pull/2494)

# 1.18.4 (2022-11-03)

## Fix

- [Swap] Custom recipient address locked out [#2437](https://github.com/thorchain/asgardex-electron/issues/2437)
- [Swap] Can't switch asset pair in some cases [#2439](https://github.com/thorchain/asgardex-electron/issues/2439)
- [Swap] Wrong max amount to swap value for non chain (source) asset [#2444](https://github.com/thorchain/asgardex-electron/issues/2444)

## Update

- [Swap] Improve info text of max value to swap [#2442](https://github.com/thorchain/asgardex-electron/pull/2442)

# 1.18.3 (2022-11-02)

## Update

- [Swap] Redesign [#2420](https://github.com/thorchain/asgardex-electron/pull/2420). [#2430](https://github.com/thorchain/asgardex-electron/pull/2430), [#2432](https://github.com/thorchain/asgardex-electron/pull/2432)
- Refactor `AssetMenu` component [#2429](https://github.com/thorchain/asgardex-electron/pull/2429)
- Redesign AssetSelect [#2426](https://github.com/thorchain/asgardex-electron/pull/2426)
- Upgrade to heroicons\@2.x [#2425](https://github.com/thorchain/asgardex-electron/pull/2425)
- Move handling of LastBlock from Midgard to THORNode [#2419](https://github.com/thorchain/asgardex-electron/pull/2419)
- Move handling of Constants from Midgard to THORNode [#2418](https://github.com/thorchain/asgardex-electron/pull/2418)
- Update types/api for latest thornode@1.97.2 [#2412](https://github.com/thorchain/asgardex-electron/pull/2412)
- Update types/api for latest midgard@2.9.4 [#2413](https://github.com/thorchain/asgardex-electron/pull/2413)
- Update ERC20 whitelist based on latest thornode@1.97.2 [#2414](https://github.com/thorchain/asgardex-electron/pull/2414)
- Get outbound fees from `inbound_addresses` [#2406](https://github.com/thorchain/asgardex-electron/issues/2406)
- Updated RU translation by @TreefeedXavier [#2434](https://github.com/thorchain/asgardex-electron/pull/2434)

## Add

- `InputSearch` component [#2427](https://github.com/thorchain/asgardex-electron/pull/2427)

## Fix

- AssetSelect: Scroll area breaks layout + dialog shouldn't close by clicking search input [#2428](https://github.com/thorchain/asgardex-electron/issues/2428)
- Check Midgard status from its health endpoint [#2417](https://github.com/thorchain/asgardex-electron/issues/2417)

# 1.18.2 (2022-10-03)

## Add

- [Header] Add wallet selector [#2392](https://github.com/thorchain/asgardex-electron/pull/2392)
- [Settings] Persistent data of editable endpoints (Midgard, THORNode API|RPC) [#2387](https://github.com/thorchain/asgardex-electron/issues/2387), [#2393](https://github.com/thorchain/asgardex-electron/pull/2393), [#2409](https://github.com/thorchain/asgardex-electron/pull/2409)

## Update

- Translation of missing RU strings. Typo fixes. by @TreefeedXavier [#2401](https://github.com/thorchain/asgardex-electron/pull/2401)
- Update fr translation by @Weyland2093 [#2403](https://github.com/thorchain/asgardex-electron/pull/2403)
- Deprecate all `thorchain.info` API endpoints [#2400](https://github.com/thorchain/asgardex-electron/issues/2400)
- Disable testnet [#2399](https://github.com/thorchain/asgardex-electron/issues/2399)

## Fix

- Add validation of wallet names to avoid duplications [#2386](https://github.com/thorchain/asgardex-electron/issues/2386)
- Swap DOGE -> RUNE failed due maximum fee rate error [#2398](https://github.com/thorchain/asgardex-electron/issues/2398)
- [Cosmos] Wallet is not available - [https://cosmos-lcd.quickapi.com](https://cosmos-lcd.quickapi.com) is down [#2404](https://github.com/thorchain/asgardex-electron/issues/2404)

## Internal

- Upgrade to Yarn 3.x [#2389](https://github.com/thorchain/asgardex-electron/issues/2389)
- Update xchain-\* libs [#2402](https://github.com/thorchain/asgardex-electron/pull/2402)

# 1.18.1 (2022-09-18)

## Fix

- [BCH] Reintroduction of error `Expected property "1" of type BigInteger, got n` [#2394](https://github.com/thorchain/asgardex-electron/issues/2394)

# 1.18.0 (2022-08-29)

## Add

- [Wallet] Multi wallet support [#2334](https://github.com/thorchain/asgardex-electron/pull/2334), [#2338](https://github.com/thorchain/asgardex-electron/pull/2338), [#2339](https://github.com/thorchain/asgardex-electron/pull/2339), [#2345](https://github.com/thorchain/asgardex-electron/pull/2345), [#2346](https://github.com/thorchain/asgardex-electron/pull/2346), [#2348](https://github.com/thorchain/asgardex-electron/pull/2348), [#2349](https://github.com/thorchain/asgardex-electron/pull/2349), [#2350](https://github.com/thorchain/asgardex-electron/pull/2350), [#2351](https://github.com/thorchain/asgardex-electron/pull/2351), [#2356](https://github.com/thorchain/asgardex-electron/pull/2356), [#2358](https://github.com/thorchain/asgardex-electron/pull/2358), [#2359](https://github.com/thorchain/asgardex-electron/pull/2359), [#2360](https://github.com/thorchain/asgardex-electron/pull/2360), [#2361](https://github.com/thorchain/asgardex-electron/pull/2361), [#2373](https://github.com/thorchain/asgardex-electron/pull/2373), [#2374](https://github.com/thorchain/asgardex-electron/pull/2374), [#2376](https://github.com/thorchain/asgardex-electron/pull/2376), [#2379](https://github.com/thorchain/asgardex-electron/pull/2379), [#2381](https://github.com/thorchain/asgardex-electron/pull/2381)
- [Settings] Editable endpoints for Midgard, THORNode (API/RPC) [#2371](https://github.com/thorchain/asgardex-electron/pull/2371), [#2364](https://github.com/thorchain/asgardex-electron/pull/2364), [#2368](https://github.com/thorchain/asgardex-electron/pull/2368), [#2370](https://github.com/thorchain/asgardex-electron/pull/2370), [#2371](https://github.com/thorchain/asgardex-electron/pull/2371)

## Update

- Update to latest Midgard v2.9.0 [#2331](https://github.com/thorchain/asgardex-electron/pull/2331)
- Generate types/endpoints for THORNode 0.19.5 [#2365](https://github.com/thorchain/asgardex-electron/pull/2365)
- Use generated THORNode types / endpoints [#2367](https://github.com/thorchain/asgardex-electron/pull/2367)
- Updated RU translation by @TreefeedXavier [#2369](https://github.com/thorchain/asgardex-electron/pull/2369)

## Fix

- Fix KeystoreClientStates [#2330](https://github.com/thorchain/asgardex-electron/pull/2330)
- Fix styles of IncentivePendulum [#2332](https://github.com/thorchain/asgardex-electron/pull/2332)
- Quick fix: Website url is deprecated [#2333](https://github.com/thorchain/asgardex-electron/pull/2333)
- Quick fix: Disable manage button in PoolsDetails [#2353](https://github.com/thorchain/asgardex-electron/pull/2353)
- Use 9R Midgard by default [#2363](https://github.com/thorchain/asgardex-electron/pull/2363)
- Fix deprecated usage of Antd.Menu children [#2372](https://github.com/thorchain/asgardex-electron/pull/2372)
- [Ledger] Fix/extend HD paths for ETH [#2344](https://github.com/thorchain/asgardex-electron/issues/2344)
- Fix: lcd-cosmos.cosmosstation.io api is down - pt2 [#2382](https://github.com/thorchain/asgardex-electron/pull/2382)

## Remove

- Remove TERRA finally [#2329](https://github.com/thorchain/asgardex-electron/pull/2329)

## Internal

- Introduce Tailwind - for styling and to replace antd components (step by step) [#2337](https://github.com/thorchain/asgardex-electron/pull/2337), [#2340](https://github.com/thorchain/asgardex-electron/pull/2340), [#2342](https://github.com/thorchain/asgardex-electron/pull/2342), [#2343](https://github.com/thorchain/asgardex-electron/pull/2343), [#2347](https://github.com/thorchain/asgardex-electron/pull/2347), [#2352](https://github.com/thorchain/asgardex-electron/pull/2352), [#2354](https://github.com/thorchain/asgardex-electron/pull/2354), [#2355](https://github.com/thorchain/asgardex-electron/pull/2355), [#2356](https://github.com/thorchain/asgardex-electron/pull/2356), [#2357](https://github.com/thorchain/asgardex-electron/pull/2357)

# 1.17.2 (2022-07-19)

## Fix

- [BCH] Broadcast tx to Haskoin might end in 500 error [#2320](https://github.com/thorchain/asgardex-electron/issues/2320)
- Update tx sizes to fix `outbound amount does not meet requirements` errors [#2326](https://github.com/thorchain/asgardex-electron/pull/2326)

## Update

- Update RU translation by @TreefeedXavier [#2318](https://github.com/thorchain/asgardex-electron/pull/2318)

## Internal

- Migrate to CRA5 [##2323](https://github.com/thorchain/asgardex-electron/pull/2323)
- Migrate to storybook v7 [#2324](https://github.com/thorchain/asgardex-electron/pull/2324)
- Simplify handling of TerserPlugin.mangle [#2321](https://github.com/thorchain/asgardex-electron/issues/2321)

# 1.17.1 (2022-07-11)

## Add

- [Ledger] ETH needs an option to select different derivation paths (`Legacy` vs. `LedgerLive`) [#2316](https://github.com/thorchain/asgardex-electron/pull/2316)

## Update

- Remove TERRA from supported pools [#2312](https://github.com/thorchain/asgardex-electron/issues/2312)

## Fix

- [Ledger] THORChain tx does not send, but failed silently w/o error [#2310](https://github.com/thorchain/asgardex-electron/issues/2310)

# 1.17.0 (2022-07-01)

## ADD

- [Ledger] Support Cosmos (ATOM) [#2301](https://github.com/thorchain/asgardex-electron/issues/2301), [#2302](https://github.com/thorchain/asgardex-electron/pull/2302), [#2303](https://github.com/thorchain/asgardex-electron/pull/2303), [#2304](https://github.com/thorchain/asgardex-electron/pull/2304), [#2304](https://github.com/thorchain/asgardex-electron/pull/2304)

## Fix

- UI does not show Mimir status of GAIA [#2300](https://github.com/thorchain/asgardex-electron/pull/2300)
- [Wallet] Shares are not updated while changing the network [#2307](https://github.com/thorchain/asgardex-electron/issues/2307)

# 1.16.0 (2022-06-22)

## ADD

- Support Cosmos (ATOM) [#2288](https://github.com/thorchain/asgardex-electron/issues/2288), [#2193](https://github.com/thorchain/asgardex-electron/pull/2193), [#2290](https://github.com/thorchain/asgardex-electron/pull/2290), [2291](https://github.com/thorchain/asgardex-electron/pull/2291), [2292](https://github.com/thorchain/asgardex-electron/pull/2292), [#2295](https://github.com/thorchain/asgardex-electron/pull/2295), [#2296](https://github.com/thorchain/asgardex-electron/pull/2296), [#2297](https://github.com/thorchain/asgardex-electron/pull/2297)

## Update

- Prepare `mainnet` [#2294](https://github.com/thorchain/asgardex-electron/pull/2294)
- [Pools] Toggle filter buttons to remove clear button [#2287](https://github.com/thorchain/asgardex-electron/pull/2287)

# 0.15.2 (2022-06-06)

## Add

- Add search option for pools [#2275](https://github.com/thorchain/asgardex-electron/pull/2275)
  [PoolsOverview] Watch / unwatch pools [#2276](https://github.com/thorchain/asgardex-electron/pull/2276), [#2277](https://github.com/thorchain/asgardex-electron/pull/2277)
  [PoolDetail] Watch / unwatch pool [#2278](https://github.com/thorchain/asgardex-electron/pull/2276)
  [Settings] Make settings collapsible [#2281](https://github.com/thorchain/asgardex-electron/pull/2281)
  [Settings] Filter accounts [#2282](https://github.com/thorchain/asgardex-electron/pull/2282)

## Update

- [Settings] Merge global and wallet settings to have one place to go [#2152](https://github.com/thorchain/asgardex-electron/issues/2152)

## Fix

- [Pools] `ERC20` filter includes `BNB.ETH` [#2273](https://github.com/thorchain/asgardex-electron/issues/2273)

## Internal

- Update npm dependencies (incl. latest Electron v19.0.3) [#2283](https://github.com/thorchain/asgardex-electron/issues/2283)

# 0.15.1 (2022-05-29)

## Fix

- Swap ETH failed: SENDING A TRANSACTION REQUIRES A SIGNER [#2269](https://github.com/thorchain/asgardex-electron/issues/2269)

# 0.15.0 (2022-05-27)

## Add

- [Ledger] Support ETH/ERC20 [#2255](https://github.com/thorchain/asgardex-electron/issues/2255)

## Fix

- Clicking "upgrade" for rune.eth. Next screen is flickering, and not clickable. [#2261](https://github.com/thorchain/asgardex-electron/issues/2261)

# 0.14.1 (2022-05-07)

## Update

- [PoolDetail] Improve pool details view behavior (loading behavior, error handling, caching data) [#2240](https://github.com/thorchain/asgardex-electron/pull/2240), [#2241](https://github.com/thorchain/asgardex-electron/pull/2241)
- [Swap] Change default slippage tolerance to 3% [#2237](https://github.com/thorchain/asgardex-electron/issues/2237)

## Fix

- [Ledger] White screen with Ledger Terra wallet connected [#2227](https://github.com/thorchain/asgardex-electron/issues/2227)
- [Wallet] Locking wallet at Deposit or Withdraw failed [#2233](https://github.com/thorchain/asgardex-electron/issues/2233)
- [e2e] Testcafe is failing [#750](https://github.com/thorchain/asgardex-electron/issues/750)
- [Swap] Consider fees in swap limit [#2243](https://github.com/thorchain/asgardex-electron/pull/2242)
- [Swap] Recipient keystore address lost [#2244](https://github.com/thorchain/asgardex-electron/issues/2244)
- [Swap] Recipient Ledger address lost [#2252](https://github.com/thorchain/asgardex-electron/issues/2252)

## Internal

- Update `npm` dependencies (04-25-2022) - incl. Electron\@18.x, React 18.x, latest xchain-\* etc. [#2228](https://github.com/thorchain/asgardex-electron/issues/2228)

# 0.14.0 (2022-04-23)

## Add

- [Ledger] Support Terra [#2198](https://github.com/thorchain/asgardex-electron/issues/2198)

## Fix

- [Ledger] Address confirmation removes Ledger BNB account [#2221](https://github.com/thorchain/asgardex-electron/issues/2221)
- [Ledger] Address confirmation modal is missing for Ledger THOR [#2222](https://github.com/thorchain/asgardex-electron/issues/2222)
- Update to latest xchain-tc@0.24.1 to include latest out of gas fix [#2220](https://github.com/thorchain/asgardex-electron/pull/2220)

# 0.13.0 (2022-04-19)

## Add

- Support Terra [#2002](https://github.com/thorchain/asgardex-electron/issues/2002)
- [Mimir] Support block height in HALT{XYZ} flags [#2206](https://github.com/thorchain/asgardex-electron/issues/2206)

## Fix

- [History] Fix viewblock url parameters [#2189](https://github.com/thorchain/asgardex-electron/pull/2189)
- Fix: Filter _USD_ pools [#2199](https://github.com/thorchain/asgardex-electron/pull/2199)
- Fix: Total balances in asset overview [#2202](https://github.com/thorchain/asgardex-electron/pull/2202)
- [Swap] Balance of Ledger missing - fee validation failed [#2203](https://github.com/thorchain/asgardex-electron/issues/2203)
- [Deposit] Initial amount value can't be read [#2210](https://github.com/thorchain/asgardex-electron/issues/2210)

# 0.12.3 (2022-03-31)

## Add

- [Shares] Show asym shares in list [#2172](https://github.com/thorchain/asgardex-electron/issues/2172)
- [Wallet] Show total balance [#2178](https://github.com/thorchain/asgardex-electron/pull/2178)
- [Wallet] Show total shares [#2179](https://github.com/thorchain/asgardex-electron/issues/2179)
- [Pools] Manage / show protocol limit [#2173](https://github.com/thorchain/asgardex-electron/issues/2173)
- [Pools] Show Incentive Pendulum [#2184](https://github.com/thorchain/asgardex-electron/issues/2184)

## Update

- Add more slippage options [#2170](https://github.com/thorchain/asgardex-electron/pull/2170) by @WojciechKo, [#2180](https://github.com/thorchain/asgardex-electron/pull/2180)
- Tweak layout of `Swap` / `Deposit` [#2181](https://github.com/thorchain/asgardex-electron/pull/2181)

## Fix

- [Bonds] Removing a node from list breaks the app [#2176](https://github.com/thorchain/asgardex-electron/pull/2176)
- Update default slip tolerance to 1% [#2175](https://github.com/thorchain/asgardex-electron/pull/2175)
- URL to thoryield.com analytics is incorrect [#2182](https://github.com/thorchain/asgardex-electron/issues/2182)

# 0.12.2 (2022-03-25)

## Fix

- BUG: Ledger tx from non-Index0 THOR accounts [#2164](https://github.com/thorchain/asgardex-electron/issues/2164)
- [BCH] Fix Ledger inputs [#2166](https://github.com/thorchain/asgardex-electron/pull/2166)

# 0.12.1 (2022-03-24)

## Add

- ADD: Bond Providers [#2160](https://github.com/thorchain/asgardex-electron/issues/2160)

## Fix

- Fix Ledger THOR [#2158](https://github.com/thorchain/asgardex-electron/issues/2158)

# 0.12.0 (2022-03-22)

## Update

- Resolve: Upgrade `xchain-cosmos|thorchain` and `cosmos-client` (needed for hardfork) [#2150](https://github.com/thorchain/asgardex-electron/pull/2150)

## Breaking change

- [Ledger] Disable THOR for hard-fork temporary [#2154](https://github.com/thorchain/asgardex-electron/issues/2154)

# 0.11.0 (2022-03-19)

## Add

- [Ledger] BCH support [#2133](https://github.com/thorchain/asgardex-electron/pull/2133), [#2136](https://github.com/thorchain/asgardex-electron/pull/2136), [#2149](https://github.com/thorchain/asgardex-electron/pull/2149)

## Fix

- [Ledger] Remove address from memory after rejecting address on device [#2145](https://github.com/thorchain/asgardex-electron/issues/2145)

# 0.10.0 (2022-03-15)

## Add

- [Ledger] DOGE support [#2139](https://github.com/thorchain/asgardex-electron/pull/2139), [#2142](https://github.com/thorchain/asgardex-electron/pull/2142)

## Update

- [Pools] Show APY at pools overview [#2135](https://github.com/thorchain/asgardex-electron/issues/2135)
- Update FR translation 15-03-2022 by @Weyland2093 [#2141](https://github.com/thorchain/asgardex-electron/pull/2141)

## Fix

- [UNBOND] Send ZERO amount [#2134](https://github.com/thorchain/asgardex-electron/issues/2134)
- Fix estimated fees for BTC [#2140](https://github.com/thorchain/asgardex-electron/pull/2140)

# 0.9.1 (2022-03-08)

## Add

- [WalletSettings] Add info in case Ledger is not supported [#2125](https://github.com/thorchain/asgardex-electron/pull/2125)
- Get chain id before initializing TC client [#2127](https://github.com/thorchain/asgardex-electron/pull/2127)

## Fix

- Value to send of `UNBOND` or `CUSTOM` deposit tx does not depends on balances [#2122](https://github.com/thorchain/asgardex-electron/issues/2122)

# 0.9.0 (2022-03-05)

## Add

- [Ledger] LTC support [#2118](https://github.com/thorchain/asgardex-electron/pull/2118), [#2119](https://github.com/thorchain/asgardex-electron/pull/2119)

## Fix

- Get correct LP by switching current `network` [2c8463e](https://github.com/thorchain/asgardex-electron/commit/2c8463e635a291b06896b28de8f7cf49868b6b06)

# 0.8.1 (2022-03-03)

## Add

- [TxModal] Add copy button [#1998](https://github.com/thorchain/asgardex-electron/issues/1998)
- Feature list [#2092](https://github.com/thorchain/asgardex-electron/pull/2092)

## Update

- [Send] Use TxModal [#2096](https://github.com/thorchain/asgardex-electron/pull/2096), [#2097](https://github.com/thorchain/asgardex-electron/pull/2097), [#2098](https://github.com/thorchain/asgardex-electron/pull/2098), [#2099](https://github.com/thorchain/asgardex-electron/pull/2099), [#2100](https://github.com/thorchain/asgardex-electron/pull/2100), [#2101](https://github.com/thorchain/asgardex-electron/pull/2101), [#2102](https://github.com/thorchain/asgardex-electron/pull/2102)
- [Interact] Use TxModal and other improvements [#2104](https://github.com/thorchain/asgardex-electron/pull/2104)
- [Ledger] Rune upgrade: Add ledger tickbox to upgrade process [#2063](https://github.com/thorchain/asgardex-electron/issues/2063)
- Update social links [#2109](https://github.com/thorchain/asgardex-electron/issues/2109)
- [Upgrade] Use TxModal + LedgerConfirmationModal [#2108](https://github.com/thorchain/asgardex-electron/issues/2108)

## Fix

- [Wallet] New generated phrase might be greater than 12 words [#2054](https://github.com/thorchain/asgardex-electron/issues/2054)
- [AssetDetailsView] Maximum update depth exceeded [#2114](https://github.com/thorchain/asgardex-electron/issues/2114)

## Internal

- Upgrade API types + endpoints to latest Midgard v2.5.15 [#2112](https://github.com/thorchain/asgardex-electron/pull/2112)
- Upgrade Electron + TypeScript related dependencies (incl. Node@16.13.0)

# 0.8.0 (2022-02-18)

## Add

- [Ledger] BTC support [#2059](https://github.com/thorchain/asgardex-electron/issues/2059)

## Update

- Handle (confirmed) BTC balances the better way [#2082](https://github.com/thorchain/asgardex-electron/pull/2082)
- [Send] Remove transaction confirmation check [#2072](https://github.com/thorchain/asgardex-electron/issues/2072)
- [Ledger] Disable selecting of slippage tolerance for Ledger/BTC temporary [#2068](https://github.com/thorchain/asgardex-electron/issues/2068)
- Shorten memos [#2052](https://github.com/thorchain/asgardex-electron/issues/2052)
- Re-enable testnet for releases (production) [#2048](https://github.com/thorchain/asgardex-electron/issues/2048)
- Update for RU translation (better translation and fix for typos) by @TreefeedXavier [#2046](https://github.com/thorchain/asgardex-electron/pull/2046)
- Update ERC20 token list to include XDEFI token [#2040](https://github.com/thorchain/asgardex-electron/issues/2040)

## Fix

- [Send] Fix out of gas for RUNE txs [2081](https://github.com/thorchain/asgardex-electron/issues/2081)
- [i18n] Translate pooled [#2047](https://github.com/thorchain/asgardex-electron/issues/2047)
- Pre-build of v0.8.0 throws exception on Windows [#2086](https://github.com/thorchain/asgardex-electron/issues/2086)
- [BTC] Broadcasting a tx to Haskoin might end in 500 error [#2077](https://github.com/thorchain/asgardex-electron/issues/2077)

# 0.7.1 (2022-01-21)

## Update

- Use `haskoin.ninerealms.com` for `BTC` to get rid of `api.haskoin.com` [#2037](https://github.com/thorchain/asgardex-electron/issues/2037)
- Get logoUrl from the ERC20 whitelist [#2041](https://github.com/thorchain/asgardex-electron/issues/2041)

## Fix

- Settings placeholder in Wallet area do not catch translation from i18 files [#2036](https://github.com/thorchain/asgardex-electron/issues/2036)

# 0.7.0 (2022-01-19)

## Add

- `DOGE` support [#2001](https://github.com/thorchain/asgardex-electron/issues/2001)

## Update

- updating ru translation by @TreefeedXavier [#2032](https://github.com/thorchain/asgardex-electron/pull/2032)
- Re-enable RU [#2033](https://github.com/thorchain/asgardex-electron/issues/2033)

## Fix

- Fix `sRUNE` support on `stagenet` [#2018](https://github.com/thorchain/asgardex-electron/issues/2018)
- Native menu does not appear before opening settings [#2029](https://github.com/thorchain/asgardex-electron/issues/2029)
- Unlock screen: Wrong headline [#2031](https://github.com/thorchain/asgardex-electron/issues/2031)

## Remove

- Disable `testnet` for releases (production mode) [#2025](https://github.com/thorchain/asgardex-electron/issues/2025)

# 0.6.2 (2022-01-11)

## Fix

- [Mimir] Deprecated 'mimir//MAXIMUMLIQUIDITYRUNE' leads to NO FUNDS CAP [#2013](https://github.com/thorchain/asgardex-electron/issues/2013)

# 0.6.1 (2022-01-10)

## Add

- ADD: Stagenet [#1987](https://github.com/thorchain/asgardex-electron/issues/1987), [#2000](https://github.com/thorchain/asgardex-electron/pull/2000)
- [Stagenet] Enable DOGE pool [#2003](https://github.com/thorchain/asgardex-electron/pull/2003)

## Update

- [Mimir] Update keys [#2004](https://github.com/thorchain/asgardex-electron/issues/2004)
- [Mimir] Support `**DOGE**` flags [#2007](https://github.com/thorchain/asgardex-electron/pull/2007)
- 1inch ERC20 whitelist [#2010](https://github.com/thorchain/asgardex-electron/issues/2010)

## Fix

- Link to release page is broken [#1983](https://github.com/thorchain/asgardex-electron/issues/1983)
- [Wallet] Icons to remove / show Ledger address are floating left [#1984](https://github.com/thorchain/asgardex-electron/issues/1984)
- Second share not showing [#1995](https://github.com/thorchain/asgardex-electron/issues/1995)

# 0.6.0 (2021-12-16)

## Add

- [ADD] Add liquidity using Ledger [#1926](https://github.com/thorchain/asgardex-electron/pull/1926), [#1927](https://github.com/thorchain/asgardex-electron/issues/1927) [#1936](https://github.com/thorchain/asgardex-electron/issues/1936), [#1962](https://github.com/thorchain/asgardex-electron/pull/1962)
- [Withdraw] Update UI to support Ledger [#1928](https://github.com/thorchain/asgardex-electron/issues/1928)
- [Ledger] Update shares for Ledger in Withdraw / Deposit [#1942](https://github.com/thorchain/asgardex-electron/pull/1942)
- Restore previous windows dimensions with next start of ASGDX [#1879](https://github.com/thorchain/asgardex-electron/issues/1879)
- Show asset icon in TxDetail (wallet history + pool details)[#1955](https://github.com/thorchain/asgardex-electron/pull/1955)
- [ADD] Check asset mismatch for Ledger + keystore [#1938](https://github.com/thorchain/asgardex-electron/issues/1938)
- Show ledger or keystore addresses in tooltips [#1959](https://github.com/thorchain/asgardex-electron/pull/1959)
- Whitelist TGT token [#1960](https://github.com/thorchain/asgardex-electron/issues/1960)

## Update

- [Swap] Update slippage tolerance [#1929](https://github.com/thorchain/asgardex-electron/issues/1929)
- Pimp Ledger confirmation modal [#1941](https://github.com/thorchain/asgardex-electron/pull/1941)
- Update FR translation by @Weyland2093 [#1972](https://github.com/thorchain/asgardex-electron/pull/1972)
- Switch to haskoin.ninerealms.com [#1974](https://github.com/thorchain/asgardex-electron/issues/1974)
- [Send] Show Ledger modal [#1979](https://github.com/thorchain/asgardex-electron/pull/1979)
- [Wallet] Consider shares of Ledger accounts [#1980](https://github.com/thorchain/asgardex-electron/issues/1980)

## Remove

- [RU] Remove language support for RU temporary [#1966](https://github.com/thorchain/asgardex-electron/issues/1966)

## Fix

- Format date [#1873](https://github.com/thorchain/asgardex-electron/issues/1873)
- [PoolDetail] Make tx explorer accessible for locked / not imported wallet users [#1871](https://github.com/thorchain/asgardex-electron/issues/1871)
- Fix Tooltip styles [#1944](https://github.com/thorchain/asgardex-electron/pull/1944)
- [Swap] Limits added to memo needs to be 1e8 [#1946](https://github.com/thorchain/asgardex-electron/issues/1946)
- [PoolShare] Don't combine `asym` with `sym` shares in PoolShare [#1964](https://github.com/thorchain/asgardex-electron/pull/1964)
- [Send] Fix max value for sending ETH [#1978](https://github.com/thorchain/asgardex-electron/pull/1978)

## Internal

- Test latest `eq` helpers [#1943](https://github.com/thorchain/asgardex-electron/pull/1943)
- Update misc. dependencies as part of preparing v0.6.0 [#1982](https://github.com/thorchain/asgardex-electron/pull/1982)

# 0.5.0 (2021-10-31)

## Add

- [Swap] Enable Ledger in Swap [#1868](https://github.com/thorchain/asgardex-electron/pull/1868)
- [Swap] Show address type for recipient [#1857](https://github.com/thorchain/asgardex-electron/pull/1857)
- [Ledger] Add wallet index input for RUNE [#1889](https://github.com/thorchain/asgardex-electron/pull/1889)
- [Send] Show address type for recipient [#1859](https://github.com/thorchain/asgardex-electron/pull/1859)
- [Upgrade] Show address type for recipient [#1861](https://github.com/thorchain/asgardex-electron/pull/1861)
- [AsymDeposit] Detect previous asymmetric deposit to disable asymmetric deposit [#1829](https://github.com/thorchain/asgardex-electron/pull/1829)
- [CheckButton] Add CheckButton [#1869](https://github.com/thorchain/asgardex-electron/pull/1869)
- [Wallet] Replace text with WalletType label in Settings [#1852](https://github.com/thorchain/asgardex-electron/pull/1852)
- [WalletHistory] Add link to viewblock [#1854](https://github.com/thorchain/asgardex-electron/pull/1854)

## Update

- Improve WalletHistory [#1855](https://github.com/thorchain/asgardex-electron/pull/1855)
- Tweak styles of WalletTypeLabel [#1856](https://github.com/thorchain/asgardex-electron/pull/1856)
- Remove deprecated AssetPair components [#1865](https://github.com/thorchain/asgardex-electron/pull/1865)
- Update AssetData|Menu|Select components to show wallet type [#1867](https://github.com/thorchain/asgardex-electron/pull/1867)
- [Header] Make rune price visible for smaller window sizes [#1880](https://github.com/thorchain/asgardex-electron/pull/1880)
- [Header] Tooltip to explain VOLUME (24h) [#1885](https://github.com/thorchain/asgardex-electron/pull/1885)
- [ERC20] Update whitelist (incl. icon support for ETH.THOR, ETH.FOX) [#1894](https://github.com/thorchain/asgardex-electron/issues/1894), [#1896](https://github.com/thorchain/asgardex-electron/issues/1896)
- Use sync mode for broadcasting transactions to THORChain [#1919](https://github.com/thorchain/asgardex-electron/pull/1919)

## Fix

- Fix missing ledger addresses in WalletHistory [#1853](https://github.com/thorchain/asgardex-electron/pull/1853)
- Fix wallettype label [#1860](https://github.com/thorchain/asgardex-electron/pull/1860)
- [Swap] Fix slip calculation and displaying [#1876](https://github.com/thorchain/asgardex-electron/pull/1876)
- [Pools] Disable manage button while wallet locked [#1877](https://github.com/thorchain/asgardex-electron/pull/1877)
- Fix 24h volume [#1883](https://github.com/thorchain/asgardex-electron/pull/1883)
- Fix outdated links [#1884](https://github.com/thorchain/asgardex-electron/pull/1884)
- `walletIndex` gets lost [#1901](https://github.com/thorchain/asgardex-electron/pull/1901), [#1908](https://github.com/thorchain/asgardex-electron/issues/1908)
- [WalletSettings] Verifying Ledger address with walletIndex > 0 failed [#1912](https://github.com/thorchain/asgardex-electron/issues/1912)

## Internal

- Set testnet as default network in development mode [#1851](https://github.com/thorchain/asgardex-electron/pull/1851)
- Update to latest npm dependencies (19-10-2021) [#1864](https://github.com/thorchain/asgardex-electron/pull/1864)

# 0.4.5 (2021-10-28)

## Fix

- [Mimir] Consider mimir//PAUSELP [#1902](https://github.com/thorchain/asgardex-electron/issues/1902)

# 0.4.4 (2021-10-12)

## Add

- [Ledger] Open modal to verify Ledger address [#1841](https://github.com/thorchain/asgardex-electron/pull/1841)
- [Upgrade] Add recipient address field [#1836](https://github.com/thorchain/asgardex-electron/pull/1836)
- [Wallet] Get history data depending on selected address [#1838](https://github.com/thorchain/asgardex-electron/pull/1838)

## Fix

- [Upgrade] Fix BNB fee warning [#1835](https://github.com/thorchain/asgardex-electron/pull/1835)
- [Swap] Increase padding in order to show XRUNE asset properly [#1840](https://github.com/thorchain/asgardex-electron/pull/1840)

## Internal

- Introduce useMidgardHistoryActions hook [#1842](https://github.com/thorchain/asgardex-electron/pull/1842)
- [History] Create custom component to select addresses [#1818](https://github.com/thorchain/asgardex-electron/pull/1818)

# 0.4.3 (2021-10-06)

## Update

- Enable Ledger THORChain after resolved certificate issues [#1823](https://github.com/thorchain/asgardex-electron/commit/ca53096f064a1f101a3864e6f734bca18c5a5ff4)

## Fix

- Use latest electron version with certificate related fixes [#1831](https://github.com/thorchain/asgardex-electron/pull/1831)

# 0.4.2 (2021-10-05)

## Add

- [BNB] Support Ledger to send transactions [#1710](https://github.com/thorchain/asgardex-electron/issues/1710), [#1711](https://github.com/thorchain/asgardex-electron/issues/1711), [#1815](https://github.com/thorchain/asgardex-electron/issues/1815), [#1772](https://github.com/thorchain/asgardex-electron/issues/1772)
- [Wallet] Show Ledger `BNB` balances [#1712](https://github.com/thorchain/asgardex-electron/issues/1712)
- [ERC20] Whitelist assets [#1815](https://github.com/thorchain/asgardex-electron/issues/1815)

## Update

- Update `FR` translation [#1797](https://github.com/thorchain/asgardex-electron/pull/1797)
- Disable Ledger THORChain temporarily [#1823](https://github.com/thorchain/asgardex-electron/pull/1823)

## Fix

- [Swap] Incorrect explorer link in SWAP dialog [#1787](https://github.com/thorchain/asgardex-electron/issues/1787)
- Upgrading `BEP2.RUNE` via Ledger is not working [#1803](https://github.com/thorchain/asgardex-electron/issues/1803)
- Link for recovering transactions doesn't work on testnet [#1804](https://github.com/thorchain/asgardex-electron/issues/1804)
- [Wallet] Too many requests for same endpoint [#1785](https://github.com/thorchain/asgardex-electron/issues/1785)
- [Send] Wrong selected asset [#1784](https://github.com/thorchain/asgardex-electron/issues/1784)
- Insufficient funds when adding liquidity [#1805](https://github.com/thorchain/asgardex-electron/issues/1805)

## Internal

- Update npm dependencies (09-30-2021) - incl. latest Electron\@15.x [#1800](https://github.com/thorchain/asgardex-electron/issues/1800)

# 0.4.1 (2021-09-26)

## Fix

- [Header] Improve API status [#1734](https://github.com/thorchain/asgardex-electron/issues/1734)
- Update link to recovery tool [#1781](https://github.com/thorchain/asgardex-electron/pull/1781)
- [AssetSelect] Make it more clickable [1776](https://github.com/thorchain/asgardex-electron/pull/1776)
- [Swap] Ledger `BNB` address is marked as invalid [#1778](https://github.com/thorchain/asgardex-electron/issues/1778)
- Fix reload of `mimir$` in case of offline mode [#1783](https://github.com/thorchain/asgardex-electron/pull/1783)
- Fix `ERC20` assets for testnet [#1788](https://github.com/thorchain/asgardex-electron/issues/1788)
- Fix withdraw issues by using latest `xchain-thorchain@0.19.2` [#1792](https://github.com/thorchain/asgardex-electron/pull/1792)

# 0.4.0 (2021-09-15)

## Add

- [Ledger] Support for Native RUNE to send transactions to another RUNE address and to interact with THORChain to send BOND, UNBOND, LEAVE or custom transactions [#1570](https://github.com/thorchain/asgardex-electron/issues/1570), [#1738](https://github.com/thorchain/asgardex-electron/issues/1738), [#1740](https://github.com/thorchain/asgardex-electron/issues/1740)

## Fix

. [Header] Rename Settings -> Global settings [#1733](https://github.com/thorchain/asgardex-electron/issues/1733)

- MAX button ends with Insufficient funds #1754 [#1754](https://github.com/thorchain/asgardex-electron/issues/1754)
- [AssetDetails] Fix position of ledger label in mobile view [#1747](https://github.com/thorchain/asgardex-electron/issues/1747)

## Internal

- Update npm dependencies [#1746](https://github.com/thorchain/asgardex-electron/issues/1746)
- Remove Drag component and and all of its dependencies [#1752](https://github.com/thorchain/asgardex-electron/issues/1752)
- [Midgard] Update to latest `Midgard@2.4.1` [#1725](https://github.com/thorchain/asgardex-electron/issues/1725)
- [ENV] Remove INFURA_PROJECT_SECRET [#1741](https://github.com/thorchain/asgardex-electron/issues/1741)

# 0.3.14 (2021-09-04)

## Add

- [Mimir] Support `HALT{chain}TRADING` flags for `BTC`, `LTC`, `BCH`, `BNB` [#1722](https://github.com/thorchain/asgardex-electron/issues/1722)
- [Mimir] Support `PAUSELP{chain}` flags for `BNB`, `BTC`, `BCH`, `ETH`, `LTC` [#1724](https://github.com/thorchain/asgardex-electron/issues/1724)

## Update

- Updated french translation (01-09-2021) [#1717](https://github.com/thorchain/asgardex-electron/pull/1717)

## Fix

. ETH.RUNE upgrade fails on testnet [#1730](https://github.com/thorchain/asgardex-electron/issues/1730)

- [UpgradeView] Fix rendering hook issues [#1707](https://github.com/thorchain/asgardex-electron/pull/1707)

## Internal

- Update to latest `xchainjs/xchain-binance@5.3.1` [#1725](https://github.com/thorchain/asgardex-electron/issues/1725)

# 0.3.13 (2021-08-28)

## Add

- [Settings] Split settings into application and wallet settings [1575](https://github.com/thorchain/asgardex-electron/issues/1575)

- [Swap] Allow swap to custom recipient [1683](https://github.com/thorchain/asgardex-electron/issues/1683)

- [Wallet] Tag fees in txs history of Rune Native [1698](https://github.com/thorchain/asgardex-electron/issues/1698)

## Fix

- [Pools] Fix `disableAllActions` helper [1675](https://github.com/thorchain/asgardex-electron/pull/1675)

- [Upgrade] Add upgrade warning for `BNB.RUNE` [1690](https://github.com/thorchain/asgardex-electron/issues/1690)

- [Swap] Don't send swap transactions to `BNB` accounts with flags > 0 [1611](https://github.com/thorchain/asgardex-electron/issues/1611)

## Internal

- Use consistent naming for styles files [1677](https://github.com/thorchain/asgardex-electron/issues/1677)

- SettingsView: Creation of `userAccounts` needs to be more DRY [417](https://github.com/thorchain/asgardex-electron/issues/417)

# 0.3.12 (2021-08-16)

## Add

- [mimir] Check `HALT{BCH|BNB|BTC|LTC}CHAIN` [#1656](https://github.com/thorchain/asgardex-electron/issues/1656)
- [Binance] Blacklist `RUNE-67C` on mainnet [#1660](https://github.com/thorchain/asgardex-electron/issues/1660)

## Fix

- [thornode] Fix endpoint used by `services/thornode` [#1662](https://github.com/thorchain/asgardex-electron/issues/1662)

## Internal

- Update npm dependencies (10-08-2021) [#1658](https://github.com/thorchain/asgardex-electron/issues/1658)
- `isRune...` helpers need to be depending on network [#1639](https://github.com/thorchain/asgardex-electron/pull/1639)

# 0.3.11 (2021-08-10)

## Add

- [Swap] Add swap limit protection [#1647](https://github.com/thorchain/asgardex-electron/issues/1647)
- [Swap] Add ASGARDEX identifier to swap memo [1615](https://github.com/thorchain/asgardex-electron/issues/1615)
- [Mimir] Handle halt params of Mimir [#1645](https://github.com/thorchain/asgardex-electron/issues/1645)
- [ERC20] Blacklist UNIH [#1652](https://github.com/thorchain/asgardex-electron/issues/1652)

# 0.3.10 (2021-07-30)

## Hotfix

- [chaosnet] Disable Swap / Add / Withdraw for all pools temporary
- [chaosnet] Disable upgrade of BNB.RUNE and ETH.RUNE temporary

# 0.3.9 (2021-07-14)

## Add

- [Asset] Add icon for XRUNE [#1616](https://github.com/thorchain/asgardex-electron/pull/1616)
- [Header] Add missing explorer endpoints [#1572](https://github.com/thorchain/asgardex-electron/issues/1572)

## Fix

- [XRUNE] Fix currency symbol bug [#1630](https://github.com/thorchain/asgardex-electron/issues/1630)

## (Internal) Updates

- Upgrade to latest `xchain-*` packages (incl. misc. fixes after upgrade) [#1619](https://github.com/thorchain/asgardex-electron/pull/1619), [#1620](https://github.com/thorchain/asgardex-electron/issues/1620), [#1622](https://github.com/thorchain/asgardex-electron/issues/1622), [#1623](https://github.com/thorchain/asgardex-electron/issues/1623), [#1628](https://github.com/thorchain/asgardex-electron/pull/1628)
- Upgrade to Electron@13.1.6 [#1628](https://github.com/thorchain/asgardex-electron/pull/1628)
- [THORChain] Get data for ClientUrl from .env [#1632](https://github.com/thorchain/asgardex-electron/issues/1632)
- Switch momentjs -> dayjs [##1304](https://github.com/thorchain/asgardex-electron/issues/#1304)

# 0.3.8 (2021-07-03)

## Fix

- [Wallet] Send ETH: `gas_rate` based on `gwei` [#1608](https://github.com/thorchain/asgardex-electron/issues/1608)

# 0.3.7 (2021-07-01)

## Fix

- [Swap] Fix: Approve button does not appear [#1595](https://github.com/thorchain/asgardex-electron/issues/1595)
- [Swap] Fix: Error `cannot estimate gas; transaction may fail or may require manual gas limit` [#1594](https://github.com/thorchain/asgardex-electron/issues/1594)
- [Swap/Deposit] Improve `approve` handling for ERC20 tokens [#1602](https://github.com/thorchain/asgardex-electron/pull/1602)
- [Swap/Deposit] Better feedback for loading states [#1602](https://github.com/thorchain/asgardex-electron/pull/1602)
- Revert upgrade `xchain-bitcoin|bitcoin-cash|litecoin` [#1606](https://github.com/thorchain/asgardex-electron/pull/1606)

## (Internal) update

- Use latest xchain-\* packages [#1602](https://github.com/thorchain/asgardex-electron/pull/1602)

# 0.3.6 (2021-06-30)

## Fix

- [Pools] Hide empty pending pools [#1599](https://github.com/thorchain/asgardex-electron/issues/1599)
- [UI] Misc. fixes / improvements [#1566](https://github.com/thorchain/asgardex-electron/issues/1566), [#1568](https://github.com/thorchain/asgardex-electron/issues/1568), [#1581](https://github.com/thorchain/asgardex-electron/issues/1581), [#1582](https://github.com/thorchain/asgardex-electron/issues/1582)

## (Internal) update

- Update dependencies (`Electron@13.x` etc.) [#1565](https://github.com/thorchain/asgardex-electron/issues/1565)

## (Internal) changes

- Update to latest Midgard 2.2.2 [#1586](https://github.com/thorchain/asgardex-electron/issues/1586)

# 0.3.5 (2021-06-22)

## Feature

- Show QRCode on AssetsOverview + Settings [#1554](https://github.com/thorchain/asgardex-electron/pull/1554)

## Fix

- [UI] Fix misc. UI issues [#1552](https://github.com/thorchain/asgardex-electron/issues/1552)
- [Swap] Fix min. amount to swap [#1558](https://github.com/thorchain/asgardex-electron/pull/1558)
- [PoolDetail] Disable SWAP button for pending pools" [#1560](https://github.com/thorchain/asgardex-electron/pull/1560)
- [Wallet] Validation of phrase not triggered [#1561](https://github.com/thorchain/asgardex-electron/pull/1561)
- [Wallet] Fix THORChain tx history #1563 [#1561](https://github.com/thorchain/asgardex-electron/pull/1561)

# 0.3.4 (2021-06-14)

## Update

- Update cap [#1544](https://github.com/thorchain/asgardex-electron/pull/1544)

## Fix

- Fix LTC address validation [#1544](https://github.com/thorchain/asgardex-electron/pull/1544)
- Fix withdraw error "out of gas" [#1546](https://github.com/thorchain/asgardex-electron/pull/1546) by using latest `xchain-thorchain@0.16.1`

# 0.3.3 (2021-06-10)

## Fix

- Update to latest `xchain-bitcoin` to fix BTC balances [#1537](https://github.com/thorchain/asgardex-electron/pull/1537)

# 0.3.2 (2021-06-10)

## Fix

- Fix BTC balances [#1533](https://github.com/thorchain/asgardex-electron/pull/1533)
- Fix RUNE price format [#1531](https://github.com/thorchain/asgardex-electron/pull/1531)

## Update

- Update translation FR [#1530](https://github.com/thorchain/asgardex-electron/pull/1530)

# 0.3.1 (2021-06-09)

## Fix

- Use `viewblock` as default explorer [#1517](https://github.com/thorchain/asgardex-electron/pull/1517)
- Fix url of `Recovery tool` [#1523](https://github.com/thorchain/asgardex-electron/pull/1523)

## (Internal) change

- Get rid of chaosnet in type Network in favour of using mainnet only [#1524](https://github.com/thorchain/asgardex-electron/pull/1524)
- Refactor pending asset data handling [#1515](https://github.com/thorchain/asgardex-electron/pull/1515)

# 0.3.0 (2021-06-07)

## Feature

- UPGRADE ETH.RUNE #1450
- [Header] Show RUNE price #1328 #1478 #1483 #1485
- [Header] Show 24h volume #1373 #1484 #1485
- [Deposit] Check / show pending assets #1503 #1505
- Show confirmation modal when user presses remove wallet in either of the two remove wallet flows #1479

## Update

- Update FR translation #1452
- Update to latest xchain-\* libs #1477 #1486 #1508 #1510
- [BTC] Add 10k sats threshold for swap / deposit #1481

## Fix

- Pool Cycle not overridden by Mimir #1504
- [Header] Use strings as props for boolean #1501
- [Resolve] Re-send Native RUNE tx in case of failure #1492
- [Wallet] Pagination of ETH txs is broken #1489
- Disable sorting for TxsTable #1480
- Fix create view error UX flow #1474
- Fix chart data of PoolDetail #1470
- Misc. UI fixes / improvements listed in #1305 (#1466 #1467 #1468 #1469 #1471 #1473)
- [PoolDetail] Update data of pool cards #1459
- Wallet/AssetOverview: Fix decimals #1458
- [Withdraw] Min. amount not visible (dark theme only) #1511
- [PoolDetail] Fix value for liquidity #1448

# 0.2.1 (2021-05-25)

## Fix

- [BCH] Revert changes of using legacy addresses #1446
- [USD] Update pricing using deepest USD\* pool #1439 #1440
- [ETH] Tweak estimated fees #1445
- [Pools] Fix depth (liquidity) + default sort order #1439
- Fix decimal for bond, unbond, custom actions #1437

# 0.1.0 (2021-04-13)

- Ready for MCCN

Release notes [https://github.com/thorchain/asgardex-electron/releases/tag/v0.1.0](https://github.com/thorchain/asgardex-electron/releases/tag/v0.1.0)
