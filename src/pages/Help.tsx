import { L } from '../components/Bi';
import { TourDemo } from '../reader/Tour';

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
