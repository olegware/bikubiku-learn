// All student-facing UI strings. Japanese first; English is shown as a small
// sub-label. The instructor area (/admin) is in English only.

export interface Bi {
  ja: string;
  en: string;
}

export const T = {
  appName: { ja: 'Biku Biku Learn', en: 'Biku Biku Learn' },

  // navigation
  home: { ja: 'ホーム', en: 'Home' },
  review: { ja: '復習', en: 'Review' },
  words: { ja: '単語帳', en: 'My words' },
  comments: { ja: 'コメント', en: 'My comments' },
  settings: { ja: '設定', en: 'Settings' },
  help: { ja: '使い方', en: 'Help' },
  credits: { ja: 'クレジット', en: 'Credits' },
  logout: { ja: 'ログアウト', en: 'Log out' },
  back: { ja: '戻る', en: 'Back' },

  // login
  loginTitle: { ja: 'ログイン', en: 'Sign in' },
  username: { ja: 'ユーザー名', en: 'Username' },
  password: { ja: 'パスワード', en: 'Password' },
  loginButton: { ja: 'ログイン', en: 'Sign in' },
  loginHint: {
    ja: 'ユーザー名とパスワードは先生からもらった紙に書いてあります。',
    en: 'Your username and password are on the slip from your teacher.',
  },

  // home
  hello: { ja: 'こんにちは', en: 'Hello' },
  continueReading: { ja: '続きを読む', en: 'Continue reading' },
  startReading: { ja: '読みはじめる', en: 'Start reading' },
  lastRead: { ja: '前回の続き', en: 'Where you left off' },
  firstText: { ja: '最初の文章', en: 'Your first text' },
  addFirstReading: {
    ja: '先生の文章はまだありません。自分の文章を追加して読めます。',
    en: 'No texts from your teacher yet. You can add your own reading.',
  },
  gettingStarted: { ja: 'はじめの一歩', en: 'Getting started' },
  step1: { ja: '文章を開く', en: 'Open a text' },
  step1Hint: { ja: '「先生からの文章」から1つ選びます。', en: 'Pick one under “From your teacher”.' },
  step2: { ja: '単語を1つ保存する', en: 'Save a word' },
  step2Hint: {
    ja: '単語に触れると意味が出ます。ダブルクリック（スマホはダブルタップ）で保存。',
    en: 'Point at a word to see its meaning; double-click (double-tap) to save it.',
  },
  step3: { ja: 'コメントを書く', en: 'Write a comment' },
  step3Hint: {
    ja: '文をドラッグして選び、「コメント」を押します。先生への質問もできます。',
    en: 'Select a sentence and press “Comment”. You can ask your teacher too.',
  },
  step4: { ja: '復習を1回する', en: 'Do a review' },
  step4Hint: { ja: '保存した単語を「復習」で練習します。', en: 'Practise your saved words in “Review”.' },
  seeHelp: { ja: '使い方を見る', en: 'How to use' },
  wordsUnit: { ja: '語', en: 'words' },
  noTexts: { ja: 'まだ文章がありません。', en: 'No texts yet.' },
  unread: { ja: '未読', en: 'Unread' },
  reading: { ja: '読書中', en: 'Reading' },
  pinsCount: { ja: '単語', en: 'words' },
  commentsCount: { ja: 'コメント', en: 'comments' },
  fromTeacher: { ja: '先生からの文章', en: 'From your teacher' },

  // my readings
  myReadings: { ja: '自分の文章', en: 'My readings' },
  myReadingsHelp: {
    ja: '教科書やプリントの文章を、写真で読み取るか貼り付けると、辞書つきで読めます。',
    en: 'Add a textbook page or handout — scan a photo or paste the text — and read it with the dictionary.',
  },
  noReadings: { ja: 'まだ自分の文章はありません。', en: 'No readings of your own yet.' },
  addReading: { ja: '文章を追加', en: 'Add a reading' },
  editReading: { ja: '文章を編集', en: 'Edit reading' },
  readingTitle: { ja: 'タイトル', en: 'Title' },
  readingBody: { ja: '本文', en: 'Text' },
  scanPhoto: { ja: '写真から読み取る', en: 'Scan a photo' },
  openFile: { ja: 'ファイルを開く', en: 'Open a .txt file' },
  scanHint: {
    ja: '1ページずつ、明るい場所で撮ってください。何枚でも選べます。写真はこの端末の中だけで読み取り、送信しません。',
    en: 'One page per photo, in good light. You can choose several. Photos are read on this device and are not uploaded.',
  },
  titlePlaceholder: { ja: '例：教科書 Unit 3 p.24', en: 'e.g. Textbook Unit 3, p.24' },
  cropTitle: { ja: '読み取る部分を選ぶ', en: 'Choose the part to read' },
  cropHint: {
    ja: '写真の上を指でなぞって、読みたい文章を四角で囲んでください。角を動かすと調整できます。写真が逆さまや横向きのときは、回してください。',
    en: 'Drag over the photo to draw a box around the text you want; move the corners to adjust. If the photo is upside down or sideways, rotate it.',
  },
  rotateLeft: { ja: '左に回す', en: 'Rotate left' },
  rotateRight: { ja: '右に回す', en: 'Rotate right' },
  selectWhole: { ja: '全体を選ぶ', en: 'Whole photo' },
  readThisPart: { ja: 'この部分を読み取る', en: 'Read this part' },
  skipPhoto: { ja: 'この写真をとばす', en: 'Skip this photo' },
  stopScanning: { ja: 'やめる', en: 'Stop' },
  scanPreparing: { ja: '読み取りの準備中…（初回は少し時間がかかります）', en: 'Getting ready… (the first time takes a little longer)' },
  scanReading: { ja: '読み取り中…', en: 'Reading the photo…' },
  scanDone: {
    ja: '読み取りました。まちがいがないか確認して、直してから保存してください。',
    en: 'Done. Check the text for mistakes and fix them before saving.',
  },
  scanNothing: {
    ja: '文字が見つかりませんでした。明るい場所で、文字が大きく写るように撮り直してください。',
    en: 'No text was found. Try again in good light, with the text large in the photo.',
  },
  scanFailed: {
    ja: '写真を読み取れませんでした。別の写真で試すか、文章を貼り付けてください。',
    en: 'Could not read the photo. Try another photo, or paste the text instead.',
  },
  liveTextTip: {
    ja: 'ヒント：スマホのカメラの文字認識（iPhoneの「テキスト認識表示」など）でコピーして、ここに貼り付けることもできます。',
    en: "Tip: you can also copy text with your phone camera's text recognition (such as Live Text on iPhone) and paste it here.",
  },
  paragraphHelp: { ja: '空行で段落が分かれます。', en: 'A blank line starts a new paragraph.' },
  characters: { ja: '文字', en: 'characters' },
  teacherCanSeeReadings: { ja: '先生もこの文章を見ることができます。', en: 'Your teacher can see your readings.' },
  saveAndRead: { ja: '保存して読む', en: 'Save and read' },
  deleteReading: { ja: 'この文章を削除', en: 'Delete this reading' },
  confirmDeleteReading: {
    ja: 'この文章を削除しますか？この文章で保存した単語とコメントも消えます。',
    en: 'Delete this reading? The words and comments you saved on it will be deleted too.',
  },
  unsavedChanges: { ja: '保存していない変更があります', en: 'Unsaved changes' },

  // reader
  hoverDict: { ja: 'ホバー辞書', en: 'Hover dictionary' },
  on: { ja: 'ON', en: 'On' },
  off: { ja: 'OFF', en: 'Off' },
  tabWords: { ja: '単語', en: 'Words' },
  tabComments: { ja: 'コメント', en: 'Comments' },
  noPins: {
    ja: '単語をダブルクリック（スマホはダブルタップ）すると、ここに保存されます。',
    en: 'Double-click (or double-tap) a word to save it here.',
  },
  noComments: {
    ja: '文を選ぶと「コメント」ボタンが出ます。',
    en: 'Select a sentence to add a comment.',
  },
  unpin: { ja: '外す', en: 'Remove' },
  detachedPins: { ja: '外れた単語', en: 'Detached words' },
  detachedComments: { ja: '外れたコメント', en: 'Detached comments' },
  detachedHelp: {
    ja: '先生が文章を直したため、元の場所が見つかりません。',
    en: 'The teacher edited the text, so the original place was not found.',
  },
  notesJa: { ja: '先生からのメモ', en: "Teacher's notes" },
  fontSmaller: { ja: '文字を小さく', en: 'Smaller text' },
  fontLarger: { ja: '文字を大きく', en: 'Larger text' },
  savedOffline: {
    ja: 'オフラインです。つながったら保存します。',
    en: 'Offline. Will save when you reconnect.',
  },
  preview: { ja: 'プレビュー（先生用）', en: 'Instructor preview' },

  // popup
  showMore: { ja: 'もっと見る', en: 'Show more' },
  showLess: { ja: '閉じる', en: 'Show less' },
  relatedWords: { ja: '関連する日本語', en: 'Related Japanese words' },
  properNoun: { ja: '固有名詞（人名・地名など）かもしれません', en: 'Possibly a name (person, place, etc.)' },
  notFound: { ja: '辞書に見つかりません', en: 'Not in the dictionary' },
  listen: { ja: '発音を聞く', en: 'Listen' },
  loading: { ja: '読み込み中…', en: 'Loading…' },
  pinHint: { ja: 'ダブルクリックで保存', en: 'Double-click to save' },
  pinned: { ja: '保存済み', en: 'Saved' },
  yourComment: { ja: 'あなたのコメント', en: 'Your comment' },

  // comments
  comment: { ja: 'コメント', en: 'Comment' },
  commentPlaceholder: { ja: 'コメントを書く…', en: 'Write a comment…' },
  tagNone: { ja: 'なし', en: 'None' },
  tagUnclear: { ja: 'わからない', en: "Don't understand" },
  tagQuestion: { ja: '質問', en: 'Question for teacher' },
  tagMemo: { ja: 'メモ', en: 'Note' },
  save: { ja: '保存', en: 'Save' },
  cancel: { ja: 'キャンセル', en: 'Cancel' },
  edit: { ja: '編集', en: 'Edit' },
  delete: { ja: '削除', en: 'Delete' },
  confirmDelete: { ja: 'このコメントを削除しますか？', en: 'Delete this comment?' },
  teacherCanRead: { ja: 'コメントは先生も読めます。', en: 'Your teacher can read your comments.' },
  teacherReply: { ja: '先生の返信', en: "Teacher's reply" },
  newReply: { ja: '新しい返信', en: 'New' },
  newReplies: { ja: '先生から新しい返信があります', en: 'New replies from your teacher' },
  selectionTooLong: {
    ja: '選択が長すぎます（500文字まで）。',
    en: 'The selection is too long (500 characters max).',
  },
  openInText: { ja: '文章で見る', en: 'Show in text' },

  // my words
  sortDate: { ja: '日付順', en: 'By date' },
  sortAlpha: { ja: 'ABC順', en: 'A–Z' },
  sortLevel: { ja: 'レベル順', en: 'By level' },
  allTexts: { ja: 'すべての文章', en: 'All texts' },
  exportCsv: { ja: 'CSVで書き出す', en: 'Export CSV' },
  csvHelp: {
    ja: 'Quizlet や Anki に読み込めます（英語, 日本語, 例文）。',
    en: 'Import into Quizlet or Anki (English, Japanese, sentence).',
  },
  noWords: { ja: 'まだ保存した単語がありません。', en: 'No saved words yet.' },
  word: { ja: '単語', en: 'Word' },
  meaning: { ja: '意味', en: 'Meaning' },
  level: { ja: 'レベル', en: 'Level' },
  sentence: { ja: '例文', en: 'Sentence' },
  text: { ja: '文章', en: 'Text' },
  date: { ja: '日付', en: 'Date' },

  // settings
  fontSize: { ja: '文字の大きさ', en: 'Text size' },
  lineSpacing: { ja: '行間', en: 'Line spacing' },
  theme: { ja: '画面の色', en: 'Theme' },
  themeLight: { ja: 'ライト', en: 'Light' },
  themeCream: { ja: 'クリーム', en: 'Cream' },
  themeDark: { ja: 'ダーク', en: 'Dark' },

  // reading support (learning differences)
  readingSupport: { ja: '読みやすさ', en: 'Reading support' },
  readingSupportHelp: {
    ja: '自分が読みやすいように変えられます。いつでも元に戻せます。',
    en: 'Change these to whatever helps you read. You can switch them back any time.',
  },
  bionic: { ja: '太字ガイド（単語の前半を太く）', en: 'Bold word starts (bionic reading)' },
  readFont: { ja: '文字の形', en: 'Font' },
  fontSerif: { ja: '標準', en: 'Standard (serif)' },
  fontSans: { ja: 'すっきり', en: 'Clean (sans-serif)' },
  wideSpacing: { ja: '文字と単語の間を広げる', en: 'Wider letter and word spacing' },
  ruler: { ja: '読んでいる行に色をつける', en: 'Highlight the line you are reading' },
  speechRate: { ja: '読み上げの速さ', en: 'Reading-aloud speed' },
  speechNormal: { ja: 'ふつう', en: 'Normal' },
  speechSlow: { ja: 'ゆっくり', en: 'Slow' },
  close: { ja: '閉じる', en: 'Close' },
  voice: { ja: '発音', en: 'Voice' },
  voiceUs: { ja: 'アメリカ英語', en: 'US English' },
  voiceUk: { ja: 'イギリス英語', en: 'UK English' },
  hoverDefault: { ja: 'ホバー辞書（最初の状態）', en: 'Hover dictionary on by default' },
  dottedUnderline: {
    ja: '保存した単語の他の場所に点線を引く',
    en: 'Dotted underline on other places of saved words',
  },
  spacingNarrow: { ja: '狭い', en: 'Narrow' },
  spacingNormal: { ja: '普通', en: 'Normal' },
  spacingWide: { ja: '広い', en: 'Wide' },
  savedSettings: { ja: '保存しました', en: 'Saved' },
  showTourAgain: { ja: '使い方ツアーをもう一度見る', en: 'Show the reader tour again' },
  showStartAgain: { ja: '「はじめの一歩」をホームに表示する', en: 'Show “Getting started” on Home' },

  // tour
  tourTitle1: { ja: '意味を見る', en: 'See the meaning' },
  tourTitle2: { ja: '単語を保存する', en: 'Save a word' },
  tourTitle3: { ja: 'コメントを書く', en: 'Write a comment' },
  tour1Touch: {
    ja: '単語をタップすると、日本語の意味が出ます。',
    en: 'Tap a word to see its meaning in Japanese.',
  },
  tour2Touch: {
    ja: '単語をダブルタップすると、下の「単語」に保存されます。あとで「復習」で練習できます。',
    en: 'Double-tap a word to save it to the Words list below. Practise it later in Review.',
  },
  tour3Touch: {
    ja: '文を長押しして範囲を選ぶと「コメント」ボタンが出ます。わからない所や先生への質問を書きましょう。',
    en: 'Long-press and select a sentence, then press “Comment” to write a note or a question for your teacher.',
  },
  tour1: {
    ja: '単語にマウスを乗せる（スマホはタップ）と、日本語の意味が出ます。',
    en: 'Point at a word (tap on a phone) to see its meaning in Japanese.',
  },
  tour2: {
    ja: '単語をダブルクリックすると、右の「単語」に保存されます。あとで「復習」で練習できます。',
    en: 'Double-click a word to save it to the Words panel. Practise it later in Review.',
  },
  tour3: {
    ja: '文をドラッグして選ぶと「コメント」ボタンが出ます。わからない所や質問を書きましょう。',
    en: 'Drag to select a sentence and press “Comment” to write a note or question.',
  },
  next: { ja: '次へ', en: 'Next' },
  done: { ja: 'はじめる', en: 'Start' },
  skip: { ja: 'スキップ', en: 'Skip' },

  // review (built-in spaced repetition)
  todayReview: { ja: '今日の復習', en: "Today's review" },
  reviewCards: { ja: '復習', en: 'to review' },
  newWords: { ja: '新しい単語', en: 'new words' },
  streakDays: { ja: '日連続', en: 'day streak' },
  startReview: { ja: '復習する', en: 'Start' },
  reviewNoCards: {
    ja: '単語をダブルクリック（タップ）で保存すると、ここで復習できます。',
    en: 'Save words (double-click or double-tap) to review them here.',
  },
  showAnswer: { ja: '答えを見る', en: 'Show answer' },
  gradeAgain: { ja: 'もう一度', en: 'Again' },
  gradeHard: { ja: '難しい', en: 'Hard' },
  gradeGood: { ja: '正解', en: 'Good' },
  gradeEasy: { ja: '簡単', en: 'Easy' },
  gradeHelp: {
    ja: '思い出せなかった→もう一度 ／ 時間がかかった→難しい ／ 思い出せた→正解 ／ すぐ分かった→簡単',
    en: "Couldn't remember → Again · Took a while → Hard · Remembered → Good · Instantly → Easy",
  },
  iKnowThis: { ja: 'もう覚えた（復習しない）', en: "I know this — don't review" },
  removedFromReview: { ja: '復習から外しました', en: 'Removed from review' },
  undo: { ja: '元に戻す', en: 'Undo' },
  reviewLeft: { ja: '残り', en: 'left' },
  reviewDoneToday: { ja: '今日', en: 'today' },
  reviewFinished: { ja: '今日の復習は終わりました', en: "You're done for today" },
  reviewFinishedHelp: {
    ja: '次の復習の時期になると、またここに出てきます。新しく保存した単語も、毎日少しずつ出てきます。',
    en: 'Words come back here when it is time to review them. New saved words are added a few each day.',
  },
  reviewSettings: { ja: '復習', en: 'Review' },
  reviewNewPerDay: { ja: '1日に覚える新しい単語', en: 'New words per day' },
  reviewMaxPerDay: { ja: '1日の復習の上限', en: 'Most reviews per day' },
  reviewHow: {
    ja: '保存した単語は、忘れそうなころに出てきます（Anki と同じ FSRS という方法です）。',
    en: 'Saved words come back just before you would forget them (FSRS, the method Anki uses).',
  },
  listenWord: { ja: '発音', en: 'Listen' },

  // word levels
  wordLevels: { ja: 'この文章の単語レベル', en: 'Word levels in this text' },
  withinRange: { ja: '共通テストの範囲（A1〜B1）の単語：', en: 'Words in the 共通テスト range (A1–B1):' },
  aboveB1Words: { ja: '難しめの単語（B2以上）', en: 'Harder words (above B1)' },
  unlistedWords: { ja: 'レベル表にない単語', en: 'Words not in the level lists' },
  harderWords: { ja: 'B2以上', en: 'above B1' },
  levelSource: {
    ja: 'レベル：CEFR-J 単語リスト（A1〜B2）と Octanove（C1〜C2）。英検との対応は文部科学省の対照表、共通テストの範囲は大学入試センターの問題作成方針によります。',
    en: 'Levels: CEFR-J Wordlist (A1–B2) and Octanove (C1–C2). 英検 correspondence: MEXT table. 共通テスト range: DNC test policy.',
  },

  // errors
  error: { ja: 'エラーが発生しました。', en: 'Something went wrong.' },
  retry: { ja: 'もう一度', en: 'Try again' },
} satisfies Record<string, Bi>;

export type Key = keyof typeof T;

/** Plain Japanese string (for attributes like title/placeholder). */
export function ja(key: Key): string {
  return T[key].ja;
}

/** "日本語 / English" for places where only a single string fits. */
export function both(key: Key): string {
  return `${T[key].ja} / ${T[key].en}`;
}

export const TAGS: { value: string; key: Key }[] = [
  { value: '', key: 'tagNone' },
  { value: 'unclear', key: 'tagUnclear' },
  { value: 'question', key: 'tagQuestion' },
  { value: 'memo', key: 'tagMemo' },
];

export const POS_JA: Record<string, string> = {
  n: '名詞',
  v: '動詞',
  a: '形容詞',
  r: '副詞',
  p: '前置詞',
  c: '接続詞',
  o: '代名詞',
  d: '限定詞',
  i: '間投詞',
  x: '助動詞',
  h: '熟語',
  pv: '句動詞',
};

export const FORM_JA: Record<string, string> = {
  past: '過去形',
  pp: '過去分詞',
  pastpp: '過去形・過去分詞',
  ing: '現在分詞・動名詞',
  pl: '複数形',
  s3: '三人称単数現在',
  pls3: '複数形・三人称単数現在',
  pres: '現在形',
  comp: '比較級',
  sup: '最上級',
};
