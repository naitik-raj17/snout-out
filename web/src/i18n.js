import { createContext, useContext } from 'react'

const en = {
  brand: 'Garam Kona', brr: 'BRRR.', tonight: 'tonight',
  needHelp: n => n === 0 ? 'No one is waiting in the cold right now' : n === 1 ? '1 spot needs a hero tonight' : `${n} spots need a hero tonight`,
  loading: 'Loading spots…', emptyTitle: 'All quiet', empty: 'See a shivering dog or cat? Take a photo and a volunteer can find it.', noneHere: 'Nothing here right now.', noneNear: 'No spots within 5 km of you.',
  map: 'Map', reportTab: 'Report', settings: 'Settings', back: 'Back', nearYou: 'SPOTS', you: 'You',
  all: 'All', urgentOnly: 'Urgent', nearMe: 'Near me',
  how: 'How it works', how1: 'Snap a photo of the animal. No account needed.', how2: 'A hero nearby taps “I’m going!” and brings dry bedding and food.', how3: 'Their after-photo turns the pin green.',
  URGENT: 'Urgent', OPEN: 'Needs help', CLAIMED: 'Hero going', DONE: 'Warm now', STALE: 'Not seen lately',
  animals: n => n === 1 ? '1 animal' : `${n} animals`, reports: n => n === 1 ? '1 report' : `${n} reports`,
  seen: ago => `Seen ${ago}`, closed: ago => `Helped ${ago}`, km: d => d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} m away` : `${(d / 1000).toFixed(1)} km away`,
  left: (h, m) => h ? `${h}h ${m}m` : `${m}m`, leftWord: 'left', compare: 'See before / after',
  safety: "Please don't touch or pick up an animal you don't know.",
  report: 'Report an animal', snap: 'Snap', whereStep: 'Where', sendStep: 'Send',
  takePhoto: 'Snap a photo', retake: 'Retake', photoHint: 'Stay a few steps away, and keep people out of the photo. We hide any faces we find.',
  locating: 'Finding your location…', located: 'Wrong place? Tap the map to move the pin.', noLocation: 'We can’t see your location. Tap the map where the animal is.',
  note: 'Where exactly? Anything helpers should know? (optional)', notePh: '3 puppies under the tea stall', young: 'There are puppies or kittens',
  noAccount: 'No account needed to report.', send: 'Send for help', sending: 'Checking the photo…',
  live: 'IT’S LIVE!', thanks: 'Your spot is on the map', thanksSub: 'Volunteers nearby can see it now. Share it so help comes faster.', merged: 'Someone already spotted them', mergedSub: 'We added your photo to their spot. Share it so help comes faster.',
  found: (n, u) => `AI check: ${n === 1 ? '1 animal' : `${n} animals`} found.${u ? ' This spot is marked urgent.' : ''}`,
  faces: n => `We hid ${n === 1 ? '1 face' : `${n} faces`} to protect privacy.`,
  shareTag: 'SHARE', preview: 'Message preview', view: 'See this spot', share: 'Share on WhatsApp', copy: 'Copy link', copied: 'Copied!', more: 'More apps', toMap: 'Back to map',
  shareText: (n, note) => `🐾 ${n === 1 ? 'An animal needs' : `${n} animals need`} a warm corner tonight${note ? `: “${note}”` : ''}. Can you bring a dry sack or some food?`,
  shareDone: () => '🐾 These animals have a warm corner tonight. See the before and after:',
  spot: 'Spot', directions: 'Open in Maps', help: 'I’m going!', helping: 'Saving your spot…', helpHint: 'You’ll have 3 hours. If you can’t make it, the spot opens again.',
  going: 'You’re going!', theirs: until => `A hero is on the way. If they can’t make it, the spot opens again at ${until}.`,
  checklist: 'CHECKLIST', kit: 'Warm kit',
  kit1: 'Dry gunny sack or old blanket', kit1b: 'Keep it dry. Wet cloth makes them colder.', kit2: 'Cardboard box', kit2b: 'Blocks the wind. Cut a small door.', kit3: 'Water in a bowl', kit3b: 'Not too cold.', kit4: 'Plain food', kit4b: 'Roti or rice. No chocolate, onion or spicy food.', kit5: 'Keep your distance', kit5b: 'Leave things nearby. Don’t touch or pick them up.',
  done: 'Done: add after-photo', closing: 'Saving the after-photo…', cantGo: 'I can’t go anymore', releasing: 'Opening the spot again…',
  did: 'YOU DID IT.', didSub: n => `${n === 1 ? '1 animal is' : `${n} animals are`} warm tonight. Thank you, hero.`, glow: 'Share the glow-up',
  still: 'Passing by? Are they still here?', stillYes: 'Still here', stillNo: 'Gone', votedYes: 'Thanks! We’ll keep this spot on the map.', votedNo: 'Thanks. If one more person agrees, the spot leaves the map.',
  before: 'BEFORE', after: 'AFTER', slider: 'Drag to compare', missing: 'This spot is no longer on the map.', photoOf: 'Photo of the animals at this spot',
  join: 'Join the warm squad', loginHelp: 'Log in to claim a spot, so two people don’t go to the same animals.', onlyHelping: 'Reporting never needs an account. Only helping does.',
  language: 'Language', alerts: 'Alerts', coldEmail: 'Cold-night email', coldEmailSub: 'At 7 PM if it drops to 6 °C or lower', area: 'My area', areaSub: 'Emails list open spots within 10 km of here.', pickPlace: 'Tap the map, or use your location.', useHere: 'Use my location',
  save: 'Save', saving: 'Saving…', saved: 'Saved.', savedMail: 'Saved. First time? Open the AWS email we sent you and confirm.', logout: 'Log out', myClaims: 'You’re helping at',
  readMe: 'READ ME', safeTitle: 'Safety first', safe1: 'Never touch or pick up an animal you don’t know.', safe2: 'Leave bedding and food a little away, then step back.', safe3: 'Going out late? Take a friend.', safe4: 'Hurt animal? Call a local animal rescue, not just the app.',
}
const hi = {
  brand: 'गरम कोना', brr: 'ठंड है!', tonight: 'आज रात',
  needHelp: n => n === 0 ? 'अभी कोई ठंड में इंतज़ार नहीं कर रहा' : `आज रात ${n} जगह मदद चाहिए`,
  loading: 'जगहें आ रही हैं…', emptyTitle: 'सब शांत है', empty: 'ठंड से काँपता कुत्ता या बिल्ली दिखी? फ़ोटो लें, कोई स्वयंसेवक वहाँ पहुँच सकेगा।', noneHere: 'अभी यहाँ कुछ नहीं है।', noneNear: 'आपके 5 किमी के अंदर कोई जगह नहीं है।',
  map: 'नक्शा', reportTab: 'सूचना', settings: 'सेटिंग', back: 'वापस', nearYou: 'जगहें', you: 'आप',
  all: 'सभी', urgentOnly: 'तुरंत', nearMe: 'मेरे पास',
  how: 'यह कैसे काम करता है', how1: 'जानवर की फ़ोटो लें। खाता बनाने की ज़रूरत नहीं।', how2: 'पास का कोई व्यक्ति “मैं जा रहा/रही हूँ” दबाकर सूखा बिस्तर और खाना लाता है।', how3: 'बाद की फ़ोटो आते ही निशान हरा हो जाता है।',
  URGENT: 'तुरंत मदद', OPEN: 'मदद चाहिए', CLAIMED: 'मदद आ रही है', DONE: 'अब गरम है', STALE: 'देर से नहीं दिखे',
  animals: n => `${n} जानवर`, reports: n => `${n} सूचना`,
  seen: ago => `${ago} देखा गया`, closed: ago => `${ago} मदद मिली`, km: d => d < 1000 ? `${Math.max(10, Math.round(d / 10) * 10)} मी दूर` : `${(d / 1000).toFixed(1)} किमी दूर`,
  left: (h, m) => h ? `${h}घं ${m}मि` : `${m}मि`, leftWord: 'बाकी', compare: 'पहले / बाद में देखें',
  safety: 'अनजान जानवर को न छुएँ, न उठाएँ।',
  report: 'जानवर की सूचना दें', snap: 'फ़ोटो', whereStep: 'जगह', sendStep: 'भेजें',
  takePhoto: 'फ़ोटो लें', retake: 'दोबारा लें', photoHint: 'कुछ कदम दूर रहें और फ़ोटो में लोगों को न लें। जो चेहरे हमें दिखते हैं, उन्हें हम छिपा देते हैं।',
  locating: 'आपकी जगह ढूँढ रहे हैं…', located: 'जगह गलत है? निशान हटाने के लिए नक्शे पर दबाएँ।', noLocation: 'आपकी जगह नहीं मिली। नक्शे पर वहाँ दबाएँ जहाँ जानवर है।',
  note: 'ठीक कहाँ हैं? मदद करने वालों को क्या बताएँ? (ज़रूरी नहीं)', notePh: 'चाय की दुकान के नीचे 3 पिल्ले', young: 'यहाँ पिल्ले या बिल्ली के बच्चे हैं',
  noAccount: 'सूचना देने के लिए खाता नहीं चाहिए।', send: 'मदद बुलाएँ', sending: 'फ़ोटो जाँच रहे हैं…',
  live: 'नक्शे पर है!', thanks: 'आपकी सूचना नक्शे पर है', thanksSub: 'पास के स्वयंसेवक इसे देख सकते हैं। जल्दी मदद के लिए आगे भेजें।', merged: 'इनकी सूचना पहले से है', mergedSub: 'आपकी फ़ोटो उसी जगह जोड़ दी गई। जल्दी मदद के लिए आगे भेजें।',
  found: (n, u) => `AI जाँच: ${n} जानवर मिले।${u ? ' तुरंत मदद चाहिए।' : ''}`, faces: n => `निजता के लिए ${n} चेहरा छिपाया गया।`,
  shareTag: 'आगे भेजें', preview: 'संदेश ऐसा दिखेगा', view: 'यह जगह देखें', share: 'WhatsApp पर भेजें', copy: 'लिंक कॉपी करें', copied: 'कॉपी हो गया!', more: 'दूसरे ऐप', toMap: 'नक्शे पर वापस',
  shareText: (n, note) => `🐾 आज रात ${n} जानवर को गरम कोना चाहिए${note ? `: “${note}”` : ''}। क्या आप सूखी बोरी या खाना ला सकते हैं?`,
  shareDone: () => '🐾 इन जानवरों को आज गरम कोना मिल गया। पहले और बाद की फ़ोटो देखें:',
  spot: 'जगह', directions: 'मैप में खोलें', help: 'मैं जा रहा/रही हूँ!', helping: 'दर्ज हो रहा है…', helpHint: 'आपके पास 3 घंटे होंगे। न जा पाएँ तो जगह फिर खुल जाएगी।',
  going: 'आप जा रहे हैं!', theirs: u => `कोई रास्ते में है। वे न पहुँचे तो जगह ${u} पर फिर खुल जाएगी।`,
  checklist: 'सूची', kit: 'साथ क्या लाएँ',
  kit1: 'सूखी बोरी या पुराना कंबल', kit1b: 'सूखा रखें। गीले कपड़े से ठंड बढ़ती है।', kit2: 'गत्ते का डिब्बा', kit2b: 'हवा रोकता है। छोटा दरवाज़ा काट दें।', kit3: 'कटोरे में पानी', kit3b: 'बहुत ठंडा नहीं।', kit4: 'सादा खाना', kit4b: 'रोटी या चावल। चॉकलेट, प्याज़ या मसालेदार नहीं।', kit5: 'दूरी रखें', kit5b: 'सामान पास में रख दें। जानवरों को न छुएँ, न उठाएँ।',
  done: 'हो गया: बाद की फ़ोटो दें', closing: 'फ़ोटो सहेज रहे हैं…', cantGo: 'मैं अब नहीं जा सकता/सकती', releasing: 'जगह फिर खोल रहे हैं…',
  did: 'कमाल कर दिया!', didSub: n => `आज रात ${n} जानवर गरम हैं। धन्यवाद!`, glow: 'यह बदलाव आगे भेजें',
  still: 'पास से गुज़रे? क्या वे अब भी यहीं हैं?', stillYes: 'यहीं हैं', stillNo: 'चले गए', votedYes: 'धन्यवाद! यह जगह नक्शे पर रहेगी।', votedNo: 'धन्यवाद। एक और व्यक्ति के बताने पर यह जगह हट जाएगी।',
  before: 'पहले', after: 'बाद में', slider: 'तुलना के लिए खिसकाएँ', missing: 'यह जगह अब नक्शे पर नहीं है।', photoOf: 'इस जगह के जानवरों की फ़ोटो',
  join: 'टीम से जुड़ें', loginHelp: 'लॉग इन करें, ताकि दो लोग एक ही जगह न पहुँचें।', onlyHelping: 'सूचना देने के लिए खाता नहीं चाहिए। सिर्फ़ मदद करने के लिए चाहिए।',
  language: 'भाषा', alerts: 'सूचनाएँ', coldEmail: 'ठंडी रात का ईमेल', coldEmailSub: 'शाम 7 बजे, अगर 6 °C या कम हो', area: 'मेरा इलाका', areaSub: 'ईमेल में यहाँ से 10 किमी के अंदर की जगहें होंगी।', pickPlace: 'नक्शे पर दबाएँ या अपनी जगह इस्तेमाल करें।', useHere: 'मेरी जगह इस्तेमाल करें',
  save: 'सहेजें', saving: 'सहेज रहे हैं…', saved: 'सहेज लिया।', savedMail: 'सहेज लिया। पहली बार है? AWS से आया ईमेल खोलकर पुष्टि करें।', logout: 'लॉग आउट', myClaims: 'आप यहाँ मदद कर रहे हैं',
  readMe: 'ज़रूर पढ़ें', safeTitle: 'पहले सुरक्षा', safe1: 'अनजान जानवर को न छुएँ, न उठाएँ।', safe2: 'बिस्तर और खाना थोड़ी दूर रखकर पीछे हट जाएँ।', safe3: 'देर रात जा रहे हैं? किसी दोस्त को साथ लें।', safe4: 'जानवर घायल है? सिर्फ़ ऐप नहीं, पास की पशु बचाव संस्था को फ़ोन करें।',
  errors: {
    "We couldn't see a dog or cat in this photo.": 'इस फ़ोटो में कुत्ता या बिल्ली नहीं दिखी।',
    "We couldn't read this photo. Please take it again.": 'फ़ोटो पढ़ी नहीं जा सकी। दोबारा लें।',
    'The photo did not upload. Please try again.': 'फ़ोटो नहीं पहुँची। दोबारा कोशिश करें।',
    'Someone else is already helping here.': 'यहाँ कोई और पहले से मदद कर रहा है।',
    'Only the volunteer who claimed this spot can close it.': 'यह जगह वही बंद कर सकता है जो यहाँ मदद कर रहा है।',
    'This spot is no longer yours.': 'यह जगह अब आपके नाम नहीं है।',
    'This spot is already closed.': 'यह जगह पहले ही बंद हो चुकी है।',
    'No connection. Check your internet and try again.': 'इंटरनेट नहीं है। जाँचकर दोबारा कोशिश करें।',
    'Something went wrong. Please try again.': 'कुछ गड़बड़ हुई। दोबारा कोशिश करें।',
  },
}
// The login form comes from Amplify, which has no Hindi of its own
export const loginHindi = {
  'Sign In': 'लॉग इन', 'Sign in': 'लॉग इन करें', 'Signing in': 'लॉग इन हो रहा है', 'Create Account': 'नया खाता', 'Creating Account': 'खाता बन रहा है',
  Email: 'ईमेल', 'Enter your Email': 'अपना ईमेल लिखें', Password: 'पासवर्ड', 'Enter your Password': 'अपना पासवर्ड लिखें', 'Confirm Password': 'पासवर्ड दोबारा', 'Please confirm your Password': 'पासवर्ड दोबारा लिखें',
  'Forgot your password?': 'पासवर्ड भूल गए?', 'Reset Password': 'नया पासवर्ड बनाएँ', 'Send code': 'कोड भेजें', 'Back to Sign In': 'लॉग इन पर वापस', 'We Emailed You': 'हमने ईमेल भेजा है',
  'Confirmation Code': 'ईमेल में आया कोड', 'Enter your code': 'कोड लिखें', Confirm: 'पुष्टि करें', Confirming: 'पुष्टि हो रही है', 'Resend Code': 'कोड फिर भेजें', 'New Password': 'नया पासवर्ड', Submit: 'भेजें',
  'Incorrect username or password.': 'ईमेल या पासवर्ड गलत है।', 'Your passwords must match': 'दोनों पासवर्ड एक जैसे होने चाहिए',
  'Your code is on the way. To log in, enter the code we emailed to': 'कोड भेजा गया है। लॉग इन के लिए वह कोड लिखें जो यहाँ भेजा है:', 'It may take a minute to arrive.': 'पहुँचने में एक मिनट लग सकता है।',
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
    return mins > -60 ? f.format(mins, 'minute') : mins > -1440 ? f.format(Math.round(mins / 60), 'hour') : f.format(Math.round(mins / 1440), 'day')
  },
  time: ms => new Intl.DateTimeFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', { hour: 'numeric', minute: '2-digit' }).format(ms),
  timeLeft(ms) { const m = Math.max(0, Math.ceil((ms - Date.now()) / 60e3)); return langs[lang].left(Math.floor(m / 60), m % 60) },
})
export const LangContext = createContext(makeT('en'))
export const useT = () => useContext(LangContext)
