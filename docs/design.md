# Design notes

Rewritten 2026-12-16. The first version (grey page, white boxes, line icons,
number tiles) looked machine-made. The teacher asked for いらすとや pictures,
something school kids of any age find cute, and no "AI look" in the design or
the writing. Read this before changing the interface.

## The idea

びくびく is the sound of being nervous. A hamster is scared of English. It
cheers up as the student gets going. Around it are things from a Japanese
student's desk, each used where it means something:

| Thing | Where |
| --- | --- |
| Ring flashcards (単語カード) | Today's review on Home, and the review card (`.ring-card`) |
| Red sheet (赤シート) | Covers the answer in review, and the meanings in 単語帳 |
| Red pen | The teacher's replies, the answer on a flashcard, the ticks on the sticky note |
| Marker pen | Saved words, 未読, the page you are on in the menu, today's weekday |
| Sticky note | The teacher's note on a text, まずはこの4つ |
| Ruled notebook with a red line | 単語帳 |
| Sunflower seeds | One for each day reviewed this week |
| Rubber stamp (たいへんよくできました) | The end of a review |

The logo does the same thing: the letters of "Biku Biku" shiver and "Learn"
stands straight.

## The hamster's moods

- Scared: login page, Home before the first text, first card of the introduction
- Normal: there is something to do
- Happy: the teacher replied, a text or a review is finished, the login form is filled in
- Asleep: today's review is done
- In trouble: errors, wrong password, page not found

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
- Headings, menu items and field labels have a small English label. Buttons and
  hints are Japanese only, with the English as a tooltip.
- Teacher pages are in English: "saved words", not "pins".
- Japanese must break between phrases. Use `<L>`, `<J>` or `jp()` from
  `src/components/Bi.tsx`, never a bare string in a paragraph.

## Checking

Look at 320, 390, 834 and 1280 px wide, in all three themes. Nothing may
scroll sideways and no line may end with one or two stray characters.
