const assert = require('node:assert/strict');
const test = require('node:test');

const {
  translateEnglishToArabic,
  translateWithGlossary,
} = require('../lib/translation.js');
const { formatOrderAddressLines } = require('../lib/orderEmail.js');

test('translateWithGlossary converts Anosh brands, retail phrases, and units', () => {
  assert.equal(translateWithGlossary('   '), '');
  assert.equal(
    translateWithGlossary('Anosh Pure 20L Dispenser Jar'),
    'أنوش بيور 20 لتر قارورة مبرد',
  );
  assert.equal(
    translateWithGlossary('Aqua Cool 330ml Case (24 Bottles)'),
    'أكوا كول 330 مل كرتون (24 عبوة)',
  );
  assert.equal(
    translateWithGlossary('Mai Dubai Sparkling Water 500ml'),
    'ماي دبي مياه فوارة 500 مل',
  );
  assert.equal(
    translateWithGlossary('Anosh Fizz Zero Sugar Orange Juice'),
    'أنوش فِز خالي من السكر عصير برتقال',
  );
});

test('translateEnglishToArabic preserves existing Arabic input without external API calls', async () => {
  const res = await translateEnglishToArabic('مياه أنوش النقية');
  assert.equal(res.textAr, 'مياه أنوش النقية');
  assert.equal(res.provider, 'glossary');
});

test('translateEnglishToArabic restores alphabetic brand tokens with Cloud Translation API and falls back cleanly on 403', async () => {
  const prevFetch = global.fetch;
  const prevGoogleKey = process.env.GOOGLE_TRANSLATE_API_KEY;
  const prevGeminiKey = process.env.GEMINI_API_KEY;

  try {
    delete process.env.GEMINI_API_KEY;
    process.env.GOOGLE_TRANSLATE_API_KEY = 'test-key';

    let seenQuery = '';
    global.fetch = async (url, init) => {
      const body = JSON.parse(String(init.body));
      seenQuery = body.q;
      return {
        ok: true,
        json: async () => ({
          data: {
            translations: [
              { translatedText: 'ZXQBRANDAX مياه شرب معبأة 500ml' },
            ],
          },
        }),
      };
    };

    const cloudRes = await translateEnglishToArabic(
      'Aqua Cool Bottled Drinking Water 500ml',
    );
    assert.ok(seenQuery.includes('ZXQBRANDAX'));
    assert.equal(cloudRes.provider, 'cloud_translate');
    assert.equal(cloudRes.textAr, 'أكوا كول مياه شرب معبأة 500 مل');

    // Simulate disabled Cloud Translation API (403) -> fallback to glossary cleanly
    global.fetch = async () => ({
      ok: false,
      status: 403,
      json: async () => ({ error: { message: 'SERVICE_DISABLED' } }),
    });

    const fallbackRes = await translateEnglishToArabic(
      'Anosh Pure 5L Sparkling Water',
    );
    assert.equal(fallbackRes.provider, 'glossary');
    assert.equal(fallbackRes.textAr, 'أنوش بيور 5 لتر مياه فوارة');
  } finally {
    global.fetch = prevFetch;
    if (prevGoogleKey === undefined) delete process.env.GOOGLE_TRANSLATE_API_KEY;
    else process.env.GOOGLE_TRANSLATE_API_KEY = prevGoogleKey;
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
  }
});

test('translateEnglishToArabic supports Gemini API when GEMINI_API_KEY is configured', async () => {
  const prevFetch = global.fetch;
  const prevGeminiKey = process.env.GEMINI_API_KEY;

  try {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    global.fetch = async () => ({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: '"ZXQBRANDAX مشروب عصير مانجو 250ml"' }],
            },
          },
        ],
      }),
    });

    const res = await translateEnglishToArabic(
      'SunPress Mango Juice 250ml',
      { category: 'juices' },
    );
    assert.equal(res.provider, 'gemini');
    assert.equal(res.textAr, 'صن برس مشروب عصير مانجو 250 مل');
  } finally {
    global.fetch = prevFetch;
    if (prevGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevGeminiKey;
  }
});

test('formatOrderAddressLines builds 5-line Bahrain format without postal code', () => {
  assert.deepEqual(
    formatOrderAddressLines({
      flatNo: '4',
      houseBuilding: '1311',
      roadStreet: '533',
      area: 'East Riffa',
      country: 'Kingdom of Bahrain',
    }),
    [
      'Flat no: 4',
      'House / Building: 1311',
      'Road / Street: 533',
      'East Riffa',
      'Kingdom of Bahrain',
    ],
  );
  assert.deepEqual(
    formatOrderAddressLines({
      houseBuilding: 'Villa 8',
      roadStreet: 'Road 1409',
      area: 'Saar',
    }),
    ['Villa 8', 'Road 1409', 'Saar', 'Kingdom of Bahrain'],
  );
});
