const { i18n, resolveLanguage, displayValue } = require('./i18n-harness');
const en = i18n.getResourceBundle('en', 'translation');
const tl = i18n.getResourceBundle('tl', 'translation');
const translate = i18n.getFixedT('tl');

test('dictionaries have identical keys and interpolation parameters', () => {
  const params = text => (text.match(/{{\w+}}/g) || []).sort();
  expect(Object.keys(tl)).toEqual(Object.keys(en));
  for (const group of Object.keys(en)) {
    expect(Object.keys(tl[group])).toEqual(Object.keys(en[group]));
    for (const [key, text] of Object.entries(en[group])) {
      expect(tl[group][key].trim()).not.toBe('');
      expect(params(tl[group][key])).toEqual(params(text));
    }
  }
});

test('language is scoped to the active session and falls back to English', () => {
  expect(resolveLanguage(true, 'tl', 'en')).toBe('tl');
  expect(resolveLanguage(true, undefined, 'tl')).toBe('en');
  expect(resolveLanguage(true, 'unknown', 'tl')).toBe('en');
  expect(resolveLanguage(false, 'tl', 'en')).toBe('en');
  expect(resolveLanguage(false, undefined, 'tl')).toBe('tl');
  expect(i18n.t('common.save', { lng: 'fr' })).toBe('Save');
  expect(translate('dashboard.greeting', { name: 'Ana & Jo' })).toBe('Kumusta, Ana & Jo!');
  expect(i18n.t('common.duration', { count: 1 })).toBe('1 day');
  expect(i18n.t('common.duration', { count: 2 })).toBe('2 days');
  expect(translate('common.duration', { count: 0 })).toBe('0 araw');
  expect(displayValue('Last 7 days', translate)).toBe('Huling 7 araw');
  expect(displayValue('Unexpected error 42', translate)).toBe('Unexpected error 42');
});
