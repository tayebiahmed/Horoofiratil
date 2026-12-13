import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const outputDir = path.join(root, 'public/audio/offline');
const syllableDir = path.join(outputDir, 'syllables');
const phraseDir = path.join(outputDir, 'phrases');
fs.mkdirSync(syllableDir, { recursive: true });
fs.mkdirSync(phraseDir, { recursive: true });

const letters = [
  'أ','ب','ت','ث','ج','ح','خ','د','ذ','ر','ز','س','ش','ص',
  'ض','ط','ظ','ع','غ','ف','ق','ك','ل','م','ن','ه','و','ي'
];
const manifest = {};
const normalize = (value) => value.normalize('NFC').replace(/\s+/g, ' ').trim();
const slug = (value) => Buffer.from(value, 'utf8').toString('hex');
function render(text, target) {
  const result = spawnSync('espeak-ng', ['-v','ar','-s','122','-p','62','-a','175','-w',target,'--',text], { encoding:'utf8' });
  const valid = result.status === 0 && fs.existsSync(target) && fs.statSync(target).size > 44;
  if (!valid && fs.existsSync(target)) fs.unlinkSync(target);
  return valid;
}

for (let i=0;i<letters.length;i++) {
  const letter = letters[i];
  const id = i + 1;
  const forms = [
    ['fatha', letter + 'َ'],
    ['kasra', id === 1 ? 'إِ' : letter + 'ِ'],
    ['damma', letter + 'ُ'],
    ['madd_alef', id === 1 ? 'آ' : letter + 'َا'],
    ['madd_waw', id === 1 ? 'أُو' : letter + 'ُو'],
    ['madd_ya', id === 1 ? 'إِي' : letter + 'ِي'],
    ['tanween_fatha', letter + 'ًا'],
    ['tanween_damma', letter + 'ٌ'],
    ['tanween_kasra', letter + 'ٍ'],
    ['sukoon', id === 1 ? 'بَأْ' : 'أَ' + letter + 'ْ']
  ];
  for (const [key, text] of forms) {
    const file = path.join(syllableDir, id + '-' + key + '.wav');
    if (!render(text, file)) {
      throw new Error('Required Arabic syllable clip could not be generated: ' + id + '-' + key);
    }
    manifest[normalize(text)] = '/audio/offline/syllables/' + id + '-' + key + '.wav';
  }
}
const phrases = [
  'أحسنت يا بطل','رائع! إجابة صحيحة','حاول مرة أخرى','لا بأس، لنحاول من جديد',
  'استمع جيداً','اختر الإجابة الصحيحة','اسمع الحرف','اسمع المقطع الصوتي',
  'الفتحة','الكسرة','الضمة','مد بالألف','مد بالواو','مد بالياء',
  'التنوين بالفتح','التنوين بالضم','التنوين بالكسر','اسمع الكل بالترتيب',
  'أكمل السلسلة','اختر العدد الأكبر','اختر العدد الأصغر','ما العدد الناقص؟',
  'أين توجد الصورة؟','في السطر الثاني والعمود الأول','السطر','العمود',
  'عدّ الأشياء ثم اختر العدد الصحيح','كم تفاحة ترى؟','مسألة جمع','مسألة طرح',
  'زائد','ناقص','يساوي','العدد','عشرة','آحاد','عشرات','و',
  'اختر العدد الأكبر من','اختر العدد الأصغر من','أكمل السلسلة',
  'ما العدد الذي يأتي بعد','ما العدد الذي يأتي قبل',
  'كان عند سلمى','تفاحات وأعطاها أخوها','تفاحات كم تفاحة أصبحت عندها',
  'أين توجد الصورة؟ في السطر','والعمود','في السطر','العمود',
  'ما اسم هذا الشكل؟','عد التفاحات ثم اختر العدد الصحيح. كم تفاحة ترى؟',
  'صف مكان الكرة بالنسبة إلى الصندوق.','لدينا','خشيبة كل عشر خشيبات نجمعها في حزمة واحدة',
  'استمع إلى المقطع ثم اختر شكله','اختر شكل الحرف في','انظر إلى بداية الكلمة من جهة اليمين',
  'اقرأ المقاطع ثم اختر الكلمة','اجمع أصوات الحروف بالترتيب لتقرأ الكلمة كاملة',
  'تذكّر شكل الحرف ونقاطه','الفتحة فوق الحرف، والكسرة تحته، والضمة فوقه بشكل واو صغيرة',
  'قد يتغير شكل الحرف حسب مكانه في الكلمة',
  'العدد الذي صنعته هو','عشرات و','آحاد',
  'القطة','الأرنب','الكلب','الدجاجة','الصوص','الفراشة','السلحفاة','الضفدع','السمكة',
  'البرتقالة','التفاحة','البطيخة','الموز','الجزر','الفراولة','الإجاصة','الليمونة','العنب',
  'افتح عينيك وانظر جيداً','أنت تتقدم بشكل رائع','نجمة جديدة لك',
  'تمارين أكبر وأصغر','أكمل السلسلة','قبل وبعد','مسائل مصوّرة',
  'تمارين اللغة العربية','تمارين الرياضيات','اختر الحرف الصحيح',
  'اختر الحركة الصحيحة','ما الحرف الأول؟','ما الحرف الأخير؟',
  'كوّن الكلمة من المقاطع','اقرأ المقطع','اقرأ الكلمة',
  'اختر الصورة التي تبدأ بهذا الحرف','استمع ثم اختر','انطق المقطع',
  'الفتحة صوت قصير','الكسرة صوت قصير','الضمة صوت قصير',
  'نمد الصوت بالألف','نمد الصوت بالواو','نمد الصوت بالياء',
  'تنوين بالفتح','تنوين بالضم','تنوين بالكسر',
  'مرحبا بك في مغامرة التعلم','هيا نبدأ','ممتاز، واصل التعلم'
];
for (const text of phrases) {
  const file = path.join(phraseDir, slug(text) + '.wav');
  if (render(text, file)) {
    manifest[normalize(text)] = '/audio/offline/phrases/' + slug(text) + '.wav';
  }
}
for (let n=0;n<=99;n++) {
  const text = String(n);
  const file = path.join(phraseDir, 'number-' + n + '.wav');
  if (render(text, file)) manifest[text] = '/audio/offline/phrases/number-' + n + '.wav';
  const labelled = 'العدد ' + n;
  const labelledFile = path.join(phraseDir, 'number-label-' + n + '.wav');
  if (render(labelled, labelledFile)) {
    manifest[normalize(labelled)] = '/audio/offline/phrases/number-label-' + n + '.wav';
  }
}
fs.writeFileSync(path.join(outputDir, 'manifest.json'), JSON.stringify(manifest));
console.log('Generated ' + Object.keys(manifest).length + ' offline Arabic speech clips.');
