export type IndianLangKey =
  | 'hi'
  | 'kn'
  | 'ta'
  | 'te'
  | 'mr'
  | 'gu'
  | 'bn'
  | 'en';

export type SelectedLanguage = 'auto' | IndianLangKey;
export type VoiceGender = 'female' | 'male';
export type VoiceRate = 1.0 | 1.1 | 1.15;

export interface IndianVoicePreset {
  key: IndianLangKey;
  label: string;
  shortLabel: string;
  femaleVoice: string;
  maleVoice: string;
  scriptPrompt: string;
  testGreeting: string;
}

export const INDIAN_VOICE_PRESETS: Record<IndianLangKey, IndianVoicePreset> = {
  hi: {
    key: 'hi',
    label: 'Hindi / Hinglish',
    shortLabel: 'HI',
    femaleVoice: 'hi-IN-SwaraNeural',
    maleVoice: 'hi-IN-MadhurNeural',
    scriptPrompt: 'Devanagari Hindi (e.g., "रमेश वर्मा के ₹260 लिख दिए।")',
    testGreeting: 'नमस्ते, दुकान तैयार है।',
  },
  kn: {
    key: 'kn',
    label: 'Kannada',
    shortLabel: 'KN',
    femaleVoice: 'kn-IN-SapnaNeural',
    maleVoice: 'kn-IN-GaganNeural',
    scriptPrompt: 'Kannada script ONLY (e.g., "ರಮೇಶ್ ಖಾತೆಗೆ ₹200 ಸೇರಿಸಲಾಗಿದೆ.")',
    testGreeting: 'ನಮಸ್ಕಾರ, ಅಂಗಡಿ ಸಿದ್ಧವಾಗಿದೆ.',
  },
  ta: {
    key: 'ta',
    label: 'Tamil',
    shortLabel: 'TA',
    femaleVoice: 'ta-IN-PallaviNeural',
    maleVoice: 'ta-IN-ValluvarNeural',
    scriptPrompt: 'Tamil script ONLY (e.g., "ரமேஷ் கணக்கில் ₹200 சேர்க்கப்பட்டது.")',
    testGreeting: 'வணக்கம், கடை தயார்.',
  },
  te: {
    key: 'te',
    label: 'Telugu',
    shortLabel: 'TE',
    femaleVoice: 'te-IN-ShrutiNeural',
    maleVoice: 'te-IN-MohanNeural',
    scriptPrompt: 'Telugu script ONLY (e.g., "రమేష్ ఖాతాలో ₹200 చేర్చబడింది.")',
    testGreeting: 'నమస్కారం, దుకాణం సిద్ధం.',
  },
  mr: {
    key: 'mr',
    label: 'Marathi',
    shortLabel: 'MR',
    femaleVoice: 'mr-IN-AarohiNeural',
    maleVoice: 'mr-IN-ManoharNeural',
    scriptPrompt: 'Devanagari Marathi ONLY (e.g., "रमेशच्या खात्यात ₹200 लिहिले.")',
    testGreeting: 'नमस्कार, दुकान तयार आहे.',
  },
  gu: {
    key: 'gu',
    label: 'Gujarati',
    shortLabel: 'GU',
    femaleVoice: 'gu-IN-DhwaniNeural',
    maleVoice: 'gu-IN-NiranjanNeural',
    scriptPrompt: 'Gujarati script ONLY (e.g., "રમેશના ખાતામાં ₹200 લખ્યા.")',
    testGreeting: 'નમસ્તે, દુકાન તૈયાર છે.',
  },
  bn: {
    key: 'bn',
    label: 'Bengali',
    shortLabel: 'BN',
    femaleVoice: 'bn-IN-TanishaaNeural',
    maleVoice: 'bn-IN-BashkarNeural',
    scriptPrompt: 'Bengali script ONLY (e.g., "রমেশের খাতায় ₹200 লেখা হয়েছে.")',
    testGreeting: 'নমস্কার, দোকান প্রস্তুত।',
  },
  en: {
    key: 'en',
    label: 'English (India)',
    shortLabel: 'EN',
    femaleVoice: 'en-IN-NeerjaNeural',
    maleVoice: 'en-IN-PrabhatNeural',
    scriptPrompt: 'concise Indian English ONLY (no Hindi words)',
    testGreeting: 'Namaste, counter is ready.',
  },
};

export function mapDetectedToLangKey(detected?: string): IndianLangKey {
  switch (detected) {
    case 'kannada':
      return 'kn';
    case 'tamil':
      return 'ta';
    case 'marathi':
      return 'mr';
    case 'english':
      return 'en';
    case 'hindi':
    case 'hinglish':
    default:
      return 'hi';
  }
}

export function getNeuralVoiceId(lang: IndianLangKey, gender: VoiceGender): string {
  const preset = INDIAN_VOICE_PRESETS[lang] ?? INDIAN_VOICE_PRESETS.hi;
  return gender === 'male' ? preset.maleVoice : preset.femaleVoice;
}
