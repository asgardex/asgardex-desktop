import { SwapMessages } from '../types'

const swap: SwapMessages = {
  'swap.state.sending': 'Transaktion wird gesendet',
  'swap.state.pending': 'Swappen',
  'swap.state.openingChannel': 'Chainflip-Kanal wird geöffnet',
  'swap.state.error': 'Fehler beim Swap',
  'swap.state.success': 'Erfolgreich getauscht',
  'swap.input': 'Eingabe',
  'swap.output': 'Ausgabe',
  'swap.info.max.balance': 'Gesamtguthaben ({balance})',
  'swap.info.max.balanceMinusFee': 'Gesamtguthaben ({balance}) minus voraussichtliche Swapgebühr ({fee})',
  'swap.slip.title': 'Slip',
  'swap.aggregator.fasterReturn': 'Schnellere Rückkehr ...',
  'swap.aggregator.betterReturn': 'Bessere Rückkehr ...',
  'swap.slip.tolerance': 'Slippage-Toleranz',
  'swap.slip.tolerance.info':
    'Je höher die Prozentangabe, desto höher akzeptierst Du ein Slippage. Mehr Slippage bedeutet zugleich ein größerer Spielraum zur Abdeckung der geschätzten Gebühren, um fehlgeschlagene Swaps zu vermeiden.',
  'swap.streaming.title': 'Streamingstatus',
  'swap.streaming.interval': 'Intervall',
  'swap.streaming.interval.info': 'Intervall zwischen Swaps, 10 Blöcke entsprechen einem Intervall von 1 Minute',
  'swap.streaming.quantity': 'Menge',
  'swap.streaming.quantity.info': 'Die Anzahl der Mini-Swaps, die insgesamt pro Intervall durchgeführt werden',
  'swap.errors.amount.balanceShouldCoverChainFee':
    'Transaktionsgebühr in Höhe von {fee} ist nicht über Dein Guthaben {balance} gedeckt.',
  'swap.errors.amount.outputShouldCoverChainFee':
    'Auszahlungsgebühr in Höhe von {fee} ist nicht über den zu erwartenden Auszahlungsbetrag (momentan {amount}) gedeckt',
  'swap.errors.amount.thornodeQuoteError': '{error} : Passe den Slip oder den Eingabebetrag an',
  'swap.previewOnly': 'Nur Vorschau',
  'swap.previewAndSwap': 'Vorschau & Tauschen',
  'swap.note.lockedWallet': 'Entsperre Deine Wallet, um zu tauschen',
  'swap.note.nowallet': 'Erstelle oder importiere eine Wallet, um zu Swappen',
  'swap.errors.asset.missingSourceAsset': 'Ursprungs-Asset nicht vorhanden',
  'swap.errors.asset.missingTargetAsset': 'Ziel-Asset nicht vorhanden',
  'swap.errors.pool.notAvailable': 'Pool nicht verfügbar {pool}',
  'swap.min.amount.info':
    'Erforderlicher Mindestwert für einen Swap, um die Gebühren der Ein- und Auszahlungstransaktionen zu decken.',
  'swap.min.result.info':
    'Dein Swap ist mit diesem Mindestwert basierend auf der ausgewählten {tolerance}% Slippage-Toleranz abgesichert. Falls eine Preisänderung vor der Transaktions-Bestätigung mehr als {tolerance}% zu Deinem Nachteil beträgt, wird Deine Swap-Transaktion zurücküberwiesen.',
  'swap.min.result.protected': 'Gesichertes Swap-Ergebnis',
  'swap.address.evm.warning': 'NICHT zu Smart Contract Adressen tauschen',
  'swap.quote.expiresIn': 'Angebot läuft ab in {time}',
  'swap.quote.expired': 'Angebot abgelaufen',
  'swap.streaming.better': 'Streaming erzielt bei diesem Angebot {percent}% mehr als ein einzelner Swap.',
  'swap.streaming.same': 'Streaming und ein einzelner Swap ergeben bei diesem Angebot etwa dasselbe.',
  'swap.mode.title': 'Swap-Modus',
  'swap.mode.rapid': 'Rapid',
  'swap.mode.rapid.info': 'Mehrere Teilswaps pro Block, dadurch enden sie schneller.',
  'swap.mode.streaming': 'Streaming',
  'swap.mode.streaming.info': 'Ein Teilswap pro Intervall.',
  'swap.mode.instant': 'Sofort',
  'swap.mode.instant.info': 'Ein einzelner Tausch. Der Kurs sinkt, sobald der Tausch groß genug zum Aufteilen ist.',
  'swap.fill.oneChunk': '1 Teilswap. Einer pro Block.',
  'swap.fill.streamingChunks': '{count} Teilswaps, einer pro Block.',
  'swap.fill.rapidSplit': 'Gleicher Betrag. Mehrere Teilswaps pro Block.',
  'swap.settings.subSwaps.auto': 'Auto Swap-Anzahl',
  'swap.destination.title': 'Ausgabeziel',
  'swap.destination.info': 'Die Swap-Ausgabe wird an diese Adresse gesendet. Überprüfe sie vor dem Signieren.',
  'swap.destination.mismatch':
    'Dies unterscheidet sich vom Empfänger, den du eingegeben hast ({recipient}). Fahre nur fort, wenn du dieses Ziel erkennst.',
  'swap.memoless.toggle': 'Von beliebiger Wallet senden',
  'swap.memoless.toggle.info': 'Keine Wallet-Verbindung nötig. Sende von einer beliebigen Wallet oder Börse.',
  'swap.memoless.anyWallet': 'Beliebige Wallet',
  'swap.memoless.unavailable':
    'Nicht verfügbar für {source} → {target}. Wähle ein Gas-Asset wie BTC, ETH oder LTC zum Senden.',
  'swap.memoless.recipient': '{asset} empfangen an',
  'swap.memoless.info': 'Du erhältst eine Einzahlungsadresse und einen exakten {asset}-Betrag. Kein Memo nötig.',
  'swap.memoless.precision':
    'Der Betrag wird auf {decimals} Dezimalstellen abgerundet: die letzten Ziffern des Betrags identifizieren deinen Swap.',
  'swap.memoless.getDepositAddress': 'Einzahlungsadresse anfordern',
  'swap.memoless.registering': 'Einzahlung wird vorbereitet…',
  'swap.memoless.sendExactly': 'Sende genau (auf {chain})',
  'swap.memoless.toAddress': 'An diese Adresse',
  'swap.memoless.expectedOutput': 'Erwartet:',
  'swap.memoless.expiresIn': 'Läuft ab in {time}',
  'swap.memoless.warning.exact':
    'Sende genau {amount}. Ein anderer Betrag passt nicht zu deinem Swap und wird an die Absenderadresse zurückerstattet.',
  'swap.memoless.warning.oneTx':
    'Sende in einer einzigen Transaktion und stelle sicher, dass keine Gebühren vom Betrag abgezogen werden.',
  'swap.memoless.warning.expiry':
    'Sende vor Ablauf des Timers. Danach ist der Preis nicht mehr garantiert, und eine verspätete Einzahlung kann an die Absenderadresse zurückerstattet werden, die eine Börse dir eventuell nicht gutschreibt.',
  'swap.memoless.warning.chain': 'Sende nur {asset} auf {chain}.',
  'swap.memoless.warning.noMemo': 'Lass das Memo-Feld leer. Ein Memo ersetzt die Referenz und der Swap wird erstattet.',
  'swap.memoless.waiting': 'Warte auf deine Einzahlung. Dies aktualisiert sich automatisch.',
  'swap.memoless.received': 'Einzahlung erhalten. Dein Swap ist unterwegs.',
  'swap.memoless.completed': 'Swap abgeschlossen.',
  'swap.memoless.expired':
    'Diese Einzahlungsadresse ist abgelaufen. Sende nicht mehr dorthin. Eine verspätete Einzahlung kann an die Absenderadresse zurückerstattet werden.',
  'swap.memoless.newDeposit': 'Neue Einzahlung',
  'swap.memoless.cancelInfo':
    'Brich nur ab, wenn du noch nichts gesendet hast. Ein Abbruch stoppt keine bereits gesendete Einzahlung, und diese Ansicht verfolgt sie dann nicht mehr.',
  'swap.memoless.error.amount': 'Der Betrag ist zu klein für eine Einzahlung ohne Wallet.',
  'swap.memoless.error.expired':
    'Die Einzahlungsreferenz ist abgelaufen oder wurde bereits verwendet. Bitte versuche es erneut.',
  'swap.memoless.error.verify':
    'Die Einzahlung konnte auf THORChain nicht verifiziert werden. Sende keine Mittel. Bitte versuche es erneut.',
  'swap.memoless.error.register': 'Einzahlungsadresse konnte nicht abgerufen werden: {error}'
}

export default swap
