import { GoogleAuth } from 'google-auth-library';

export type TranslationProvider = 'gemini' | 'cloud_translate' | 'glossary';

export interface TranslationResult {
  textAr: string;
  provider: TranslationProvider;
}

export interface TranslateOptions {
  /** Optional category hint to refine ambiguous retail terms */
  category?: string;
  /** Optional runtime override for testing */
  projectId?: string;
}

interface GlossaryEntry {
  en: string;
  ar: string;
}

/**
 * Known Anosh storefront brands protected prior to machine translation so
 * regional brand names keep their authentic Bahraini Arabic transliteration.
 */
const BRAND_GLOSSARY: readonly GlossaryEntry[] = [
  { en: 'Anosh Pure', ar: 'أنوش بيور' },
  { en: 'Anosh Alpine', ar: 'أنوش ألبين' },
  { en: 'Anosh Fizz', ar: 'أنوش فِز' },
  { en: 'Anosh Offers', ar: 'عروض أنوش' },
  { en: 'Aqua Clear', ar: 'أكوا كلير' },
  { en: 'Aqua Cool', ar: 'أكوا كول' },
  { en: 'AquaPeak', ar: 'أكوا بيك' },
  { en: 'Aqua Peak', ar: 'أكوا بيك' },
  { en: 'CrystalWell', ar: 'كريستال ويل' },
  { en: 'Crystal Well', ar: 'كريستال ويل' },
  { en: 'Aqua 8', ar: 'أكوا 8' },
  { en: 'Aqua 7', ar: 'أكوا 7' },
  { en: 'Mai Dubai', ar: 'ماي دبي' },
  { en: 'Al Ain', ar: 'العين' },
  { en: 'Masafi', ar: 'مسافي' },
  { en: 'Arwa', ar: 'أروى' },
  { en: 'Areej', ar: 'أريج' },
  { en: 'Furata', ar: 'فراتا' },
  { en: 'RedSpark', ar: 'ريد سبارك' },
  { en: 'BlueWave', ar: 'بلو ويف' },
  { en: 'CrispCo', ar: 'كريسب كو' },
  { en: 'OrangePop', ar: 'أورنج بوب' },
  { en: 'FrostDew', ar: 'فروست ديو' },
  { en: 'SunPress', ar: 'صن برس' },
  { en: 'Anosh', ar: 'أنوش' },
];

/**
 * Multi-word catalog phrases ordered longest-first for deterministic glossary translation.
 */
const PHRASE_GLOSSARY: readonly GlossaryEntry[] = [
  { en: 'Natural Mineral Water', ar: 'مياه معدنية طبيعية' },
  { en: 'Sparkling Mineral Water', ar: 'مياه معدنية فوارة' },
  { en: 'Natural Spring Water', ar: 'مياه ينابيع طبيعية' },
  { en: 'Purified Drinking Water', ar: 'مياه شرب نقية' },
  { en: 'Alkaline Drinking Water', ar: 'مياه شرب قلوية' },
  { en: 'Bottled Drinking Water', ar: 'مياه شرب معبأة' },
  { en: 'Pure Drinking Water', ar: 'مياه شرب نقية' },
  { en: 'Sparkling Water', ar: 'مياه فوارة' },
  { en: 'Still Water', ar: 'مياه طبيعية' },
  { en: 'Mineral Water', ar: 'مياه معدنية' },
  { en: 'Spring Water', ar: 'مياه ينابيع' },
  { en: 'Alkaline Water', ar: 'مياه قلوية' },
  { en: 'Drinking Water', ar: 'مياه شرب' },
  { en: 'Dispenser Jar', ar: 'قارورة مبرد' },
  { en: 'Dispenser Bottle', ar: 'قارورة مبرد' },
  { en: 'Water Cups', ar: 'أكواب مياه' },
  { en: 'Hospitality Cups', ar: 'أكواب ضيافة' },
  { en: 'Event Case', ar: 'كرتون ضيافة للمناسبات' },
  { en: 'Family Pack', ar: 'عبوة عائلية' },
  { en: 'Value Pack', ar: 'باقة التوفير' },
  { en: 'Combo Pack', ar: 'باقة كومبو' },
  { en: 'Zero Sugar', ar: 'خالي من السكر' },
  { en: 'Sugar Free', ar: 'خالي من السكر' },
  { en: 'Diet Cola', ar: 'كولا دايت' },
  { en: 'Classic Cola', ar: 'كولا كلاسيك' },
  { en: 'Orange Juice', ar: 'عصير برتقال' },
  { en: 'Mango Nectar', ar: 'نكتار مانجو' },
  { en: 'Apple Juice', ar: 'عصير تفاح' },
  { en: 'Pomegranate Juice', ar: 'عصير رمان' },
  { en: 'Mixed Berry', ar: 'توت مشكل' },
  { en: 'Citrus Spark', ar: 'حمضيات فوارة' },
  { en: 'Lemon Mint', ar: 'ليمون ونعناع' },
  { en: 'Tonic Water', ar: 'مياه تونيك' },
  { en: 'Soda Water', ar: 'مياه صودا' },
  { en: 'Facial Tissue', ar: 'مناديل وجه' },
  { en: 'Facial Tissues', ar: 'مناديل وجه' },
  { en: 'Kitchen Roll', ar: 'رول مطبخ' },
  { en: 'Kitchen Rolls', ar: 'رولات مطبخ' },
  { en: 'Paper Towel', ar: 'مناديل مطبخ' },
  { en: 'Chocolate Cake', ar: 'كيك شوكولاتة' },
  { en: 'Butter Croissant', ar: 'كرواسان بالزبدة' },
  { en: 'Cakes & Bakes', ar: 'كيك ومخبوزات' },
  { en: 'Soft Drinks', ar: 'مشروبات غازية' },
];

const WORD_GLOSSARY: Record<string, string> = {
  water: 'مياه',
  pure: 'نقية',
  spring: 'ينابيع',
  mineral: 'معدنية',
  alkaline: 'قلوية',
  sparkling: 'فوارة',
  still: 'طبيعية',
  drinking: 'شرب',
  fresh: 'طازج',
  cold: 'بارد',
  chilled: 'مبرد',
  natural: 'طبيعي',
  classic: 'كلاسيك',
  zero: 'زيرو',
  diet: 'دايت',
  sugar: 'سكر',
  free: 'خالي من',
  cola: 'كولا',
  lemon: 'ليمون',
  lime: 'لايم',
  citrus: 'حمضيات',
  orange: 'برتقال',
  mango: 'مانجو',
  berry: 'توت',
  strawberry: 'فراولة',
  apple: 'تفاح',
  pineapple: 'أناناس',
  peach: 'خوخ',
  pomegranate: 'رمان',
  mint: 'نعناع',
  ginger: 'زنجبيل',
  tonic: 'تونيك',
  soda: 'صودا',
  juice: 'عصير',
  nectar: 'نكتار',
  cake: 'كيك',
  cakes: 'كيك',
  croissant: 'كرواسان',
  muffin: 'مافن',
  cookie: 'كوكيز',
  cookies: 'كوكيز',
  biscuit: 'بسكويت',
  biscuits: 'بسكويت',
  pastry: 'معجنات',
  bakery: 'مخبوزات',
  chocolate: 'شوكولاتة',
  vanilla: 'فانيليا',
  butter: 'زبدة',
  honey: 'عسل',
  tissue: 'مناديل',
  tissues: 'مناديل',
  facial: 'وجه',
  kitchen: 'مطبخ',
  roll: 'رول',
  rolls: 'رولات',
  pack: 'عبوة',
  carton: 'كرتون',
  case: 'كرتون',
  box: 'صندوق',
  bundle: 'باقة',
  combo: 'كومبو',
  offer: 'عرض',
  deal: 'عرض',
  bottle: 'عبوة',
  bottles: 'عبوات',
  can: 'علبة',
  cans: 'علب',
  cup: 'كوب',
  cups: 'أكواب',
  jar: 'قارورة',
  dispenser: 'مبرد',
  gallon: 'جالون',
  gallons: 'جالون',
  handle: 'بمقبض',
  family: 'عائلية',
  mini: 'صغيرة',
  large: 'كبيرة',
  small: 'صغيرة',
  medium: 'متوسطة',
  plus: 'بلس',
  extra: 'إكسترا',
  special: 'خاص',
};

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;
const LATIN_CHAR_REGEX = /[A-Za-z]/;

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeArabicUnits(text: string): string {
  return text
    .replace(/(\d+(?:\.\d+)?)\s*(?:litres?|liters?|l)\b/gi, '$1 لتر')
    .replace(/(\d+(?:\.\d+)?)\s*ml\b/gi, '$1 مل')
    .replace(/(\d+(?:\.\d+)?)\s*gal(?:lons?)?\b/gi, '$1 جالون')
    .replace(/\bpack of\s+(\d+)\b/gi, 'عبوة $1 حبة')
    .replace(/\b(\d+)\s*packs?\b/gi, '$1 عبوة')
    .replace(/\b(\d+)\s*bottles?\b/gi, '$1 عبوة')
    .replace(/\b(\d+)\s*cans?\b/gi, '$1 علبة')
    .replace(/\b(\d+)\s*cups?\b/gi, '$1 كوب');
}

function indexToAlphaToken(idx: number): string {
  let n = idx;
  let suffix = '';
  do {
    suffix = String.fromCharCode(65 + (n % 26)) + suffix;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return `ZXQBRAND${suffix}X`;
}

/**
 * Replaces recognized store brand names with pure alphabetic sentinel tokens
 * before calling an external translator so numerals are never altered.
 */
function protectBrandTokens(input: string): {
  tokenized: string;
  restore: (translated: string) => string;
} {
  let tokenized = input;
  const tokens: Array<{ marker: string; ar: string }> = [];

  BRAND_GLOSSARY.forEach((entry) => {
    const pattern = new RegExp(`\\b${escapeRegex(entry.en)}\\b`, 'gi');
    if (pattern.test(tokenized)) {
      const marker = indexToAlphaToken(tokens.length);
      tokenized = tokenized.replace(pattern, marker);
      tokens.push({ marker, ar: entry.ar });
    }
  });

  const restore = (translated: string): string => {
    let out = translated;
    tokens.forEach(({ marker, ar }) => {
      out = out.replace(new RegExp(escapeRegex(marker), 'gi'), ar);
    });
    return out.replace(/\s{2,}/g, ' ').trim();
  };

  return { tokenized, restore };
}

/**
 * Deterministic retail & hydration glossary translator used as an offline/fallback
 * engine whenever Cloud Translation / Gemini credentials are unavailable.
 */
export function translateWithGlossary(input: string): string {
  let working = input.trim();
  if (!working) return '';

  const { tokenized, restore } = protectBrandTokens(working);
  working = normalizeArabicUnits(tokenized);

  for (const phrase of PHRASE_GLOSSARY) {
    const regex = new RegExp(`\\b${escapeRegex(phrase.en)}\\b`, 'gi');
    working = working.replace(regex, phrase.ar);
  }

  working = working.replace(/\b[A-Za-z]+\b/g, (word) => {
    if (/^ZXQBRAND[A-Z]+X$/i.test(word)) return word;
    const mapped = WORD_GLOSSARY[word.toLowerCase()];
    return mapped ?? word;
  });

  return restore(working)
    .replace(/\s+([،.!؟)])/g, '$1')
    .replace(/\(\s+/g, '(')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

const cloudTranslateAuth = new GoogleAuth({
  scopes: ['https://www.googleapis.com/auth/cloud-translation'],
});

async function translateViaCloudTranslate(
  text: string,
  projectId: string,
): Promise<string | null> {
  const apiKey = (process.env.GOOGLE_TRANSLATE_API_KEY || '').trim();

  const endpoint = apiKey
    ? `https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`
    : 'https://translation.googleapis.com/language/translate/v2';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (!apiKey) {
    try {
      const accessToken = await cloudTranslateAuth.getAccessToken();
      if (!accessToken) return null;
      headers.Authorization = `Bearer ${accessToken}`;
      if (projectId) {
        headers['x-goog-user-project'] = projectId;
      }
    } catch {
      return null;
    }
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      q: text,
      source: 'en',
      target: 'ar',
      format: 'text',
    }),
  });

  if (!res.ok) {
    return null;
  }

  const json = (await res.json()) as {
    data?: { translations?: Array<{ translatedText?: string }> };
  };
  const translated = json.data?.translations?.[0]?.translatedText;
  if (!translated || !translated.trim()) return null;
  return decodeHtmlEntities(translated.trim());
}

async function translateViaGemini(
  text: string,
  category?: string,
): Promise<string | null> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const model = (process.env.GEMINI_TRANSLATE_MODEL || 'gemini-2.5-flash').trim();
  const prompt = [
    'Translate the following Bahrain grocery/beverage product name from English into natural, concise Gulf/Modern Standard Arabic suitable for an e-commerce storefront.',
    category ? `Product category: ${category}.` : '',
    'Preserve any uppercase ZXQBRAND...X placeholder tokens verbatim without modifying them.',
    'Convert units naturally (e.g. ml -> مل, L -> لتر). Return ONLY the translated Arabic product title without quotes or extra commentary.',
    `Product name: ${text}`,
  ]
    .filter(Boolean)
    .join('\n');

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 120,
        },
      }),
    },
  );

  if (!res.ok) return null;
  const json = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const rawOut = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawOut || !rawOut.trim()) return null;
  return rawOut.replace(/^["'«»\s]+|["'«»\s]+$/g, '').trim();
}

/**
 * Translates an English Anosh catalog title into natural Arabic using:
 * 1) Protected brand tokens,
 * 2) Gemini API (when `GEMINI_API_KEY` is configured),
 * 3) Official Google Cloud Translation v2 (`GOOGLE_TRANSLATE_API_KEY` or GCP ADC),
 * 4) Deterministic Anosh retail/hydration glossary fallback.
 */
export async function translateEnglishToArabic(
  rawText: string,
  options: TranslateOptions = {},
): Promise<TranslationResult> {
  const clean = String(rawText ?? '').trim();
  if (!clean) {
    return { textAr: '', provider: 'glossary' };
  }

  // Already Arabic with no Latin script left to translate
  if (ARABIC_CHAR_REGEX.test(clean) && !LATIN_CHAR_REGEX.test(clean)) {
    return { textAr: clean, provider: 'glossary' };
  }

  const { tokenized, restore } = protectBrandTokens(clean);
  const projectId =
    options.projectId ||
    process.env.GCLOUD_PROJECT ||
    process.env.GOOGLE_CLOUD_PROJECT ||
    'anosh-trading-bh';

  try {
    const geminiText = await translateViaGemini(tokenized, options.category);
    if (geminiText) {
      return {
        textAr: normalizeArabicUnits(restore(geminiText)),
        provider: 'gemini',
      };
    }
  } catch (err) {
    console.warn('Gemini translation fallback triggered:', err);
  }

  try {
    const cloudText = await translateViaCloudTranslate(tokenized, projectId);
    if (cloudText) {
      return {
        textAr: normalizeArabicUnits(restore(cloudText)),
        provider: 'cloud_translate',
      };
    }
  } catch (err) {
    console.warn('Cloud Translation fallback triggered:', err);
  }

  return {
    textAr: translateWithGlossary(clean),
    provider: 'glossary',
  };
}
