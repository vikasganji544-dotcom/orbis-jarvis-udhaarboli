import type { IndianLangKey } from '../services/indianVoices';

export interface ReplyDictionary {
  creditLogged: (name: string, amount: number) => string;
  paymentLogged: (name: string, amount: number) => string;
  undoDone: (name: string, amount: number) => string;
  nothingToUndo: () => string;
  disambiguate: (firstWord: string, opt1: string, opt2: string) => string;
  customerNotFound: () => string;
  missingAmount: (name: string) => string;
  outlierConfirm: (amount: number) => string;
  cancelled: () => string;
  overdueCount: (count: number) => string;
  balanceQuery: (name: string, amount: number) => string;
  reminderReady: (name: string) => string;
  dailySummary: (udhaar: number, jama: number) => string;
  didntCatch: () => string;
  unknownCommand: () => string;
}

const REPLIES: Record<IndianLangKey, ReplyDictionary> = {
  en: {
    creditLogged: (n, a) => `Added ₹${a} credit for ${n}.`,
    paymentLogged: (n, a) => `Recorded ₹${a} payment from ${n}.`,
    undoDone: (n, a) => `Removed ${n}'s ₹${a} entry.`,
    nothingToUndo: () => 'No entry to undo.',
    disambiguate: (w, o1, o2) => `Which ${w} — ${o1} or ${o2}?`,
    customerNotFound: () => 'Customer not found. Please say the full name.',
    missingAmount: (n) => `How much for ${n}?`,
    outlierConfirm: (a) => `Confirm large entry of ₹${a}?`,
    cancelled: () => 'Entry cancelled.',
    overdueCount: (c) => `${c} customers have pending balances.`,
    balanceQuery: (n, a) => `${n} owes ₹${a}.`,
    reminderReady: (n) => `WhatsApp reminder ready for ${n}.`,
    dailySummary: (u, j) => `Today: ₹${u} credit and ₹${j} received.`,
    didntCatch: () => "Didn't catch that — tap and speak.",
    unknownCommand: () => 'Could not understand. Please repeat.',
  },
  hi: {
    creditLogged: (n, a) => `${n} के ₹${a} उधार लिख दिए।`,
    paymentLogged: (n, a) => `${n} के ₹${a} जमा कर दिए।`,
    undoDone: (n, a) => `${n} की ₹${a} एंट्री हटा दी।`,
    nothingToUndo: () => 'हटाने के लिए कोई एंट्री नहीं है।',
    disambiguate: (w, o1, o2) => `कौनसे ${w} — ${o1} जी या ${o2} जी?`,
    customerNotFound: () => 'ग्राहक नहीं मिला, पूरा नाम बोलें।',
    missingAmount: (n) => `${n} के लिए कितना अमाउंट लिखना है?`,
    outlierConfirm: (a) => `क्या आप ₹${a} कन्फर्म करना चाहते हैं?`,
    cancelled: () => 'एंट्री रद्द कर दी गई।',
    overdueCount: (c) => `${c} ग्राहकों का पैसा बाकी है।`,
    balanceQuery: (n, a) => `${n} का ₹${a} बाकी है।`,
    reminderReady: (n) => `${n} का व्हाट्सएप रिमाइंडर तैयार है।`,
    dailySummary: (u, j) => `आज उधार ₹${u} और जमा ₹${j} है।`,
    didntCatch: () => 'आवाज़ नहीं आई, दोबारा बोलें।',
    unknownCommand: () => 'समझ नहीं आया, कृपया दोबारा बोलें।',
  },
  kn: {
    creditLogged: (n, a) => `${n} ಖಾತೆಗೆ ₹${a} ಉದ್ರಿ ಸೇರಿಸಲಾಗಿದೆ.`,
    paymentLogged: (n, a) => `${n} ಅವರಿಂದ ₹${a} ಜಮಾ ಆಗಿದೆ.`,
    undoDone: (n, a) => `${n} ಅವರ ₹${a} ನಮೂದು ತೆಗೆಯಲಾಗಿದೆ.`,
    nothingToUndo: () => 'ತೆಗೆಯಲು ಯಾವುದೇ ನಮೂದು ಇಲ್ಲ.',
    disambiguate: (w, o1, o2) => `ಯಾವ ${w} — ${o1} ಅಥವಾ ${o2}?`,
    customerNotFound: () => 'ಗ್ರಾಹಕರು ಸಿಗಲಿಲ್ಲ, ಪೂರ್ಣ ಹೆಸರು ಹೇಳಿ.',
    missingAmount: (n) => `${n} ಅವರಿಗೆ ಎಷ್ಟು ಮೊತ್ತ ಬರೆಯಬೇಕು?`,
    outlierConfirm: (a) => `₹${a} ದೊಡ್ಡ ಮೊತ್ತವನ್ನು ಖಚಿತಪಡಿಸುವಿರಾ?`,
    cancelled: () => 'ನಮೂದು ರದ್ದುಗೊಳಿಸಲಾಗಿದೆ.',
    overdueCount: (c) => `${c} ಗ್ರಾಹಕರ ಬಾಕಿ ಇದೆ.`,
    balanceQuery: (n, a) => `${n} ಅವರ ₹${a} ಬಾಕಿ ಇದೆ.`,
    reminderReady: (n) => `${n} ಅವರಿಗೆ ವಾಟ್ಸಾಪ್ ಲಿಂಕ್ ಸಿದ್ಧವಾಗಿದೆ.`,
    dailySummary: (u, j) => `ಇಂದು ಉದ್ರಿ ₹${u} ಮತ್ತು ಜಮಾ ₹${j}.`,
    didntCatch: () => 'ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಿಸಲಿಲ್ಲ, ಮತ್ತೆ ಮಾತನಾಡಿ.',
    unknownCommand: () => 'ಅರ್ಥವಾಗಲಿಲ್ಲ, ದಯವಿಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
  },
  ta: {
    creditLogged: (n, a) => `${n} கணக்கில் ₹${a} கடன் சேர்க்கப்பட்டது.`,
    paymentLogged: (n, a) => `${n} ₹${a} செலுத்தினார்.`,
    undoDone: (n, a) => `${n} இன் ₹${a} பதிவு நீக்கப்பட்டது.`,
    nothingToUndo: () => 'நீக்க பதிவுகள் இல்லை.',
    disambiguate: (w, o1, o2) => `எந்த ${w} — ${o1} அல்லது ${o2}?`,
    customerNotFound: () => 'வாடிக்கையாளர் இல்லை, முழுப் பெயர் சொல்லுங்கள்.',
    missingAmount: (n) => `${n} க்கு எவ்வளவு தொகை?`,
    outlierConfirm: (a) => `₹${a} பதிவை உறுதிப்படுத்தவா?`,
    cancelled: () => 'பதிவு ரத்து செய்யப்பட்டது.',
    overdueCount: (c) => `${c} வாடிக்கையாளர்கள் பாக்கி உள்ளது.`,
    balanceQuery: (n, a) => `${n} ₹${a} பாக்கி உள்ளது.`,
    reminderReady: (n) => `${n} க்கு வாட்ஸ்அப் நினைவூட்டல் தயார்.`,
    dailySummary: (u, j) => `இன்று கடன் ₹${u}, வரவு ₹${j}.`,
    didntCatch: () => 'கேட்கவில்லை, மீண்டும் பேசுங்கள்.',
    unknownCommand: () => 'புரியவில்லை, மீண்டும் சொல்லுங்கள்.',
  },
  te: {
    creditLogged: (n, a) => `${n} ఖాతాలో ₹${a} బాకీ రాశాము.`,
    paymentLogged: (n, a) => `${n} నుండి ₹${a} జమ అయింది.`,
    undoDone: (n, a) => `${n} ₹${a} ఎంట్రీ తొలగించాము.`,
    nothingToUndo: () => 'తొలగించడానికి ఎంట్రీ లేదు.',
    disambiguate: (w, o1, o2) => `ఏ ${w} — ${o1} లేక ${o2}?`,
    customerNotFound: () => 'కస్టమర్ దొరకలేదు, పూర్తి పేరు చెప్పండి.',
    missingAmount: (n) => `${n} కోసం ఎంత మొత్తం రాయాలి?`,
    outlierConfirm: (a) => `₹${a} మొత్తాన్ని నిర్ధారించాలా?`,
    cancelled: () => 'ఎంట్రీ రద్దు చేయబడింది.',
    overdueCount: (c) => `${c} మంది కస్టమర్ల బాకీ ఉంది.`,
    balanceQuery: (n, a) => `${n} ₹${a} బాకీ ఉంది.`,
    reminderReady: (n) => `${n} వాట్సాప్ రిమైండర్ సిద్ధం.`,
    dailySummary: (u, j) => `ఈరోజు బాకీ ₹${u}, జమ ₹${j}.`,
    didntCatch: () => 'వినపడలేదు, మళ్ళీ మాట్లాడండి.',
    unknownCommand: () => 'అర్థం కాలేదు, దయచేసి మళ్ళీ చెప్పండి.',
  },
  mr: {
    creditLogged: (n, a) => `${n} यांच्या खात्यात ₹${a} उधार लिहिले.`,
    paymentLogged: (n, a) => `${n} यांचे ₹${a} जमा केले.`,
    undoDone: (n, a) => `${n} यांची ₹${a} नोंद काढली.`,
    nothingToUndo: () => 'काढण्यासाठी कोणतीही नोंद नाही.',
    disambiguate: (w, o1, o2) => `कोणते ${w} — ${o1} की ${o2}?`,
    customerNotFound: () => 'ग्राहक सापडला नाही, पूर्ण नाव सांगा.',
    missingAmount: (n) => `${n} साठी किती रक्कम लिहायची?`,
    outlierConfirm: (a) => `₹${a} रक्कम निश्चित करायची का?`,
    cancelled: () => 'नोंद रद्द केली.',
    overdueCount: (c) => `${c} ग्राहकांची बाकी आहे.`,
    balanceQuery: (n, a) => `${n} यांचे ₹${a} बाकी आहेत.`,
    reminderReady: (n) => `${n} साठी व्हॉट्सॲप मेसेज तयार आहे.`,
    dailySummary: (u, j) => `आज उधार ₹${u} आणि जमा ₹${j}.`,
    didntCatch: () => 'आवाज आला नाही, पुन्हा बोला.',
    unknownCommand: () => 'समजले नाही, कृपया पुन्हा सांगा.',
  },
  gu: {
    creditLogged: (n, a) => `${n} ના ખાતામાં ₹${a} ઉધાર લખ્યા.`,
    paymentLogged: (n, a) => `${n} ના ₹${a} જમા કર્યા.`,
    undoDone: (n, a) => `${n} ની ₹${a} એન્ટ્રી કાઢી નાખી.`,
    nothingToUndo: () => 'કાઢવા માટે કોઈ એન્ટ્રી નથી.',
    disambiguate: (w, o1, o2) => `કયા ${w} — ${o1} કે ${o2}?`,
    customerNotFound: () => 'ગ્રાહક મળ્યો નથી, પૂરું નામ બોલો.',
    missingAmount: (n) => `${n} માટે કેટલી રકમ લખવી?`,
    outlierConfirm: (a) => `₹${a} ની રકમ કન્ફર્મ કરવી છે?`,
    cancelled: () => 'એન્ટ્રી રદ કરી.',
    overdueCount: (c) => `${c} ગ્રાહકોના પૈસા બાકી છે.`,
    balanceQuery: (n, a) => `${n} ના ₹${a} બાકી છે.`,
    reminderReady: (n) => `${n} માટે વોટ્સએપ રિમાઇન્ડર તૈયાર છે.`,
    dailySummary: (u, j) => `આજનું ઉધાર ₹${u} અને જમા ₹${j}.`,
    didntCatch: () => 'અવાજ સંભળાયો નહીં, ફરી બોલો.',
    unknownCommand: () => 'સમજાયું નહીં, કૃપા કરીને ફરી બોલો.',
  },
  bn: {
    creditLogged: (n, a) => `${n}-এর খাতায় ₹${a} বাকি লেখা হয়েছে।`,
    paymentLogged: (n, a) => `${n}-এর ₹${a} জমা হয়েছে।`,
    undoDone: (n, a) => `${n}-এর ₹${a} এন্ট্রি মুছে ফেলা হয়েছে।`,
    nothingToUndo: () => 'মোছার মতো কোনো এন্ট্রি নেই।',
    disambiguate: (w, o1, o2) => `কোন ${w} — ${o1} না ${o2}?`,
    customerNotFound: () => 'গ্রাহক পাওয়া যায়নি, পুরো নাম বলুন।',
    missingAmount: (n) => `${n}-এর জন্য কত টাকা লিখতে হবে?`,
    outlierConfirm: (a) => `₹${a} নিশ্চিত করবেন?`,
    cancelled: () => 'এন্ট্রি বাতিল করা হয়েছে।',
    overdueCount: (c) => `${c} জন গ্রাহকের টাকা বাকি আছে।`,
    balanceQuery: (n, a) => `${n}-এর ₹${a} বাকি আছে।`,
    reminderReady: (n) => `${n}-এর হোয়াটসঅ্যাপ রিমাইন্ডার তৈরি।`,
    dailySummary: (u, j) => `আজ বাকি ₹${u} এবং জমা ₹${j}।`,
    didntCatch: () => 'শোনা যায়নি, আবার বলুন।',
    unknownCommand: () => 'বুঝতে পারিনি, দয়া করে আবার বলুন।',
  },
};

export function getReplies(lang: IndianLangKey): ReplyDictionary {
  return REPLIES[lang] ?? REPLIES.hi;
}
