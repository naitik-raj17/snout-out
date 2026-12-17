import { createContext, useContext } from 'react'

const en = {
  tagline: 'A warm corner for street animals',
  needHelp: n => n === 0 ? 'No one is waiting in the cold right now' : n === 1 ? '1 spot needs a warm corner tonight' : `${n} spots need a warm corner tonight`,
  loading: 'Loading spots…', report: 'Report an animal', nearMe: 'Near me', volunteer: 'Volunteer', back: 'Back to the map',
  empty: 'See a shivering dog or cat? Take a photo and a volunteer can find it.',
  how: 'How it works', how1: 'Take a photo of the animal. No account needed.', how2: 'A volunteer nearby taps “I’ll help” and brings dry bedding and food.', how3: 'Their after-photo turns the pin green.',
  URGENT: 'Urgent', OPEN: 'Needs help', CLAIMED: 'Help is coming', DONE: 'Warm now', STALE: 'Not seen lately',
  animals: n => n === 1 ? '1 animal' : `${n} animals`, reports: n => n === 1 ? '1 report' : `${n} reports`,
  seen: ago => `Seen ${ago}`, closed: ago => `Helped ${ago}`,
  safety: "Leave bedding and food nearby. Never touch or pick up an animal you don't know.",
  takePhoto: 'Take a photo', retake: 'Take it again', photoHint: 'Stay a few steps away, and keep people out of the photo. We hide any faces we find.',
  where: 'Where is the animal?', locating: 'Finding your location…', located: 'Wrong place? Tap the map to move the pin.', noLocation: 'We can’t see your location. Tap the map where the animal is.',
  note: 'Add a note (optional)', notePh: '3 puppies under the tea stall', young: 'There are puppies or kittens',
  send: 'Send report', sending: 'Checking the photo…', 
  thanks: 'Reported. Thank you.', merged: 'Someone already reported these animals. We added your photo.',
  found: (n, u) => `${n === 1 ? '1 animal' : `${n} animals`} found${u ? ', marked urgent' : ''}.`,
  faces: n => n === 1 ? '1 face was hidden.' : `${n} faces were hidden.`,
  view: 'See this spot', share: 'Share on WhatsApp',
  shareText: (n, note, url) => `🐾 ${n === 1 ? 'An animal needs' : `${n} animals need`} a warm corner tonight${note ? `: “${note}”` : ''}. Can you bring a dry sack and some food?\n${url}`,
  shareDone: url => `🐾 These animals have a warm corner tonight. See the before and after:\n${url}`,
  directions: 'Get directions', help: 'I’ll help', helping: 'Claiming…', loginHelp: 'Log in or sign up so others know someone is coming.',
  yours: until => `You’re helping here until ${until}. After that the spot reopens for others.`, theirs: until => `A volunteer is on the way. If they can’t make it, the spot reopens at ${until}.`,
  kit: 'Warm kit', kit1: 'Dry sack or cardboard box', kit2: 'Bowl of water', kit3: 'Plain food: no chocolate, onion or spicy food', kit4: 'Keep a safe distance',
  done: 'Upload the after-photo', closing: 'Closing the spot…', 
  still: 'Are they still there?', stillYes: 'Still here', stillNo: 'Gone', votedYes: 'Thanks. We’ll keep this spot on the map.', votedNo: 'Thanks. If one more person agrees, the spot leaves the map.',
  before: 'Before', after: 'After', slider: 'Compare before and after', missing: 'This spot is no longer on the map.',
  vTitle: 'Volunteer', vIntro: 'On nights of 6 °C or colder, we email you the open spots within 10 km at 7 PM.', vPlace: 'Where do you usually help?', vAlerts: 'Email me on cold nights', save: 'Save', saving: 'Saving…', saved: 'Saved.', savedMail: 'Saved. If this is your first time, open the AWS email we sent you and confirm.', logout: 'Log out', myClaims: 'You’re helping at', pickPlace: 'Tap the map, or use your location.', useHere: 'Use my location',
  photoOf: 'Photo of the animals at this spot',
}
const hi = {
  tagline: 'सड़क के जानवरों के लिए गरम कोना',
  needHelp: n => n === 0 ? 'अभी कोई ठंड में इंतज़ार नहीं कर रहा' : `आज रात ${n} जगह मदद चाहिए`,
  loading: 'जगहें आ रही हैं…', report: 'जानवर की सूचना दें', nearMe: 'मेरे पास', volunteer: 'स्वयंसेवक', back: 'नक्शे पर वापस',
  empty: 'ठंड से काँपता कुत्ता या बिल्ली दिखी? फ़ोटो लें, कोई स्वयंसेवक वहाँ पहुँच सकेगा।',
  how: 'यह कैसे काम करता है', how1: 'जानवर की फ़ोटो लें। खाता बनाने की ज़रूरत नहीं।', how2: 'पास का स्वयंसेवक “मैं मदद करूँगा/करूँगी” दबाकर सूखा बिस्तर और खाना लाता है।', how3: 'बाद की फ़ोटो आते ही निशान हरा हो जाता है।',
  URGENT: 'तुरंत मदद', OPEN: 'मदद चाहिए', CLAIMED: 'मदद आ रही है', DONE: 'अब गरम है', STALE: 'काफ़ी देर से नहीं दिखे',
  animals: n => `${n} जानवर`, reports: n => `${n} सूचना`,
  seen: ago => `${ago} देखा गया`, closed: ago => `${ago} मदद मिली`,
  safety: 'बिस्तर और खाना पास में रख दें। अनजान जानवर को न छुएँ, न उठाएँ।',
  takePhoto: 'फ़ोटो लें', retake: 'दोबारा लें', photoHint: 'कुछ कदम दूर रहें और फ़ोटो में लोगों को न लें। जो चेहरे हमें दिखते हैं, उन्हें हम छिपा देते हैं।',
  where: 'जानवर कहाँ है?', locating: 'आपकी जगह ढूँढ रहे हैं…', located: 'जगह गलत है? निशान हटाने के लिए नक्शे पर दबाएँ।', noLocation: 'आपकी जगह नहीं मिली। नक्शे पर वहाँ दबाएँ जहाँ जानवर है।',
  note: 'कुछ लिखें (ज़रूरी नहीं)', notePh: 'चाय की दुकान के नीचे 3 पिल्ले', young: 'यहाँ पिल्ले या बिल्ली के बच्चे हैं',
  send: 'सूचना भेजें', sending: 'फ़ोटो जाँच रहे हैं…',
  thanks: 'सूचना मिल गई। धन्यवाद।', merged: 'इनकी सूचना पहले से है। आपकी फ़ोटो जोड़ दी गई।',
  found: (n, u) => `${n} जानवर मिले${u ? ', तुरंत मदद चाहिए' : ''}।`, faces: n => `${n} चेहरा छिपाया गया।`,
  view: 'यह जगह देखें', share: 'WhatsApp पर भेजें',
  shareText: (n, note, url) => `🐾 आज रात ${n} जानवर को गरम कोना चाहिए${note ? `: “${note}”` : ''}। क्या आप सूखी बोरी और खाना ला सकते हैं?\n${url}`,
  shareDone: url => `🐾 इन जानवरों को आज गरम कोना मिल गया। पहले और बाद की फ़ोटो देखें:\n${url}`,
  directions: 'रास्ता देखें', help: 'मैं मदद करूँगा/करूँगी', helping: 'दर्ज हो रहा है…', loginHelp: 'लॉग इन करें ताकि दूसरों को पता रहे कि कोई आ रहा है।',
  yours: u => `आप ${u} तक यहाँ मदद कर रहे हैं। उसके बाद यह जगह दूसरों के लिए खुल जाएगी।`, theirs: u => `एक स्वयंसेवक रास्ते में है। वे न पहुँचे तो जगह ${u} पर फिर खुल जाएगी।`,
  kit: 'साथ क्या लाएँ', kit1: 'सूखी बोरी या गत्ते का डिब्बा', kit2: 'पानी का कटोरा', kit3: 'सादा खाना: चॉकलेट, प्याज़ या मसालेदार नहीं', kit4: 'सुरक्षित दूरी रखें',
  done: 'बाद की फ़ोटो भेजें', closing: 'दर्ज हो रहा है…',
  still: 'क्या वे अब भी वहाँ हैं?', stillYes: 'अब भी यहीं हैं', stillNo: 'चले गए', votedYes: 'धन्यवाद। यह जगह नक्शे पर रहेगी।', votedNo: 'धन्यवाद। एक और व्यक्ति के बताने पर यह जगह हट जाएगी।',
  before: 'पहले', after: 'बाद में', slider: 'पहले और बाद की तुलना करें', missing: 'यह जगह अब नक्शे पर नहीं है।',
  vTitle: 'स्वयंसेवक', vIntro: '6 °C या उससे ठंडी रातों में हम शाम 7 बजे 10 किमी के अंदर की जगहें ईमेल करते हैं।', vPlace: 'आप आम तौर पर कहाँ मदद करते हैं?', vAlerts: 'ठंडी रातों में मुझे ईमेल करें', save: 'सहेजें', saving: 'सहेज रहे हैं…', saved: 'सहेज लिया।', savedMail: 'सहेज लिया। पहली बार है तो AWS से आया ईमेल खोलकर पुष्टि करें।', logout: 'लॉग आउट', myClaims: 'आप यहाँ मदद कर रहे हैं', pickPlace: 'नक्शे पर दबाएँ या अपनी जगह इस्तेमाल करें।', useHere: 'मेरी जगह इस्तेमाल करें',
  photoOf: 'इस जगह के जानवरों की फ़ोटो',
  errors: {
    "We couldn't see a dog or cat in this photo.": 'इस फ़ोटो में कुत्ता या बिल्ली नहीं दिखी।',
    "We couldn't read this photo. Please take it again.": 'फ़ोटो पढ़ी नहीं जा सकी। दोबारा लें।',
    'The photo did not upload. Please try again.': 'फ़ोटो नहीं पहुँची। दोबारा कोशिश करें।',
    'Someone else is already helping here.': 'यहाँ कोई और पहले से मदद कर रहा है।',
    'Only the volunteer who claimed this spot can close it.': 'यह जगह वही बंद कर सकता है जो यहाँ मदद कर रहा है।',
    'This spot is already closed.': 'यह जगह पहले ही बंद हो चुकी है।',
    'No connection. Check your internet and try again.': 'इंटरनेट नहीं है। जाँचकर दोबारा कोशिश करें।',
    'Something went wrong. Please try again.': 'कुछ गड़बड़ हुई। दोबारा कोशिश करें।',
  },
}
const langs = { en, hi }
export const makeT = lang => Object.assign((key, ...args) => {
  const v = langs[lang][key] ?? en[key]
  return typeof v === 'function' ? v(...args) : v
}, {
  lang,
  error: e => langs[lang].errors?.[e.message] ?? e.message,
  ago(ms) {
    const mins = Math.round((ms - Date.now()) / 60e3), f = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' })
    if (mins > -2) return lang === 'hi' ? 'अभी-अभी' : 'just now'
    return mins > -60 ? f.format(Math.min(mins, 0), 'minute') : mins > -1440 ? f.format(Math.round(mins / 60), 'hour') : f.format(Math.round(mins / 1440), 'day')
  },
  time: ms => new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' }).format(ms),
})
export const LangContext = createContext(makeT('en'))
export const useT = () => useContext(LangContext)
