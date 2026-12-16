// All student-facing wording. Headings, menu items and field labels show the
// small English label too; buttons and hints are Japanese only, with the
// English as a tooltip. The instructor area (/admin) is in English only.
//
// In all-English mode (src/lang.ts) only the English is shown, so it has to
// read naturally on its own.
//
// Voice: short and plain, です・ます. Only the hamster talks casually.
// No dashes, arrows or brackets to glue sentences together; just write two sentences.

import { english, lang } from './lang';

export interface Bi {
  ja: string;
  en: string;
}

export const T = {
  appName: { ja: 'Biku Biku Learn', en: 'Biku Biku Learn' },

  // menu
  home: { ja: 'ホーム', en: 'Home' },
  review: { ja: '復習', en: 'Review' },
  words: { ja: '単語帳', en: 'Words' },
  comments: { ja: 'コメント', en: 'Comments' },
  settings: { ja: '設定', en: 'Settings' },
  help: { ja: '使い方', en: 'Help' },
  logout: { ja: 'ログアウト', en: 'Log out' },
  back: { ja: '戻る', en: 'Back' },

  // login
  loginLead: { ja: '単語に触れるだけで、日本語の意味がわかります。', en: 'Touch any word to see what it means in Japanese.' },
  username: { ja: 'ユーザー名', en: 'Username' },
  password: { ja: 'パスワード', en: 'Password' },
  loginButton: { ja: 'ログイン', en: 'Log in' },
  loginHint: { ja: 'どちらも先生からもらった紙に書いてあります。', en: 'Both are on the slip from your teacher.' },

  // the hamster on Home
  hamNew: { ja: 'ようこそ！\nまずは1つ、いっしょに読もう。', en: "Welcome! Let's read one together." },
  hamReply: { ja: '先生から返事が来てるよ。', en: 'Your teacher wrote back.' },
  hamReview: { ja: '今日の復習、\nいっしょにやろう。', en: "Let's do today's review together." },
  hamDone: { ja: '今日の分はおしまい。\nおやすみ…', en: "That's all for today. Good night..." },
  hamIdle: { ja: 'わからない単語は\nどんどんためておこう。', en: "Save every word you don't know." },
  hamEnd: { ja: 'さいごまで読めたね。', en: 'You read the whole thing.' },
  seeReply: { ja: '返事を読む', en: 'Read the reply' },

  // home
  nowReading: { ja: '読みかけの英文', en: 'You were reading' },
  firstText: { ja: '最初に読む英文', en: 'Start with this one' },
  continueReading: { ja: 'つづきを読む', en: 'Keep reading' },
  startReading: { ja: '読んでみる', en: 'Read it' },
  fromTeacher: { ja: '先生からの英文', en: 'From your teacher' },
  noTexts: { ja: '先生からの英文は、まだ届いていません。', en: 'Nothing from your teacher yet.' },
  unread: { ja: '未読', en: 'New' },
  step0: { ja: 'まずはこの4つ', en: 'Try these first' },
  step1: { ja: '英文を開く', en: 'Open a text' },
  step2: { ja: '単語を保存する', en: 'Save a word' },
  step2Hint: { ja: '意味を見たい単語をダブルクリックします。', en: 'Double-click a word.' },
  step2HintTouch: { ja: '意味を見たい単語をダブルタップします。', en: 'Double-tap a word.' },
  step3: { ja: 'コメントを書く', en: 'Write a comment' },
  step3Hint: { ja: 'わからない文をなぞって選びます。', en: 'Select a sentence you are not sure about.' },
  step3HintTouch: { ja: 'わからない文を長押しして選びます。', en: 'Long-press a sentence you are not sure about.' },
  step4: { ja: '復習する', en: 'Do a review' },
  step4Hint: { ja: '保存した単語がカードになっています。', en: 'Your saved words are now flashcards.' },
  seeHelp: { ja: '使い方を見る', en: 'How to use this site' },
  wordsUnit: { ja: '語', en: 'words' },
  savedWords: { ja: '単語', en: 'Saved words' },

  // my own texts
  myReadings: { ja: '自分で追加した英文', en: 'Texts you added' },
  myReadingsHelp: {
    ja: '教科書やプリントを写真に撮って追加すると、辞書を引きながら読めます。',
    en: 'Take a photo of a textbook page or handout and read it here with the dictionary.',
  },
  addReading: { ja: '英文を追加', en: 'Add a text' },
  editReading: { ja: '英文を直す', en: 'Edit text' },
  readingTitle: { ja: 'タイトル', en: 'Title' },
  readingBody: { ja: '英文', en: 'Text' },
  scanPhoto: { ja: '写真から読み取る', en: 'Scan a photo' },
  openFile: { ja: 'テキストファイルを開く', en: 'Open a .txt file' },
  scanHint: {
    ja: '1枚に1ページずつ、明るいところで撮ってください。写真は外に送られません。',
    en: 'One page per photo, in good light. Photos never leave your device.',
  },
  titlePlaceholder: { ja: '例：教科書 Unit 3 p.24', en: 'e.g. Textbook Unit 3, p.24' },
  cropTitle: { ja: '読み取るところを囲む', en: 'Draw around the text' },
  cropHint: {
    ja: '読みたいところを指でなぞって囲みます。角を動かすと大きさを直せます。写真が逆さまのときは、先に回してください。',
    en: 'Drag over the part you want to read, then move the corners to adjust it. If the photo is upside down, rotate it first.',
  },
  rotateLeft: { ja: '左に回す', en: 'Rotate left' },
  rotateRight: { ja: '右に回す', en: 'Rotate right' },
  selectWhole: { ja: '全体を選ぶ', en: 'Select all' },
  readThisPart: { ja: 'この部分を読み取る', en: 'Read this part' },
  skipPhoto: { ja: 'この写真はとばす', en: 'Skip this photo' },
  stopScanning: { ja: 'やめる', en: 'Cancel' },
  scanPreparing: { ja: '準備しています。はじめてのときは少し時間がかかります。', en: 'Getting ready. The first time takes a little longer.' },
  scanReading: { ja: '読み取っています…', en: 'Reading the photo...' },
  scanDone: { ja: '読み取れました。まちがいがないか見てから保存してください。', en: 'Done. Check it for mistakes before you save.' },
  scanNothing: {
    ja: '文字が見つかりませんでした。明るいところで、もう少し近づいて撮ってみてください。',
    en: 'No text found. Try again in better light, a bit closer to the page.',
  },
  scanFailed: {
    ja: 'うまく読み取れませんでした。別の写真で試すか、英文を貼り付けてください。',
    en: 'That did not work. Try another photo, or paste the text.',
  },
  liveTextTip: {
    ja: 'スマホのカメラで文字をコピーして、ここに貼り付けてもかまいません。',
    en: "You can also copy text with your phone's camera and paste it here.",
  },
  paragraphHelp: { ja: '1行あけると段落が分かれます。', en: 'Leave a blank line between paragraphs.' },
  characters: { ja: '文字', en: 'characters' },
  teacherCanSeeReadings: { ja: '追加した英文は先生も見られます。', en: 'Your teacher can see the texts you add.' },
  saveAndRead: { ja: '保存して読む', en: 'Save and read' },
  deleteReading: { ja: 'この英文を削除', en: 'Delete this text' },
  confirmDeleteReading: {
    ja: 'この英文を削除しますか？\n保存した単語とコメントもいっしょに消えます。',
    en: 'Delete this text? Its saved words and comments will be deleted too.',
  },
  unsavedChanges: { ja: 'まだ保存していません', en: 'Not saved yet' },

  // reader
  hoverDict: { ja: '辞書', en: 'Dictionary' },
  tabWords: { ja: '単語', en: 'Words' },
  tabComments: { ja: 'コメント', en: 'Comments' },
  noPins: { ja: '単語をダブルクリックすると、ここに保存されます。', en: 'Double-click a word to save it here.' },
  noPinsTouch: { ja: '単語をダブルタップすると、ここに保存されます。', en: 'Double-tap a word to save it here.' },
  noComments: { ja: '文をなぞって選ぶと、コメントを書けます。', en: 'Select a sentence to write a comment.' },
  noCommentsTouch: { ja: '文を長押しして選ぶと、コメントを書けます。', en: 'Long-press a sentence to write a comment.' },
  unpin: { ja: '削除', en: 'Remove' },
  detachedPins: { ja: '場所がわからなくなった単語', en: 'Words that lost their place' },
  detachedComments: { ja: '場所がわからなくなったコメント', en: 'Comments that lost their place' },
  detachedHelp: {
    ja: '先生が英文を直したので、もとの場所が見つかりません。',
    en: 'Your teacher changed the text, so we could not find where these were.',
  },
  notesJa: { ja: '先生からのメモ', en: "Teacher's note" },
  endSaved: { ja: 'この英文で保存した単語', en: 'Words saved from this text' },

  // comments
  comment: { ja: 'コメント', en: 'Comment' },
  commentPlaceholder: { ja: 'わからないところや気づいたこと', en: 'What are you not sure about?' },
  tagNone: { ja: 'コメント', en: 'Comment' },
  tagUnclear: { ja: 'わからない', en: "I don't get this" },
  tagQuestion: { ja: '先生に質問', en: 'Ask the teacher' },
  tagMemo: { ja: 'メモ', en: 'Note' },
  save: { ja: '保存', en: 'Save' },
  cancel: { ja: 'やめる', en: 'Cancel' },
  edit: { ja: '直す', en: 'Edit' },
  delete: { ja: '削除', en: 'Delete' },
  confirmDelete: { ja: 'このコメントを削除しますか？', en: 'Delete this comment?' },
  teacherCanRead: { ja: 'コメントは先生も読めます。', en: 'Your teacher can read this.' },
  teacherReply: { ja: '先生より', en: 'From your teacher' },
  newReply: { ja: '新着', en: 'New' },
  newReplies: { ja: '先生から新しい返事が来ています。', en: 'Your teacher has replied.' },
  noCommentsYet: { ja: 'まだコメントがありません。', en: 'No comments yet.' },

  // words page
  exportCsv: { ja: 'CSVで書き出す', en: 'Download as CSV' },
  noWords: { ja: 'まだ単語がありません。', en: 'No words yet.' },
  redSheet: { ja: '赤シートで意味をかくす', en: 'Hide the meanings' },

  // settings
  fontSize: { ja: '文字の大きさ', en: 'Text size' },
  lineSpacing: { ja: '行の間', en: 'Line spacing' },
  theme: { ja: '画面の色', en: 'Colours' },
  themeLight: { ja: 'ライト', en: 'Light' },
  themeCream: { ja: 'クリーム', en: 'Cream' },
  themeDark: { ja: 'ダーク', en: 'Dark' },

  // reading support (learning differences)
  readingSupport: { ja: '読みやすさ', en: 'Reading support' },
  readingSupportHelp: { ja: '自分が読みやすい見た目を選べます。いつでも元に戻せます。', en: 'Pick whatever is easiest for you to read. You can always change it back.' },
  bionic: { ja: '単語のはじめを太くする', en: 'Bold word starts (bionic reading)' },
  readFont: { ja: '英語の文字', en: 'English font' },
  fontSerif: { ja: 'ふつう', en: 'Standard' },
  fontSans: { ja: 'すっきり', en: 'Plain' },
  wideSpacing: { ja: '文字の間を広げる', en: 'More space between letters' },
  ruler: { ja: '読んでいる行に色をつける', en: 'Highlight the line you are on' },
  speechRate: { ja: '読み上げの速さ', en: 'Reading-aloud speed' },
  speechNormal: { ja: 'ふつう', en: 'Normal' },
  speechSlow: { ja: 'ゆっくり', en: 'Slow' },
  close: { ja: '閉じる', en: 'Close' },
  voice: { ja: '英語の発音', en: 'Accent' },
  voiceUs: { ja: 'アメリカ', en: 'American' },
  voiceUk: { ja: 'イギリス', en: 'British' },
  tryVoice: { ja: '聞いてみる', en: 'Listen' },
  readerOptions: { ja: '英文を読むとき', en: 'While reading' },
  hoverDefault: { ja: '最初から辞書をオンにしておく', en: 'Start with the dictionary on' },
  dottedUnderline: { ja: '保存した単語がまた出てきたら、点線を引く', en: 'Dotted line under saved words when they come up again' },
  spacingNarrow: { ja: 'せまい', en: 'Narrow' },
  spacingNormal: { ja: 'ふつう', en: 'Normal' },
  spacingWide: { ja: '広い', en: 'Wide' },
  savedSettings: { ja: '保存しました', en: 'Saved' },
  showTourAgain: { ja: '最初の説明をもう一度見る', en: 'Show the introduction again' },
  showStartAgain: { ja: '「まずはこの4つ」をホームに出す', en: 'Show "Try these first" on Home' },

  // introduction (first time in the reader)
  tourTitle1: { ja: '意味を見る', en: 'See what a word means' },
  tourTitle2: { ja: '単語を保存する', en: 'Save a word' },
  tourTitle3: { ja: 'コメントを書く', en: 'Write a comment' },
  tour1: { ja: '単語にマウスを合わせると、日本語の意味が出ます。', en: 'Point at a word to see it in Japanese.' },
  tour2: { ja: 'ダブルクリックで保存できます。保存した単語は、あとで復習に出てきます。', en: 'Double-click to save it. Saved words come up later in Review.' },
  tour3: { ja: 'わからない文をなぞって「コメント」を押します。先生に質問もできます。', en: 'Select a sentence and press “Comment”. You can ask your teacher a question too.' },
  tour1Touch: { ja: '単語をタップすると、日本語の意味が出ます。', en: 'Tap a word to see it in Japanese.' },
  tour2Touch: { ja: 'ダブルタップで保存できます。保存した単語は、あとで復習に出てきます。', en: 'Double-tap to save it. Saved words come up later in Review.' },
  tour3Touch: { ja: 'わからない文を長押しして「コメント」を押します。先生に質問もできます。', en: 'Long-press a sentence and press “Comment”. You can ask your teacher a question too.' },
  next: { ja: '次へ', en: 'Next' },
  done: { ja: '読みはじめる', en: 'Start reading' },
  skip: { ja: 'とばす', en: 'Skip' },

  // review (flashcards)
  todayReview: { ja: '今日の復習', en: "Today's review" },
  startReview: { ja: '復習する', en: 'Start' },
  oldWords: { ja: '前に見た単語', en: 'Seen before' },
  newWords: { ja: '新しい単語', en: 'New' },
  thisWeek: { ja: '今週', en: 'This week' },
  reviewNoCards: { ja: '英文の中の単語を保存すると、ここで復習できます。', en: 'Save words while you read, then practise them here.' },
  showAnswer: { ja: '答えを見る', en: 'Show the answer' },
  gradeAgain: { ja: 'もう一度', en: 'Again' },
  gradeHard: { ja: '難しい', en: 'Hard' },
  gradeGood: { ja: '正解', en: 'Good' },
  gradeEasy: { ja: '簡単', en: 'Easy' },
  howWell: { ja: 'どのくらい覚えていましたか？', en: 'How well did you know it?' },
  iKnowThis: { ja: 'もう覚えたので出さない', en: "I know this one. Don't show it again." },
  removedFromReview: { ja: '復習に出ないようにしました', en: 'This word will not come up again' },
  undo: { ja: '元に戻す', en: 'Undo' },
  reviewLeft: { ja: 'のこり', en: 'left' },
  reviewDoneShort: { ja: 'もう終わっています。', en: 'All done.' },
  reviewFinished: { ja: '今日の復習は終わりました', en: 'Done for today' },
  reviewNewPerDay: { ja: '1日に出す新しい単語', en: 'New words a day' },
  reviewMaxPerDay: { ja: '1日に復習する単語の上限', en: 'Most reviews a day' },
  reviewHow: { ja: '保存した単語は、忘れかけたころにもう一度出てきます。', en: 'Saved words come back when you are about to forget them.' },
  toHome: { ja: 'ホームに戻る', en: 'Back to Home' },
  listenWord: { ja: '発音を聞く', en: 'Listen' },

  // word levels
  wordLevels: { ja: 'この英文の単語レベル', en: 'Word levels' },
  withinRange: { ja: '共通テストの範囲の単語', en: 'Within the Common Test range' },
  aboveB1Words: { ja: 'むずかしめの単語', en: 'Harder words' },
  unlistedWords: { ja: 'レベル表にない単語', en: 'Not in the level lists' },
  levelSource: { ja: 'レベルの見方は「使い方」にあります。', en: 'See Help for what the levels mean.' },

  // written together with numbers or names in the pages: see tx() in lang.ts

  // credits
  creditsTitle: { ja: '使っている辞書とイラスト', en: 'Credits' },
  creditsLead: { ja: 'このサイトの辞書は、次のデータを組み合わせて作っています。', en: 'The dictionary is put together from the sources below.' },
  about: { ja: 'このサイトについて', en: 'About this site' },
  language: { ja: '表示する言葉', en: 'Language' },

  // errors
  loading: { ja: '読み込んでいます…', en: 'Loading...' },
  error: { ja: 'うまくいきませんでした。', en: 'Something went wrong.' },
  retry: { ja: 'もう一度試す', en: 'Try again' },
  notFoundPage: { ja: 'このページは見つかりませんでした。', en: 'There is no page here.' },
} satisfies Record<string, Bi>;

export type Key = keyof typeof T;

/** The text in the current language (for attributes and plain strings). */
export function t(key: Key): string {
  return T[key][lang()];
}

/** A tooltip with the English, for controls that only show Japanese. */
export function tip(key: Key): string | undefined {
  return english() ? undefined : T[key].en;
}

/** For browser dialogs: Japanese with the English under it, or just English. */
export function both(key: Key): string {
  return english() ? T[key].en : `${T[key].ja}\n${T[key].en}`;
}

export const TAGS: { value: string; key: Key }[] = [
  { value: '', key: 'tagNone' },
  { value: 'unclear', key: 'tagUnclear' },
  { value: 'question', key: 'tagQuestion' },
  { value: 'memo', key: 'tagMemo' },
];

const POS: Record<string, Bi> = {
  n: { ja: '名詞', en: 'noun' },
  v: { ja: '動詞', en: 'verb' },
  a: { ja: '形容詞', en: 'adjective' },
  r: { ja: '副詞', en: 'adverb' },
  p: { ja: '前置詞', en: 'preposition' },
  c: { ja: '接続詞', en: 'conjunction' },
  o: { ja: '代名詞', en: 'pronoun' },
  d: { ja: '限定詞', en: 'determiner' },
  i: { ja: '間投詞', en: 'interjection' },
  x: { ja: '助動詞', en: 'auxiliary' },
  h: { ja: '熟語', en: 'phrase' },
  pv: { ja: '句動詞', en: 'phrasal verb' },
};

export const posName = (pos: string): string | undefined => POS[pos]?.[lang()];

const FORM: Record<string, Bi> = {
  past: { ja: '過去形', en: 'past tense' },
  pp: { ja: '過去分詞', en: 'past participle' },
  pastpp: { ja: '過去形・過去分詞', en: 'past tense or past participle' },
  ing: { ja: '現在分詞・動名詞', en: '-ing form' },
  pl: { ja: '複数形', en: 'plural' },
  s3: { ja: '三人称単数現在', en: 'he/she/it form' },
  pls3: { ja: '複数形・三人称単数現在', en: 'plural or he/she/it form' },
  pres: { ja: '現在形', en: 'present tense' },
  comp: { ja: '比較級', en: 'comparative' },
  sup: { ja: '最上級', en: 'superlative' },
};

/** "went は go の過去形" or "went: past tense of go". */
export function formNote(surface: string, lemma: string, form: string): string {
  const f = FORM[form] ?? { ja: '変化形', en: 'form' };
  return english() ? `${surface}: ${f.en} of ${lemma}` : `${surface} は ${lemma} の${f.ja}`;
}
