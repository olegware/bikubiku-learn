import { L } from '../components/Bi';
import { TourDemo } from '../reader/Tour';
import { Level } from '../reader/EntryView';
import { EIKEN } from '../levels';

export function Help() {
  return (
    <main class="page help">
      <h1 class="page-title">
        <L k="help" />
      </h1>

      <section class="help-step">
        <h2>
          1. <span lang="ja">意味を見る</span> <span class="en">See the meaning</span>
        </h2>
        <TourDemo kind="hover" />
        <p lang="ja">
          単語にマウスを乗せると、日本語の意味・発音・レベルが出ます。スマホやタブレットでは単語をタップします。
          <br />
          「look up」のような熟語は、まとめて表示されます。スピーカーのボタンで発音を聞けます。
        </p>
        <p class="en">
          Point at a word (tap on a phone) to see its Japanese meaning, pronunciation and level. Phrases like “look up” are shown together.
        </p>
      </section>

      <section class="help-step">
        <h2>
          2. <span lang="ja">単語を保存する</span> <span class="en">Save a word</span>
        </h2>
        <TourDemo kind="pin" />
        <p lang="ja">
          単語をダブルクリック（スマホはダブルタップ）すると、右の「単語」に保存されます。保存した単語は黄色になります。
          「単語帳」ページでまとめて見たり、CSV で Quizlet や Anki に書き出したりできます。
        </p>
        <p class="en">Double-click (double-tap) a word to save it. See all saved words on the “My words” page and export them as CSV.</p>
      </section>

      <section class="help-step">
        <h2>
          3. <span lang="ja">コメントを書く</span> <span class="en">Write a comment</span>
        </h2>
        <TourDemo kind="comment" />
        <p lang="ja">
          文をドラッグして選ぶ（スマホは長押ししてから範囲を調整）と「コメント」ボタンが出ます。
          「わからない」「質問」「メモ」を選べます。「質問」は先生への質問です。コメントは先生も読めます。
        </p>
        <p class="en">
          Select a sentence (on a phone: long-press, then drag the handles) and press “Comment”. Choose “Don't understand”, “Question” (for your
          teacher) or “Note”. Your teacher can read your comments.
        </p>
      </section>

      <section class="help-step">
        <h2>
          <span lang="ja">復習する</span> <span class="en">Review your words</span>
        </h2>
        <p lang="ja">
          保存した単語は「復習」で練習できます。単語と例文を見て意味を思い出し、「答えを見る」を押します。思い出せなかったら「もう一度」、時間がかかったら「難しい」、思い出せたら「正解」、すぐ分かったら「簡単」。忘れそうなころにまた出てくるので、毎日少しずつ続けましょう（Anki と同じ FSRS という方法です）。
        </p>
        <p class="en">
          Practise your saved words in “Review”. Look at the word and sentence, remember the meaning, then press “Show answer”. Choose Again if you
          couldn’t remember, Hard if it took a while, Good if you remembered, Easy if you knew it at once. Words come back just before you would forget
          them (FSRS, the method Anki uses), so a few minutes every day is best.
        </p>
      </section>

      <section class="help-step">
        <h2>
          <span lang="ja">読みやすくする</span> <span class="en">Make reading easier</span>
        </h2>
        <p lang="ja">
          文章の上の「読みやすさ」ボタン（または「設定」）で、自分に合う読み方に変えられます：太字ガイド（単語の前半を太く）、すっきりした文字、文字と単語の間を広げる、読んでいる行に色をつける、画面の色（ライト・クリーム・ダーク）、読み上げの速さ。単語をタップしたときの「文を聞く」で、その文を読み上げます。合わないと思ったら、いつでも元に戻せます。
        </p>
        <p class="en">
          Use the “読みやすさ” button above a text (or Settings) to change how text looks: bold word starts, a clean font, wider letter and word spacing,
          a highlight on the line you are reading, background colour (light, cream, dark) and reading-aloud speed. In the word popup, “文を聞く” reads the
          whole sentence aloud. Try them and keep whatever helps.
        </p>
      </section>

      <section class="help-step">
        <h2>
          <span lang="ja">単語のレベル</span> <span class="en">Word levels</span>
        </h2>
        <p lang="ja">
          辞書の単語には CEFR のレベル（A1 がやさしく、C2 が難しい）がついています。英検との対応は文部科学省の対照表によるもので、その級の力がある人のレベルという意味です。共通テストは A1〜B1 の範囲で作られています。文章の上の「この文章の単語レベル」を開くと、難しめの単語の一覧が見られます。
        </p>
        <table class="table help-levels">
          <thead>
            <tr>
              <th>CEFR</th>
              <th lang="ja">英検（相当）</th>
              <th lang="ja">共通テスト</th>
            </tr>
          </thead>
          <tbody>
            {(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).map((l) => (
              <tr key={l}>
                <td>
                  <Level level={l} />
                </td>
                <td lang="ja">{EIKEN[l] ?? '—'}</td>
                <td lang="ja">{l === 'A1' || l === 'A2' || l === 'B1' ? '範囲内' : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p class="en">
          Every dictionary word has a CEFR level (A1 easiest, C2 hardest). The 英検 column follows the MEXT CEFR table: it is the level of people who hold
          that grade. The 共通テスト is set at A1–B1. Open “Word levels in this text” above a text to see its harder words. Sources: CEFR-J Wordlist (A1–B2),
          Octanove (C1–C2), MEXT (2018), 大学入試センター.
        </p>
      </section>

      <section class="help-step">
        <h2>
          <span lang="ja">自分の文章を読む</span> <span class="en">Read your own texts</span>
        </h2>
        <p lang="ja">
          ホームの「自分の文章」→「文章を追加」で、教科書やプリントのページを写真で読み取るか、文章を貼り付けます。読み取った文字はまちがえることがあるので、確認してから保存しましょう。保存した文章も、先生の文章と同じように辞書・単語の保存・コメントが使えます。
        </p>
        <p class="en">
          On Home, under “My readings”, press “Add a reading” to scan a textbook page with your camera or paste text. Scanning can make mistakes, so check the text
          before saving. Your own readings work just like your teacher’s texts: dictionary, saved words and comments.
        </p>
      </section>

      <section class="help-step">
        <h2>
          <span lang="ja">便利な機能</span> <span class="en">Tips</span>
        </h2>
        <ul lang="ja">
          <li>
            キーボードの <kbd>H</kbd> でホバー辞書の ON/OFF を切り替えられます。<kbd>Esc</kbd> で辞書を閉じます。
          </li>
          <li>「設定」で文字の大きさ・行間・ダークモード・発音（アメリカ／イギリス）を変えられます。</li>
          <li>文章は前回読んだ場所から再開します。</li>
          <li>オフラインのときに保存した単語やコメントは、つながったときに自動で保存されます。</li>
        </ul>
        <ul class="en">
          <li>Press H to turn the hover dictionary on or off, Esc to close it.</li>
          <li>Change text size, spacing, dark mode and voice in Settings.</li>
          <li>Texts reopen where you stopped reading. Words saved offline are sent when you reconnect.</li>
        </ul>
      </section>
    </main>
  );
}
