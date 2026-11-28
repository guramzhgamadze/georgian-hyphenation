/**
 * Georgian Hyphenation - JavaScript test suite
 * Covers both builds: index.js (ESM) and index.cjs (CommonJS)
 * Run: node test_javascript.js
 */

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import GeorgianHyphenatorESM from './src/javascript/index.js';

const require = createRequire(import.meta.url);
const GeorgianHyphenatorCJS = require('./src/javascript/index.cjs');

let passed = 0;

function test(name, fn) {
  fn();
  passed++;
  console.log(`  ok - ${name}`);
}

console.log('ESM build:');

test('ESM: basic hyphenation', () => {
  const h = new GeorgianHyphenatorESM('-');
  assert.equal(h.hyphenate('საქართველო'), 'სა-ქარ-თვე-ლო');
});

test('ESM: compound word keeps its hyphen, no adjacent break', () => {
  const h = new GeorgianHyphenatorESM('-');
  assert.equal(h.hyphenate('მაგ-რამ'), 'მაგ-რამ');
});

{
  const h = new GeorgianHyphenatorESM('-');
  await h.loadDefaultLibrary();
  assert.ok(h.getDictionarySize() > 0,
    `dictionary should load, got ${h.getDictionarySize()} words`);
  passed++;
  console.log('  ok - ESM: dictionary actually loaded ' +
    `(${h.getDictionarySize()} words)`);

  test('ESM: dictionary entry wins over algorithm', () => {
    assert.equal(h.hyphenate('კომპიუტერი'), 'კომ-პიუ-ტე-რი');
  });

  test('ESM: punctuation preserved around dictionary hit', () => {
    assert.equal(h.hyphenate('კომპიუტერი,'), 'კომ-პიუ-ტე-რი,');
    assert.equal(h.hyphenate('(კომპიუტერი)'), '(კომ-პიუ-ტე-რი)');
  });

  test('ESM: hyphenateText round-trips with unhyphenate (soft hyphen)', () => {
    // Only the default soft-hyphen char round-trips: unhyphenate()
    // deliberately preserves '-' to protect compound words
    const soft = new GeorgianHyphenatorESM();
    const text = 'საქართველო არის ლამაზი ქვეყანა';
    assert.equal(soft.unhyphenate(soft.hyphenateText(text)), text);
  });
}

test('ESM: hyphenateHTML keeps $-sequences in skipped tags intact', () => {
  const h = new GeorgianHyphenatorESM('-');
  const html = '<p>ქართული ტექსტი</p><code>const s = "$& $\' $`";</code>';
  const out = h.hyphenateHTML(html);
  assert.ok(out.includes('<code>const s = "$& $\' $`";</code>'),
    `skipped content must be untouched, got: ${out}`);
});

test('ESM: custom hyphen char with regex special meaning', () => {
  const h = new GeorgianHyphenatorESM('*');
  const word = h.hyphenate('საქართველო');
  assert.equal(word, 'სა*ქარ*თვე*ლო');
  assert.equal(h.unhyphenate(word), 'საქართველო');
});

console.log('Syllable rules:');

/** Each word as both builds hyphenate it, with '-' as the hyphen */
function expectWords(name, cases) {
  test(name, () => {
    for (const Build of [GeorgianHyphenatorESM, GeorgianHyphenatorCJS]) {
      const h = new Build('-');
      for (const [word, expected] of cases) assert.equal(h.hyphenate(word), expected, word);
    }
  });
}

expectWords('Old Georgian letters belong to the word; ჱ and ჳ are vowels', [
  ['ისრაჱლისა', 'ის-რა-ჱ-ლი-სა'],
]);

expectWords('the w Old Georgian writes as უ keeps with its vowel', [
  ['ჩუენთა', 'ჩუენ-თა'],
  ['ქუეყანასა', 'ქუე-ყა-ნა-სა'],
  ['თაყუანის', 'თა-ყუა-ნის'],
]);

expectWords('a harmonic cluster is one sound and never parts', [
  ['მაცხოვარი', 'მა-ცხო-ვა-რი'],
  ['სიტყვები', 'სი-ტყვე-ბი'],
  ['სიტყუაჲ', 'სი-ტყუაჲ'],
  ['ცეცხლისა', 'ცე-ცხლი-სა'],
  ['ოთხშაბათი', 'ოთხ-შა-ბა-თი'],
  ['საზღაურისა', 'სა-ზღა-უ-რი-სა'],
]);

expectWords('a pair no Georgian word opens with does not open a syllable', [
  ['მაცხოვარმა', 'მა-ცხო-ვარ-მა'],
  ['ჯვარმა', 'ჯვარ-მა'],
]);

expectWords('after a verbal prefix the consonants open the next syllable', [
  ['შეყროლდეს', 'შე-ყროლ-დეს'],
  ['დაბნელებული', 'და-ბნე-ლე-ბუ-ლი'],
  ['გადმოხედა', 'გად-მო-ხე-და'],
  ['გამორჩეული', 'გა-მო-რჩე-უ-ლი'],
  ['დარჩება', 'და-რჩე-ბა'],
]);

expectWords('a prefix ending in a consonant, and the pronoun შენ, are not taken for one', [
  ['განსაცდელთა', 'გან-საც-დელ-თა'],
  ['წარმართნი', 'წარ-მარ-თნი'],
  ['გარდაიცვალა', 'გარ-და-ი-ცვა-ლა'],
  ['შემდეგ', 'შემ-დეგ'],
  ['შენდამი', 'შენ-და-მი'],
  ['მისსა', 'მის-სა'],
  ['მისნი', 'მის-ნი'],
]);

expectWords('a case ending or postposition after a consonant parts from its stem', [
  ['სახლში', 'სახლ-ში'],
  ['მადლთა', 'მადლ-თა'],
  ['მისთვისაც', 'მის-თვი-საც'],
  ['მისგან', 'მის-გან'],
  ['ბინდბუნდში', 'ბინ-დბუნდ-ში'],
]);

test('Old Georgian letters stay inside their word in running text', () => {
  const h = new GeorgianHyphenatorESM('-');
  assert.equal(h.hyphenateText('ღმრთისაჲთა'), 'ღმრთი-საჲ-თა');
  assert.ok(h.isGeorgian('ღმრთისაჲ'));
});

console.log('CJS build:');

test('CJS: require() returns the class', () => {
  assert.equal(typeof GeorgianHyphenatorCJS, 'function');
  assert.equal(typeof GeorgianHyphenatorCJS.default, 'function');
});

test('CJS: basic hyphenation', () => {
  const h = new GeorgianHyphenatorCJS('-');
  assert.equal(h.hyphenate('საქართველო'), 'სა-ქარ-თვე-ლო');
});

{
  const h = new GeorgianHyphenatorCJS('-');
  await h.loadDefaultLibrary();
  assert.ok(h.getDictionarySize() > 0,
    `dictionary should load, got ${h.getDictionarySize()} words`);
  passed++;
  console.log('  ok - CJS: dictionary actually loaded ' +
    `(${h.getDictionarySize()} words)`);
}

console.log('ESM/CJS parity:');

{
  const esm = new GeorgianHyphenatorESM('-');
  const cjs = new GeorgianHyphenatorCJS('-');
  await esm.loadDefaultLibrary();
  await cjs.loadDefaultLibrary();

  test('parity: dictionary sizes match', () => {
    assert.equal(esm.getDictionarySize(), cjs.getDictionarySize());
  });

  const words = [
    'გამარჯობა', 'საქართველო', 'კომპიუტერი', 'უნივერსიტეტი',
    'მოგზაურობა', 'მაგ-რამ', 'ერთ-ერთი', 'თბილისი', 'პროგრამირება'
  ];
  test('parity: identical output for sample words', () => {
    for (const word of words) {
      assert.equal(esm.hyphenate(word), cjs.hyphenate(word),
        `builds disagree on "${word}"`);
    }
  });
}

console.log(`\nAll ${passed} tests passed`);
