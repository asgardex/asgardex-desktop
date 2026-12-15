import { SwapMessages } from '../types'

const swap: SwapMessages = {
  'swap.state.sending': 'Enviando transacción',
  'swap.state.pending': 'Intercambio',
  'swap.state.openingChannel': 'Abriendo canal de Chainflip',
  'swap.state.success': 'Canje satisfactorio',
  'swap.state.error': 'Error de intercambio',
  'swap.input': 'Entrada',
  'swap.output': 'Salida',
  'swap.info.max.balance': 'Saldo activo total({balance})',
  'swap.info.max.balanceMinusFee':
    'Saldo total del activo ({balance}) restado por las comisiones estimadas del swap ( {fee})',
  'swap.slip.title': 'Bajada',
  'swap.aggregator.fasterReturn': 'Retorno más rápido ...',
  'swap.aggregator.betterReturn': 'Mejor retorno ...',
  'swap.slip.tolerance': 'Bajada tolerancia',
  'swap.slip.tolerance.info':
    'Cuanto mayor sea el porcentaje, más deslizamiento aceptará. Más deslizamiento incluye también un rango más amplio para cubrir las comisiones estimadas para evitar swaps abortados.',
  'swap.streaming.interval': 'Intervalo',
  'swap.streaming.title': 'Estado del streaming',
  'swap.streaming.interval.info': 'Intervalo entre intercambios, 10 bloques es un intervalo de 1 minuto',
  'swap.streaming.quantity': 'Cantidad',
  'swap.streaming.quantity.info': 'La cantidad de mini swaps totales realizados por intervalo',
  'swap.errors.amount.balanceShouldCoverChainFee':
    'La comisión por transacción {fee} debe estar cubierta por su saldo (actualmente {balance}).',
  'swap.errors.amount.outputShouldCoverChainFee':
    'La comisión de salida de {fee} debe cubrirse con el importe recibido (actualmente {amount}).',
  'swap.errors.amount.thornodeQuoteError': '{error} : Ajustar el deslizamiento o la cantidad de entrada',
  'swap.previewOnly': 'Solo vista previa',
  'swap.previewAndSwap': 'Vista previa e intercambio',
  'swap.note.lockedWallet': 'Necesitas desbloquear tu monedero para intercambiar',
  'swap.note.nowallet': 'Crear o importar un monedero para intercambiar',
  'swap.errors.asset.missingSourceAsset': 'Falta el activo de origen',
  'swap.errors.asset.missingTargetAsset': 'Falta el activo de destino',
  'swap.errors.pool.notAvailable': 'La fondo no está disponible {pool}',
  'swap.min.amount.info':
    'Valor mínimo a intercambiar para cubrir todas las comisiones de las transacciones entrantes y salientes.',
  'swap.min.result.info':
    'Su swap está protegido por este valor mínimo basado en el {tolerance}% de tolerancia de deslizamiento seleccionado. En caso de que el precio cambie desfavorablemente más del {tolerance}%, su operación de swap se revertirá antes de la confirmación.',
  'swap.min.result.protected': 'Resultado del swap protegido',
  'swap.address.evm.warning': 'NO intercambiar a direcciones de Smart Contract',
  'swap.quote.expiresIn': 'La cotización caduca en {time}',
  'swap.quote.expired': 'Cotización caducada',
  'swap.streaming.better': 'Streaming rinde un {percent}% más que un swap único en esta cotización.',
  'swap.streaming.same': 'Streaming y un swap único rinden casi lo mismo en esta cotización.',
  'swap.mode.title': 'Modo de swap',
  'swap.mode.rapid': 'Rapid',
  'swap.mode.rapid.info': 'Varios tramos por bloque, así terminan antes.',
  'swap.mode.streaming': 'Streaming',
  'swap.mode.streaming.info': 'Un tramo por intervalo.',
  'swap.mode.instant': 'Instantáneo',
  'swap.mode.instant.info': 'Un solo cambio. El importe baja cuando el swap es bastante grande para dividirse.',
  'swap.fill.oneChunk': '1 tramo. Uno por bloque.',
  'swap.fill.streamingChunks': '{count} tramos, uno por bloque.',
  'swap.fill.rapidSplit': 'El mismo monto. Varios tramos por bloque.',
  'swap.settings.subSwaps.auto': 'Cantidad auto de swaps',
  'swap.destination.title': 'Destino de salida',
  'swap.destination.info': 'La salida del swap se enviará a esta dirección. Verifica antes de firmar.',
  'swap.destination.mismatch':
    'Esto difiere del destinatario que ingresaste ({recipient}). Solo continúa si reconoces este destino.',
  'swap.memoless.toggle': 'Enviar desde cualquier billetera',
  'swap.memoless.toggle.info': 'No necesitas conectar una billetera. Envía desde cualquier billetera o exchange.',
  'swap.memoless.anyWallet': 'Cualquier billetera',
  'swap.memoless.unavailable':
    'No disponible para {source} → {target}. Elige un activo de gas como BTC, ETH o LTC para enviar.',
  'swap.memoless.recipient': 'Recibir {asset} en',
  'swap.memoless.info':
    'Obtendrás una dirección de depósito y un monto exacto de {asset} para enviar. No se necesita memo.',
  'swap.memoless.precision':
    'El monto se redondea hacia abajo a {decimals} decimales: los últimos dígitos del monto identifican tu swap.',
  'swap.memoless.getDepositAddress': 'Obtener dirección de depósito',
  'swap.memoless.registering': 'Preparando tu depósito…',
  'swap.memoless.sendExactly': 'Envía exactamente (en {chain})',
  'swap.memoless.toAddress': 'A esta dirección',
  'swap.memoless.expectedOutput': 'Esperado:',
  'swap.memoless.expiresIn': 'Expira en {time}',
  'swap.memoless.warning.exact':
    'Envía exactamente {amount}. Sus últimos dígitos identifican tu swap: un monto distinto puede reembolsarse o coincidir con otro swap y perderse.',
  'swap.memoless.warning.oneTx':
    'Envíalo en una sola transacción y asegúrate de que las comisiones no se descuenten del monto.',
  'swap.memoless.warning.expiry':
    'Envía antes de que termine el temporizador, no después. Un depósito tardío puede reembolsarse o, cuando la referencia se asigne a otra persona, ejecutar su swap. Puede no ser recuperable.',
  'swap.memoless.warning.chain': 'Envía solo {asset} en {chain}.',
  'swap.memoless.warning.noMemo':
    'Deja vacío el campo de memo. Un memo reemplaza la referencia y el swap se reembolsa.',
  'swap.memoless.waiting': 'Esperando tu depósito. Se actualiza automáticamente.',
  'swap.memoless.received': 'Depósito recibido. Tu swap está en camino.',
  'swap.memoless.completed': 'Intercambio completado.',
  'swap.memoless.closed':
    'El tiempo para enviar ha terminado. No envíes ahora. Si ya enviaste, se sigue vigilando tu depósito.',
  'swap.memoless.halted':
    'Los swaps sin memo están pausados en THORChain. No envíes ahora. Si ya enviaste, se sigue vigilando tu depósito.',
  'swap.memoless.mismatch':
    'Un depósito de otro monto usó esta referencia. Si fue tuyo, se intercambia como se muestra. Si no, no envíes {amount}: solicita un nuevo depósito.',
  'swap.memoless.refunded': 'Swap reembolsado. THORChain devolvió todo o parte del depósito a la dirección de envío.',
  'swap.memoless.expired':
    'Esta referencia de depósito ha expirado. No envíes fondos a ella: puede asignarse a otra persona, y un depósito enviado ahora puede ejecutar su swap y no ser recuperable. Si enviaste a tiempo, se sigue vigilando.',
  'swap.memoless.newDeposit': 'Nuevo depósito',
  'swap.memoless.cancelInfo':
    'Cancela solo si aún no has enviado nada. Cancelar no detiene un depósito ya enviado, y esta pantalla deja de seguirlo.',
  'swap.memoless.error.amount': 'El monto es demasiado pequeño para un depósito sin billetera.',
  'swap.memoless.error.expired': 'La referencia del depósito expiró o ya fue usada. Inténtalo de nuevo.',
  'swap.memoless.error.verify': 'No se pudo verificar el depósito en THORChain. No envíes fondos. Inténtalo de nuevo.',
  'swap.memoless.error.register': 'No se pudo obtener una dirección de depósito: {error}'
}

export default swap
