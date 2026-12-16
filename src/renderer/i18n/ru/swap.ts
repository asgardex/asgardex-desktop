import { SwapMessages } from '../types'

const swap: SwapMessages = {
  'swap.state.sending': 'Отправка транзакции',
  'swap.state.pending': 'Обмениваю',
  'swap.state.openingChannel': 'Открытие канала Chainflip',
  'swap.state.success': 'Обмен совершён',
  'swap.state.error': 'Ошибка при обмене',
  'swap.input': 'Отдаете',
  'swap.output': 'Получаете',
  'swap.info.max.balance': 'Баланс актива ({balance})',
  'swap.info.max.balanceMinusFee': 'Баланс актива ({balance}) за вычетом комиссии обмена ({fee})',
  'swap.slip.title': 'Проскальзывание',
  'swap.aggregator.fasterReturn': 'Более быстрый возврат ...',
  'swap.aggregator.betterReturn': 'Лучший возврат ...',
  'swap.slip.tolerance': 'Допуск по проскальзыванию',
  'swap.slip.tolerance.info':
    'Чем выше процент, тем большее проскальзывание вы допускаете. Большее проскальзывание включает также более широкий диапазон покрытия расчётных комиссий во избежание прерывания обмена.',
  'swap.streaming.title': 'Статус потокового обмена',
  'swap.streaming.interval': 'Интервал',
  'swap.streaming.interval.info': 'Интервал между обменами. 10 блоков равны 1-минутному интервалу',
  'swap.streaming.quantity': 'Количество',
  'swap.streaming.quantity.info': 'Количество мини-обменов, выполняемых за интервал',
  'swap.errors.amount.balanceShouldCoverChainFee':
    'Комиссия транзакции {fee} должна покрываться вашим балансом (сейчас {balance}).',
  'swap.errors.amount.outputShouldCoverChainFee':
    'Исходящая комиссия {fee} должна покрываться получаемым количеством (сейчас {amount}).',
  'swap.errors.amount.thornodeQuoteError': '{error} : Настроить чек или ввести сумму',
  'swap.previewOnly': 'Только просмотр',
  'swap.previewAndSwap': 'Просмотр и обмен',
  'swap.note.lockedWallet': 'Для обмена необходимо разблокировать кошелек',
  'swap.note.nowallet': 'Для обмена создайте или импортируйте кошелек',
  'swap.errors.asset.missingSourceAsset': 'Исходный актив не поддерживается',
  'swap.errors.asset.missingTargetAsset': 'Целевой актив не поддерживается',
  'swap.errors.pool.notAvailable': 'Пул недоступен {pool}',
  'swap.min.amount.info':
    'Минимальное значение для обмена, чтобы покрыть все комиссии за входящие и исходящие транзакции.',
  'swap.min.result.info':
    'Ваш обмен защищен этим минимальным значением, основанным на выбранном {tolerance}% допуске на проскальзывание. В случае неблагоприятного изменения цены более чем на {tolerance}% ваша сделка будет отменена до подтверждения.',
  'swap.min.result.protected': 'Результат защищённого обмена',
  'swap.address.evm.warning': 'НЕ обменивайте на адреса Смарт-контрактов',
  'swap.quote.expiresIn': 'Котировка истекает через {time}',
  'swap.quote.expired': 'Котировка истекла',
  'swap.streaming.better': 'Streaming по этой котировке даёт на {percent}% больше, чем одиночный своп.',
  'swap.streaming.same': 'Streaming и одиночный своп по этой котировке дают почти одинаково.',
  'swap.mode.title': 'Режим свопа',
  'swap.mode.rapid': 'Rapid',
  'swap.mode.rapid.info': 'Несколько частей в каждом блоке, поэтому они завершаются быстрее.',
  'swap.mode.streaming': 'Streaming',
  'swap.mode.streaming.info': 'Одна часть за интервал.',
  'swap.mode.instant': 'Мгновенно',
  'swap.mode.instant.info': 'Один обмен. Котировка ниже, когда сумма уже делится на части.',
  'swap.fill.oneChunk': '1 часть. Одна за блок.',
  'swap.fill.streamingChunks': '{count} частей, по одной за блок.',
  'swap.fill.rapidSplit': 'Та же сумма. Несколько частей в каждом блоке.',
  'swap.settings.subSwaps.auto': 'Авто количество свопов',
  'swap.destination.title': 'Адрес вывода',
  'swap.destination.info': 'Результат обмена будет отправлен на этот адрес. Проверьте его перед подписанием.',
  'swap.destination.mismatch':
    'Это отличается от получателя, которого вы указали ({recipient}). Продолжайте только если вы узнаете этот адрес.',
  'swap.memoless.toggle': 'Отправить с любого кошелька',
  'swap.memoless.toggle.info': 'Подключение кошелька не нужно. Отправьте с любого кошелька или биржи.',
  'swap.memoless.anyWallet': 'Любой кошелёк',
  'swap.memoless.unavailable': 'Недоступно для {source} → {target}. Выберите газовый актив, например BTC, ETH или LTC.',
  'swap.memoless.recipient': 'Получить {asset} на',
  'swap.memoless.info': 'Вы получите адрес для депозита и точную сумму {asset} для отправки. Мемо не требуется.',
  'swap.memoless.precision':
    'Сумма округляется вниз до {decimals} знаков: последние цифры суммы идентифицируют ваш своп.',
  'swap.memoless.getDepositAddress': 'Получить адрес депозита',
  'swap.memoless.registering': 'Подготовка депозита…',
  'swap.memoless.sendExactly': 'Отправьте ровно (в сети {chain})',
  'swap.memoless.toAddress': 'На этот адрес',
  'swap.memoless.expectedOutput': 'Ожидается:',
  'swap.memoless.expiresIn': 'Истекает через {time}',
  'swap.memoless.warning.exact':
    'Отправьте ровно {amount}. Последние цифры суммы определяют ваш своп: другая сумма может быть возвращена или совпасть с чужим свопом и потеряться.',
  'swap.memoless.warning.oneTx': 'Отправьте одной транзакцией и убедитесь, что комиссия не вычитается из суммы.',
  'swap.memoless.warning.expiry':
    'Отправьте до окончания таймера, не позже. Поздний депозит может быть возвращён или, когда ссылку получит кто-то другой, выполнить его своп. Его может быть невозможно вернуть.',
  'swap.memoless.warning.chain': 'Отправляйте только {asset} в сети {chain}.',
  'swap.memoless.warning.noMemo': 'Оставьте поле memo пустым. Memo заменяет референс, и своп будет возвращён.',
  'swap.memoless.waiting': 'Ожидание депозита. Обновляется автоматически.',
  'swap.memoless.received': 'Депозит получен. Ваш своп выполняется.',
  'swap.memoless.completed': 'Обмен завершён.',
  'swap.memoless.closed':
    'Время для отправки истекло. Не отправляйте сейчас. Если вы уже отправили, ваш депозит продолжает отслеживаться.',
  'swap.memoless.halted':
    'Свопы без мемо приостановлены в THORChain. Не отправляйте сейчас. Если вы уже отправили, ваш депозит продолжает отслеживаться.',
  'swap.memoless.mismatch':
    'Депозит с другой суммой использовал эту ссылку. Если он ваш, своп выполнится как показано. Если нет, не отправляйте {amount}: создайте новый депозит.',
  'swap.memoless.refunded': 'Своп возвращён. THORChain вернул весь депозит или его часть на адрес отправителя.',
  'swap.memoless.expired':
    'Срок действия этой ссылки на депозит истёк. Не отправляйте на него: ссылку может получить кто-то другой, и отправленный сейчас депозит может выполнить его своп и не вернуться. Если вы отправили вовремя, отслеживание продолжается.',
  'swap.memoless.newDeposit': 'Новый депозит',
  'swap.memoless.cancelInfo':
    'Отменяйте, только если вы ещё ничего не отправили. Отмена не останавливает уже отправленный депозит, и этот экран перестанет его отслеживать.',
  'swap.memoless.error.amount': 'Сумма слишком мала для депозита без кошелька.',
  'swap.memoless.error.expired': 'Референс депозита истёк или уже использован. Попробуйте снова.',
  'swap.memoless.error.verify': 'Не удалось проверить депозит в THORChain. Не отправляйте средства. Попробуйте снова.',
  'swap.memoless.error.register': 'Не удалось получить адрес депозита: {error}'
}

export default swap
