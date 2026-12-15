import { SwapMessages } from '../types'

const swap: SwapMessages = {
  'swap.state.sending': 'लेन-देन भेजा जा रहा है',
  'swap.state.pending': 'स्वैपिंग जारी है',
  'swap.state.openingChannel': 'Chainflip चैनल खोला जा रहा है',
  'swap.state.success': 'सफल स्वैप',
  'swap.state.error': 'स्वैप में त्रुटि',
  'swap.input': 'इनपुट',
  'swap.output': 'आउटपुट',
  'swap.info.max.balance': 'कुल संपत्ति संतुलन ({balance})',
  'swap.info.max.balanceMinusFee': 'कुल संपत्ति संतुलन ({balance}) अनुमानित स्वैप शुल्कों ({fee}) द्वारा घटाया गया',
  'swap.slip.title': 'स्लिप',
  'swap.aggregator.fasterReturn': 'तेज वापसी ...',
  'swap.aggregator.betterReturn': 'बेहतर वापसी ...',
  'swap.slip.tolerance': 'स्लिपेज सहिष्णुता',
  'swap.slip.tolerance.info':
    'प्रतिशत जितना अधिक होगा, उतनी अधिक स्लिपेज स्वीकार करेंगे। अधिक स्लिपेज में रद्द स्वैप्स से बचने के लिए अनुमानित शुल्कों को कवर करने के लिए भी व्यापक रेंज शामिल है।',
  'swap.streaming.title': 'स्ट्रीमिंग स्थिति',
  'swap.streaming.interval': 'अंतराल',
  'swap.streaming.interval.info': 'स्वैप्स के बीच का अंतराल, 10 ब्लॉक 1 मिनट का अंतराल है',
  'swap.streaming.quantity': 'मात्रा',
  'swap.streaming.quantity.info': 'प्रति अंतराल कुल मिनी स्वैप्स की मात्रा',
  'swap.errors.amount.balanceShouldCoverChainFee':
    'लेन-देन शुल्क {fee} को आपके संतुलन द्वारा कवर किया जाना चाहिए (वर्तमान में {balance})।',
  'swap.errors.amount.outputShouldCoverChainFee':
    'प्राप्त राशि द्वारा कवर किया जाने वाला आउटबाउंडिंग शुल्क {fee} (वर्तमान में {amount})।',
  'swap.errors.amount.thornodeQuoteError': '{error} : स्लिप या इनपुट राशि समायोजित करें',
  'swap.errors.pool.notAvailable': 'पूल उपलब्ध नहीं है {pool}',
  'swap.previewOnly': 'केवल पूर्वावलोकन',
  'swap.previewAndSwap': 'पूर्वावलोकन और स्वैप',
  'swap.note.lockedWallet': 'स्वैप करने के लिए आपको अपने वॉलेट को अनलॉक करने की आवश्यकता है',
  'swap.note.nowallet': 'स्वैप करने के लिए वॉलेट बनाएं या आयात करें',
  'swap.errors.asset.missingSourceAsset': 'स्रोत संपत्ति गायब है',
  'swap.errors.asset.missingTargetAsset': 'लक्षित संपत्ति गायब है',
  'swap.min.amount.info': 'इनबाउंड और आउटबाउंड लेन-देन के सभी शुल्कों को कवर करने के लिए न्यूनतम स्वैप मूल्य।',
  'swap.min.result.info':
    'चुने गए {tolerance}% स्लिपेज सहिष्णुता के आधार पर आपके स्वैप को इस न्यूनतम मूल्य द्वारा सुरक्षित किया जाता है। यदि मूल्य {tolerance}% से अधिक अनुकूल नहीं बदलता है तो आपका स्वैप लेन-देन पुष्टि से पहले वापस कर दिया जाएगा।',
  'swap.min.result.protected': 'सुरक्षित स्वैप परिणाम',
  'swap.address.evm.warning': 'स्मार्ट कॉन्ट्रैक्ट पतों पर स्वैप न करें',
  'swap.quote.expiresIn': 'कोट {time} में समाप्त होगा',
  'swap.quote.expired': 'कोट समाप्त हो गया',
  'swap.streaming.better': 'इस कोट पर Streaming एक बार के स्वैप से {percent}% बेहतर भरता है।',
  'swap.streaming.same': 'इस कोट पर Streaming और एक बार का स्वैप लगभग बराबर भरते हैं।',
  'swap.mode.title': 'स्वैप मोड',
  'swap.mode.rapid': 'रैपिड',
  'swap.mode.rapid.info': 'हर ब्लॉक में कई हिस्से, इसलिए वे जल्दी पूरे होते हैं।',
  'swap.mode.streaming': 'स्ट्रीमिंग',
  'swap.mode.streaming.info': 'हर अंतराल पर एक हिस्सा।',
  'swap.mode.instant': 'तुरंत',
  'swap.mode.instant.info': 'एक ही बार में पूरा। स्वैप बड़ा होने पर कोट राशि घटती है।',
  'swap.fill.oneChunk': '1 हिस्सा। हर ब्लॉक में एक।',
  'swap.fill.streamingChunks': '{count} हिस्से, हर ब्लॉक में एक।',
  'swap.fill.rapidSplit': 'वही राशि। हर ब्लॉक में कई हिस्से।',
  'swap.settings.subSwaps.auto': 'ऑटो स्वैप संख्या',
  'swap.destination.title': 'आउटपुट गंतव्य',
  'swap.destination.info': 'स्वैप आउटपुट इस पते पर भेजा जाएगा। हस्ताक्षर करने से पहले इसे सत्यापित करें।',
  'swap.destination.mismatch':
    'यह आपके द्वारा दर्ज किए गए प्राप्तकर्ता ({recipient}) से भिन्न है। केवल तभी जारी रखें जब आप इस गंतव्य को पहचानते हों।',
  'swap.memoless.toggle': 'किसी भी वॉलेट से भेजें',
  'swap.memoless.toggle.info': 'वॉलेट कनेक्शन की आवश्यकता नहीं। किसी भी वॉलेट या एक्सचेंज से भेजें।',
  'swap.memoless.anyWallet': 'कोई भी वॉलेट',
  'swap.memoless.unavailable':
    '{source} → {target} के लिए उपलब्ध नहीं है। भेजने के लिए BTC, ETH या LTC जैसा गैस एसेट चुनें।',
  'swap.memoless.recipient': '{asset} यहाँ प्राप्त करें',
  'swap.memoless.info': 'आपको एक जमा पता और भेजने के लिए सटीक {asset} राशि मिलेगी। मेमो की आवश्यकता नहीं है।',
  'swap.memoless.precision':
    'राशि {decimals} दशमलव तक नीचे राउंड की जाती है: राशि के अंतिम अंक आपके स्वैप की पहचान करते हैं।',
  'swap.memoless.getDepositAddress': 'जमा पता प्राप्त करें',
  'swap.memoless.registering': 'आपकी जमा तैयार की जा रही है…',
  'swap.memoless.sendExactly': 'ठीक इतना भेजें ({chain} पर)',
  'swap.memoless.toAddress': 'इस पते पर',
  'swap.memoless.expectedOutput': 'अपेक्षित:',
  'swap.memoless.expiresIn': '{time} में समाप्त',
  'swap.memoless.warning.exact':
    'ठीक {amount} भेजें। इसके आखिरी अंक आपके स्वैप की पहचान हैं: अलग राशि वापस की जा सकती है, या किसी दूसरे स्वैप से मेल खाकर खो सकती है।',
  'swap.memoless.warning.oneTx': 'इसे एक ही लेनदेन में भेजें, और सुनिश्चित करें कि शुल्क राशि से नहीं काटा जाए।',
  'swap.memoless.warning.expiry':
    'टाइमर खत्म होने से पहले भेजें, बाद में नहीं। देर से आई जमा वापस की जा सकती है, या संदर्भ किसी और को मिलने के बाद उसका स्वैप चला सकती है। इसे वापस पाना संभव न हो।',
  'swap.memoless.warning.chain': 'केवल {chain} पर {asset} भेजें।',
  'swap.memoless.warning.noMemo':
    'मेमो फ़ील्ड खाली छोड़ें। मेमो रेफ़रेंस की जगह ले लेता है और स्वैप वापस कर दिया जाता है।',
  'swap.memoless.waiting': 'आपकी जमा की प्रतीक्षा है। यह अपने आप अपडेट होता है।',
  'swap.memoless.received': 'जमा प्राप्त हुई। आपका स्वैप प्रक्रिया में है।',
  'swap.memoless.completed': 'स्वैप पूरा हुआ।',
  'swap.memoless.closed':
    'भेजने का समय खत्म हो गया है। अभी न भेजें। अगर आप पहले ही भेज चुके हैं, तो आपकी जमा पर नज़र रखी जा रही है।',
  'swap.memoless.halted':
    'THORChain पर बिना मेमो वाले स्वैप रोके गए हैं। अभी न भेजें। अगर आप पहले ही भेज चुके हैं, तो आपकी जमा पर नज़र रखी जा रही है।',
  'swap.memoless.mismatch':
    'अलग राशि की एक जमा ने यह संदर्भ इस्तेमाल किया। अगर वह आपकी थी, तो स्वैप दिखाए अनुसार होगा। अगर नहीं, तो {amount} न भेजें: नई जमा शुरू करें।',
  'swap.memoless.refunded': 'स्वैप वापस किया गया। THORChain ने जमा का पूरा या कुछ हिस्सा भेजने वाले पते पर लौटा दिया।',
  'swap.memoless.expired':
    'यह जमा संदर्भ समाप्त हो गया है। इस पर न भेजें: यह किसी और को दिया जा सकता है, और अभी भेजी गई जमा उसका स्वैप चला सकती है और वापस न मिले। अगर आपने समय पर भेजा है, तो इस पर नज़र रखी जा रही है।',
  'swap.memoless.newDeposit': 'नई जमा',
  'swap.memoless.cancelInfo':
    'केवल तभी रद्द करें जब आपने अभी तक कुछ नहीं भेजा हो। रद्द करने से पहले से भेजी गई जमा नहीं रुकती, और यह स्क्रीन उसे ट्रैक करना बंद कर देती है।',
  'swap.memoless.error.amount': 'बिना वॉलेट की जमा के लिए राशि बहुत कम है।',
  'swap.memoless.error.expired': 'जमा संदर्भ समाप्त हो गया या पहले ही उपयोग हो चुका है। कृपया पुनः प्रयास करें।',
  'swap.memoless.error.verify': 'THORChain पर जमा सत्यापित नहीं हो सकी। धनराशि न भेजें। कृपया पुनः प्रयास करें।',
  'swap.memoless.error.register': 'जमा पता प्राप्त नहीं हो सका: {error}'
}
export default swap
