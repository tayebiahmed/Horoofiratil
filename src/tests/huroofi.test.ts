import assert from 'node:assert/strict';
import {
  ARABIC_LETTERS,
  EDUCATIONAL_LEVELS,
  getLetterTashkeelForms,
} from '../data/lettersData';
import { createDefaultState, evaluateAchievements } from '../data/database';
import {
  evaluateSpokenLetter,
  evaluateTranscriptAlternatives,
  normalizeArabicText,
} from '../recognition/SpeechRecognitionEngine';

// 1. Verify all 28 Arabic letters exist in order
assert.equal(ARABIC_LETTERS.length, 28, 'Should have exactly 28 Arabic letters');
const expectedChars = [
  'أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ', 'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ك', 'ل', 'م', 'ن', 'هـ', 'و', 'ي',
];
assert.deepEqual(
  ARABIC_LETTERS.map((l) => l.character),
  expectedChars,
  'Letters must match standard 28 Arabic alphabetical order'
);

// 2. Verify Tashkeel stripping and normalization
assert.equal(normalizeArabicText('بَاءٌ'), 'باء');
assert.equal(normalizeArabicText('أَسَدٌ'), 'اسد');
assert.equal(normalizeArabicText('تُفَّاحَة'), 'تفاحه');

// 3. Verify correct answer evaluation & child variants
const baLetter = ARABIC_LETTERS[1]; // ب
const baCorrect = evaluateSpokenLetter(baLetter, 'بَاءٌ', 0.92);
assert.equal(baCorrect.state, 'CORRECT');

const baChildVariant = evaluateSpokenLetter(baLetter, 'بطة', 0.85);
assert.equal(baChildVariant.state, 'CORRECT');

const baDefinite = evaluateSpokenLetter(baLetter, 'حرف الباء', 0.85);
assert.equal(baDefinite.state, 'CORRECT');

// 3b. Verify multiple alternatives resolution
const baMultiAlt = evaluateTranscriptAlternatives(baLetter, [
  { transcript: 'باب', confidence: 0.7 },
  { transcript: 'باء', confidence: 0.65 },
]);
assert.equal(baMultiAlt.state, 'CORRECT');

// 4. Verify distinct incorrect letter evaluation
const baWrong = evaluateSpokenLetter(baLetter, 'جيم', 0.9);
assert.equal(baWrong.state, 'INCORRECT');

// 5. Verify confusable / unclear letter handling (must NOT mark INCORRECT)
const dhalLetter = ARABIC_LETTERS[8]; // ذ
const dhalConfusedWithZay = evaluateSpokenLetter(dhalLetter, 'زاي', 0.88);
assert.equal(
  dhalConfusedWithZay.state,
  'UNCLEAR',
  'Confusable letter pair must return UNCLEAR instead of INCORRECT'
);

const unclearEmpty = evaluateSpokenLetter(baLetter, '   ', 0.9);
assert.equal(unclearEmpty.state, 'UNCLEAR');

const unclearLowConfidence = evaluateSpokenLetter(baLetter, 'ميم', 0.15);
assert.equal(unclearLowConfidence.state, 'UNCLEAR');

// 6. Verify 6 educational levels exist and progress unlocking works
assert.equal(EDUCATIONAL_LEVELS.length, 6);
const freshState = createDefaultState();
freshState.progress[1].mastered = true;
freshState.progress[1].correctAnswers = 1;
const { nextState: afterAlef, newlyUnlocked } = evaluateAchievements(freshState);
assert.equal(newlyUnlocked[0]?.id, 'badge_alef');
assert.ok(afterAlef.achievements.find((a) => a.id === 'badge_alef')?.unlockedAt);

// 7. Verify Tashkeel & Madd forms for all 28 letters
for (const letter of ARABIC_LETTERS) {
  const forms = getLetterTashkeelForms(letter);
  assert.equal(forms.length, 7, `Letter ${letter.character} must have 7 Tashkeel/Madd forms`);
  assert.deepEqual(
    forms.map((f) => f.key),
    ['fatha', 'damma', 'kasra', 'sukoon', 'madd_alef', 'madd_waw', 'madd_ya']
  );
}

const baTashkeel = getLetterTashkeelForms(ARABIC_LETTERS[1]).map((f) => f.display);
assert.deepEqual(baTashkeel, ['بَ', 'بُ', 'بِ', 'بْ', 'با', 'بو', 'بي']);

const alefTashkeel = getLetterTashkeelForms(ARABIC_LETTERS[0]).map((f) => f.display);
assert.deepEqual(alefTashkeel, ['أَ', 'أُ', 'إِ', 'أْ', 'آ', 'أو', 'إي']);

const lamTashkeel = getLetterTashkeelForms(ARABIC_LETTERS[22]).map((f) => f.display);
assert.deepEqual(lamTashkeel, ['لَ', 'لُ', 'لِ', 'لْ', 'لا', 'لو', 'لي']);

// 8. Verify all 28 letters match letterName, exampleWord, and common ASR variants
for (const letter of ARABIC_LETTERS) {
  assert.equal(
    evaluateSpokenLetter(letter, letter.letterName, 0.9).state,
    'CORRECT',
    `letterName must match for ${letter.character}`
  );
  assert.equal(
    evaluateSpokenLetter(letter, letter.exampleWord, 0.9).state,
    'CORRECT',
    `exampleWord must match for ${letter.character}`
  );
}
assert.equal(evaluateSpokenLetter(ARABIC_LETTERS[21], 'کف', 0.9).state, 'CORRECT');
assert.equal(evaluateSpokenLetter(ARABIC_LETTERS[27], 'إيه', 0.9).state, 'CORRECT');
assert.equal(evaluateSpokenLetter(ARABIC_LETTERS[17], 'أوسفور', 0.9).state, 'CORRECT');

console.log('ALL_HUROOFI_TESTS_PASSED');
