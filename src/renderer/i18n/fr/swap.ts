import { SwapMessages } from '../types'

const swap: SwapMessages = {
  'swap.state.sending': 'Envoi de la transaction',
  'swap.state.pending': 'Échange en cours',
  'swap.state.openingChannel': 'Ouverture du canal Chainflip',
  'swap.state.success': 'Échange réussi',
  'swap.state.error': "Erreur lors de l'échange",
  'swap.input': 'Entrée',
  'swap.output': 'Sortie',
  'swap.info.max.balance': "Solde total de l'actif ({balance})",
  'swap.info.max.balanceMinusFee': "Solde total de l'actif ({balance}) moins les frais d'échange estimés ({fee})",
  'swap.slip.title': 'Slippage',
  'swap.aggregator.fasterReturn': 'Retour plus rapide ...',
  'swap.aggregator.betterReturn': 'Meilleur retour ...',
  'swap.slip.tolerance': 'Tolérance de slippage',
  'swap.slip.tolerance.info':
    "Plus le pourcentage est élevé, plus vous acceptez de slippage. Ceci inclus également un écart plus important pour couvrir les frais estimés, afin d'éviter les échanges avortés.",
  'swap.streaming.title': 'Statut de Diffusion',
  'swap.streaming.interval': 'Intervalle',
  'swap.streaming.interval.info': 'Intervalle entre les échanges, 10 blocs correspondent à un intervalle de 1 minute',
  'swap.streaming.quantity': 'Quantité',
  'swap.streaming.quantity.info': 'La quantité totale de mini-swaps effectuée par intervalle',
  'swap.errors.amount.balanceShouldCoverChainFee':
    '{fee} de frais de transaction doivent être couverts par votre solde (actuellement {balance}).',
  'swap.errors.amount.outputShouldCoverChainFee':
    '{fee} de frais de sortie doivent être couverts par la réception du montant (actuellement {amount}).',
  'swap.errors.amount.thornodeQuoteError': '{error} : Ajuster le reçu ou le montant saisi',
  'swap.previewOnly': 'Aperçu uniquement',
  'swap.previewAndSwap': 'Aperçu & Échange',
  'swap.note.lockedWallet': 'Vous devez déverrouiller votre portefeuille pour échanger',
  'swap.note.nowallet': 'Créez ou importez un portefeuille pour échanger',
  'swap.errors.asset.missingSourceAsset': 'Actif source manquant',
  'swap.errors.asset.missingTargetAsset': 'Actif cible manquant',
  'swap.errors.pool.notAvailable': 'Pool non disponible {pool}',
  'swap.min.amount.info':
    'Valeur minimale à échanger pour couvrir tous les frais des transactions entrantes et sortantes.',
  'swap.min.result.info':
    "Votre échange est protégé par cette valeur minimale basée sur la tolérance de slippage de {tolerance} % sélectionnée. Dans le cas où le prix change défavorablement de plus de {tolerance} %, votre transaction d'échange sera annulée avant la confirmation.",
  'swap.min.result.protected': 'Résultat du swap protégé',
  'swap.address.evm.warning': 'NE PAS échanger vers des adresses de Smart Contract',
  'swap.quote.expiresIn': 'Le devis expire dans {time}',
  'swap.quote.expired': 'Devis expiré',
  'swap.streaming.better': 'Le streaming rapporte {percent} % de plus qu’un swap unique sur ce devis.',
  'swap.streaming.same': 'Le streaming et un swap unique rapportent à peu près autant sur ce devis.',
  'swap.mode.title': 'Mode de swap',
  'swap.mode.rapid': 'Rapid',
  'swap.mode.rapid.info': 'Plusieurs parts par bloc, elles finissent plus vite.',
  'swap.mode.streaming': 'Streaming',
  'swap.mode.streaming.info': 'Une part par intervalle.',
  'swap.mode.instant': 'Instantané',
  'swap.mode.instant.info': 'Un seul échange. Le montant baisse quand le swap est assez gros pour être découpé.',
  'swap.fill.oneChunk': '1 part. Une par bloc.',
  'swap.fill.streamingChunks': '{count} parts, une par bloc.',
  'swap.fill.rapidSplit': 'Même montant. Plusieurs parts par bloc.',
  'swap.settings.subSwaps.auto': 'Nombre auto de swaps',
  'swap.destination.title': 'Destination de sortie',
  'swap.destination.info': 'La sortie du swap sera envoyée à cette adresse. Vérifiez-la avant de signer.',
  'swap.destination.mismatch':
    'Cela diffère du destinataire que vous avez entré ({recipient}). Continuez uniquement si vous reconnaissez cette destination.',
  'swap.memoless.toggle': "Envoyer depuis n'importe quel portefeuille",
  'swap.memoless.toggle.info':
    "Aucune connexion de portefeuille nécessaire. Envoyez depuis n'importe quel portefeuille ou exchange.",
  'swap.memoless.anyWallet': "N'importe quel portefeuille",
  'swap.memoless.unavailable':
    'Non disponible pour {source} → {target}. Choisissez un actif de gas comme BTC, ETH ou LTC à envoyer.',
  'swap.memoless.recipient': 'Recevoir {asset} à',
  'swap.memoless.info':
    'Vous obtiendrez une adresse de dépôt et un montant exact de {asset} à envoyer. Aucun mémo nécessaire.',
  'swap.memoless.precision':
    'Le montant est arrondi à {decimals} décimales : les derniers chiffres du montant identifient votre swap.',
  'swap.memoless.getDepositAddress': 'Obtenir une adresse de dépôt',
  'swap.memoless.registering': 'Préparation de votre dépôt…',
  'swap.memoless.sendExactly': 'Envoyez exactement (sur {chain})',
  'swap.memoless.toAddress': 'À cette adresse',
  'swap.memoless.expectedOutput': 'Attendu :',
  'swap.memoless.expiresIn': 'Expire dans {time}',
  'swap.memoless.warning.exact':
    'Envoyez exactement {amount}. Ses derniers chiffres identifient votre swap : un autre montant peut être remboursé, ou correspondre à un autre swap et être perdu.',
  'swap.memoless.warning.oneTx':
    'Envoyez-le en une seule transaction et assurez-vous que les frais ne sont pas déduits du montant.',
  'swap.memoless.warning.expiry':
    "Envoyez avant la fin du minuteur, pas après. Un dépôt tardif peut être remboursé ou, une fois la référence attribuée à quelqu'un d'autre, exécuter son swap. Il peut être irrécupérable.",
  'swap.memoless.warning.chain': "N'envoyez que du {asset} sur {chain}.",
  'swap.memoless.warning.noMemo': 'Laissez le champ mémo vide. Un mémo remplace la référence et le swap est remboursé.',
  'swap.memoless.waiting': 'En attente de votre dépôt. Mise à jour automatique.',
  'swap.memoless.received': 'Dépôt reçu. Votre swap est en cours.',
  'swap.memoless.completed': 'Échange terminé.',
  'swap.memoless.closed':
    "Le délai d'envoi est terminé. N'envoyez rien maintenant. Si vous avez déjà envoyé, votre dépôt reste surveillé.",
  'swap.memoless.halted':
    "Les swaps sans mémo sont suspendus sur THORChain. N'envoyez rien maintenant. Si vous avez déjà envoyé, votre dépôt reste surveillé.",
  'swap.memoless.mismatch':
    "Un dépôt d'un autre montant a utilisé cette référence. S'il était le vôtre, il est échangé comme indiqué. Sinon, n'envoyez pas {amount} : demandez un nouveau dépôt.",
  'swap.memoless.refunded': "Swap remboursé. THORChain a renvoyé tout ou partie du dépôt à l'adresse d'envoi.",
  'swap.memoless.expired':
    "Cette référence de dépôt a expiré. N'y envoyez rien : elle peut être attribuée à quelqu'un d'autre, et un dépôt envoyé maintenant peut exécuter son swap et être irrécupérable. Si vous avez envoyé à temps, la surveillance continue.",
  'swap.memoless.newDeposit': 'Nouveau dépôt',
  'swap.memoless.cancelInfo':
    "N'annulez que si vous n'avez encore rien envoyé. L'annulation n'arrête pas un dépôt déjà envoyé, et cet écran cesse de le suivre.",
  'swap.memoless.error.amount': 'Le montant est trop faible pour un dépôt sans portefeuille.',
  'swap.memoless.error.expired': 'La référence du dépôt a expiré ou a déjà été utilisée. Veuillez réessayer.',
  'swap.memoless.error.verify':
    "Le dépôt n'a pas pu être vérifié sur THORChain. N'envoyez pas de fonds. Veuillez réessayer.",
  'swap.memoless.error.register': "Impossible d'obtenir une adresse de dépôt : {error}"
}

export default swap
