# Design notes

Rewritten 2026-12-16. The first version (grey page, white boxes, line icons,
number tiles) looked machine-made. The teacher asked for いらすとや pictures,
something school kids of any age find cute, and no "AI look" in the design or
the writing. Read this before changing the interface.

## The idea

びくびく is the sound of being nervous, and the site is where that stops. The
login page says so on a worksheet: the printed line 「英語、こわい」 has its い
crossed out and くない written in with red pen. (In English, "English is
scary." gets a red n't.) The first version had a shivering hamster saying
「英語、こわい…」 there. The teacher rejected it: it showed the fear and not the way
out of it, so don't bring it back.

Inside, a friendly hamster reads along with the student. Around it are things
from a Japanese student's desk, each used where it means something:

| Thing | Where |
| --- | --- |
| Ring flashcards (単語カード) | Today's review on Home, and the review card (`.ring-card`) |
| Red sheet (赤シート) | Covers the answer in review, and the meanings in 単語帳 |
| Red pen | The correction on the login page, the teacher's replies, the answer on a flashcard, the ticks on the sticky note |
| Marker pen | Saved words, 未読, the page you are on in the menu, today's weekday |
| Sticky note | The teacher's note on a text, まずはこの4つ |
| Ruled notebook with a red line | 単語帳 |
| Sunflower seeds | One for each day reviewed this week |
| Rubber stamp (たいへんよくできました) | The end of a review |

The logo does the same thing: the letters of "Biku Biku" shiver and "Learn"
stands straight.

## The hamster's moods

- Normal: there is something to do, the introduction
- Happy: a new student's Home, the teacher replied, a text or a review is finished
- Asleep: today's review is done
- In trouble: errors, wrong password, page not found

It is never scared of English. The login page has the four animals studying
and no hamster.

The four answer buttons in review use the same faces, so young students can
answer without reading. Only the hamster speaks casually, and only in bubbles.

## Pictures

- All from いらすとや (<https://www.irasutoya.com/p/terms.html>). The terms allow
  free use, also commercial, up to **20 different pictures per product**. Each
  expression counts as one. We use **12**: five hamsters, bear, cat, rabbit, dog,
  seed, stamp, girl scanning a book. Crops of the same picture don't add to it.
- They may be cropped and edited, but not made unrecognisable, and never
  offered as material in themselves. No trademark may be claimed on them.
  Credit is not required; we give it on /credits.
- `src/components/Pic.tsx` is the full list. Files are in `public/illust/`
  (WebP, trimmed to the edge of the drawing). The gold sparkles were taken off
  the happy hamster.
- Animals always stand on something: the wooden edge (`--shelf`) under the sky
  strip, or the top of a card. Never floating, never as a background.
- One picture per page is enough. The reader has none until the text ends.

## Look

- The worksheet headline is an SVG (`src/components/Headline.tsx`, letters in
  `headlineLetters.ts`): printed letters are Zen Maru outlines, the red ones are
  drawn by hand as strokes that swell and thin out like a marker. It writes
  itself once when the page opens, and stays still for people who ask for less
  motion.
- The ring card (`RingCard.tsx`): the ring goes through the hole, behind the
  card on one side and in front on the other. The red sheet lies straight, in
  line with the text, with one corner peeling. Nothing sticks out of the card.
- Order on the review card: word, sentence, red sheet or answer, the four
  faces, then the dictionary entry. The faces must be on screen without
  scrolling on a phone.
- Comment tags: わからない orange, 先生に質問 blue, メモ green. Red stays the
  teacher's.
- Tab bar icons: 復習 is two arrows going round, 設定 is a gear. An icon has to be
  recognisable without its label.
- Student pages use dotted lines, teacher tables use thin solid ones (dots
  don't join up between table cells).
- Sky blue, wood, white paper, ink brown. One colour for buttons and links
  (`--accent`). Red pen and marker yellow only for what the table says.
- Page content sits straight on the page. Lists are separated by dotted lines,
  not put in boxes.
- Zen Maru Gothic for the interface, Klee One for the teacher's handwriting,
  Georgia (or the plain font) for English texts. Self-hosted, see
  `scripts/copy-fonts.mjs`.
- Dark and cream themes have their own version of every colour in
  `src/styles/base.css`.

## Keep out

- Grey or beige pages full of white rounded boxes with thin borders
- Number tiles, icon tiles, rows of three features, badges on everything
- A coloured strip down the side or along the top of a box
- Serif headlines, gradients, glows, sparkles, emoji
- An icon next to every label. Icons are only in the phone tab bar, back, close and the speaker
- Greetings with the student's name and the date
- In text: dashes, arrows and dots to glue phrases together, brackets that
  explain the label before them, "X, not Y", three of everything

## Writing

- Say it the way a teacher would say it to a student. Two short sentences beat one long one.
- Japanese in です・ます, plain words, hiragana where kids read it more easily.
  英文 for a text to read (文章 sounds like something you wrote).
- In Japanese mode, headings, menu items and field labels have a small English
  label. Buttons and hints are Japanese only, with the English as a tooltip.
- In English mode everything the site says is English. Only word meanings and
  what people wrote (the teacher's notes, comments) stay as they are. Every new
  text needs both languages: `src/i18n.ts`, or `tx(ja, en)` from `src/lang.ts`.
- Teacher pages are in English: "saved words", not "pins".
- Japanese must break between phrases. Use `<L>`, `<J>` or `jp()` from
  `src/components/Bi.tsx`, never a bare string in a paragraph.

## Checking

Look at 320, 390, 834 and 1280 px wide, in all three themes and both
languages. Open every screen at its real size, one at a time, and look at the
main features first. Small overview pictures hide mistakes: a red sheet that
stuck out of its card went live that way. Nothing may scroll sideways and no
line may end with one or two stray characters.
