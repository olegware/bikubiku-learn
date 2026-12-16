import type { ComponentChildren } from 'preact';
import { jp, L, Say } from '../components/Bi';
import { tx, english } from '../lang';
import { Pic } from '../components/Pic';
import { PageHead } from '../components/Status';
import { isTouch } from '../device';
import { eikenGrade } from '../levels';
import { Level } from '../reader/EntryView';
import { TourDemo } from '../reader/Tour';

function Part({ ja, en, children }: { ja: string; en: string; children: ComponentChildren }) {
  return (
    <section class="help-part">
      <h2>
        {english() ? (
          en
        ) : (
          <span class="bi bi-inline">
            <span lang="ja">{jp(ja)}</span> <span class="en">{en}</span>
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}

function P({ ja, en }: { ja: string; en: string }) {
  if (english()) return <p>{en}</p>;
  return (
    <>
      <p lang="ja">{jp(ja)}</p>
      <p class="en">{en}</p>
    </>
  );
}

export function Help() {
  const touch = isTouch();
  return (
    <main class="help">
      <PageHead pic="dog">
        <L k="help" inline />
      </PageHead>
      <div class="page">
        <Part ja="単語の意味を見る" en="Look up a word">
          <TourDemo kind="hover" />
          <P
            ja={
              touch
                ? '英文の中の単語をタップすると、意味と発音が出ます。look up のような熟語は、まとめて出てきます。「文を聞く」を押すと、その文を読み上げます。'
                : '英文の中の単語にマウスを合わせると、意味と発音が出ます。look up のような熟語は、まとめて出てきます。「文を聞く」を押すと、その文を読み上げます。'
            }
            en="Point at a word (tap it on a phone) to see what it means and how to say it. Phrases such as “look up” come up together. “Hear the sentence” reads the whole sentence aloud."
          />
        </Part>

        <Part ja="単語を保存する" en="Save a word">
          <TourDemo kind="pin" />
          <P
            ja={
              touch
                ? '覚えたい単語はダブルタップで保存します。保存した単語には黄色い印がつき、「単語帳」に入ります。'
                : '覚えたい単語はダブルクリックで保存します。保存した単語には黄色い印がつき、「単語帳」に入ります。'
            }
            en="Double-click (or double-tap) a word you want to learn. It is marked in yellow and goes into Words."
          />
        </Part>

        <Part ja="コメントを書く" en="Write a comment">
          <TourDemo kind="comment" />
          <P
            ja={
              touch
                ? 'わからない文を長押しして選ぶと「コメント」ボタンが出ます。「先生に質問」を選ぶと、先生が返事を書いてくれます。コメントは先生も読めます。'
                : 'わからない文をなぞって選ぶと「コメント」ボタンが出ます。「先生に質問」を選ぶと、先生が返事を書いてくれます。コメントは先生も読めます。'
            }
            en="Select a sentence (long-press on a phone) and press “Comment”. Choose “Ask the teacher” if you want an answer. Your teacher can read all your comments."
          />
        </Part>

        <Part ja="保存した単語を復習する" en="Review your words">
          <div class="help-with-pic">
            <div>
              <P
                ja="保存した単語は、単語カードになって「復習」に出てきます。意味を思い出してから赤いシートをめくり、どのくらい覚えていたかを選んでください。忘れかけたころに、また同じカードが出てきます。1日数分でだいじょうぶです。"
                en="Saved words turn into flashcards. Try to remember the meaning, lift the red sheet, then choose how well you knew it. The card comes back when you are about to forget it. A few minutes a day is enough."
              />
            </div>
            <Pic name="rabbit" h={150} lazy />
          </div>
        </Part>

        <Part ja="自分の教科書やプリントを読む" en="Read your own books and handouts">
          <div class="help-with-pic">
            <div>
              <P
                ja="ホームの「英文を追加」から、ページを写真に撮って読み取れます。文字を間違えることもあるので、保存する前に見直してください。"
                en="Press “Add a text” on Home and take a photo of the page. It sometimes misreads letters, so check the text before you save it."
              />
            </div>
            <Pic name="scan" h={150} lazy />
          </div>
        </Part>

        <Part ja="読みにくいとき" en="If the text is hard to read">
          <P
            ja="英文の上の「読みやすさ」で、文字の大きさや形、文字の間、画面の色を変えられます。読んでいる行に色をつけたり、単語のはじめを太くしたりもできます。いろいろ試して、自分に合うものを選んでください。"
            en="Press “Reading support” above a text to change the size and shape of the letters, the spacing and the colours. You can also highlight the line you are on, or bold the start of each word. Try a few and keep what suits you."
          />
        </Part>

        <Part ja="単語のレベル" en="Word levels">
          <P
            ja="A1がいちばんやさしく、C2がいちばん難しいレベルです。共通テストの英語は、A1からB1くらいの問題が出ます。"
            en="A1 words are the easiest and C2 the hardest. The Common Test is set at about A1 to B1."
          />
          <table class="help-levels">
            <thead>
              <tr>
                <th>{tx('レベル', 'Level')}</th>
                <th>{tx('英検のめやす', 'Eiken, roughly')}</th>
                <th>{tx('共通テスト', 'Common Test')}</th>
              </tr>
            </thead>
            <tbody>
              {(['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const).map((l) => (
                <tr key={l}>
                  <td>
                    <Level level={l} />
                  </td>
                  <td>{eikenGrade(l)}</td>
                  <td>{l === 'A1' || l === 'A2' || l === 'B1' ? '○' : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p class="fine">
            <Say
              ja="単語のレベルはCEFR-J単語リストとOctanove、英検との対応は文部科学省の対照表、共通テストの範囲は大学入試センターの資料をもとにしています。"
              en="Word levels come from the CEFR-J Wordlist and Octanove, the Eiken grades from the Ministry of Education (MEXT), and the Common Test range from the National Center for University Entrance Examinations."
            />
          </p>
        </Part>

        <Part ja="そのほか" en="Good to know">
          <ul class="help-list">
            <li>
              <Say ja="前に読んだところから、つづきを読めます。" en="A text opens where you stopped reading." />
            </li>
            <li>
              <Say
                ja="インターネットが切れても、保存した単語やコメントはあとで自動的に送られます。"
                en="If the internet drops, your words and comments are kept and sent later."
              />
            </li>
            {!touch && (
              <li>
                <Say ja="Hキーで辞書のオンとオフを切り替えられます。" en="Press H to turn the dictionary on or off." />
              </li>
            )}
          </ul>
        </Part>
        <p class="fine">
          <a href="/credits">{tx('このサイトで使っている辞書とイラスト', 'Dictionaries and pictures used on this site')}</a>
        </p>
      </div>
    </main>
  );
}
