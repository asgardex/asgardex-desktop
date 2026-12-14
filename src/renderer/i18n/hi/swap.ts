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
  'swap.mode.title': 'स्वैप मोड',
  'swap.mode.rapid': 'रैपिड',
  'swap.mode.rapid.info': 'हर ब्लॉक में कई हिस्से, इसलिए वे जल्दी पूरे होते हैं.',
  'swap.mode.streaming': 'स्ट्रीमिंग',
  'swap.mode.streaming.info': 'हर अंतराल पर एक हिस्सा.',
  'swap.mode.instant': 'तुरंत',
  'swap.mode.instant.info': 'एक ही बार में पूरा. स्वैप बड़ा होने पर कोट राशि घटती है.',
  'swap.fill.oneChunk': '1 हिस्सा. हर ब्लॉक में एक.',
  'swap.fill.streamingChunks': '{count} हिस्से, हर ब्लॉक में एक.',
  'swap.fill.rapidSame': 'इस राशि पर वही भराव.',
  'swap.fill.rapidSplit': 'वही राशि. हर ब्लॉक में कई हिस्से.',
  'swap.fill.instantSame': 'इस राशि पर तुरंत दोनों के बराबर है.',
  'swap.settings.subSwaps.auto': 'ऑटो स्वैप संख्या',
  'swap.destination.title': 'आउटपुट गंतव्य',
  'swap.destination.info': 'स्वैप आउटपुट इस पते पर भेजा जाएगा। हस्ताक्षर करने से पहले इसे सत्यापित करें।',
  'swap.destination.mismatch':
    'यह आपके द्वारा दर्ज किए गए प्राप्तकर्ता ({recipient}) से भिन्न है। केवल तभी जारी रखें जब आप इस गंतव्य को पहचानते हों।'
}
export default swap
