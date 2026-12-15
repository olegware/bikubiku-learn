# Design notes

Written 2026-12-15 for the design pass. The teacher asked for a site that still
feels simple, but looks good when shown in an interview, makes students want to
study, and can be learned in the first 5–10 minutes of a first lesson.

## Rules (unchanged, from CLAUDE.md)

- Plain and clean: no gradients, emoji, sparkle icons or decorative effects.
- One accent colour (blue). Level colours (A green → C orange) and comment tag
  colours carry information, so they are allowed.
- The dark dictionary popup is the only styled card. Other blocks are flat
  white surfaces with a 1px border, no shadows (shadows only on things that
  float over the text: popup, comment box, menus).
- Student text is Japanese first with a small English label.

## Look

- **Canvas and surfaces.** Pages sit on a soft grey canvas (`--canvas`); content
  blocks are white surfaces (`--bg`) with a 1px border and 12px corners
  (`.surface`). The reader stays plain white so the text is the only thing on
  the page.
- **Type.** System UI font for the interface at 16px; Georgia (or the chosen
  sans-serif) for English reading text. Page titles 24px, section titles 18px.
- **Icons.** A small set of plain line icons (`src/components/Icon.tsx`, 24px
  grid, 1.8px stroke, `currentColor`) next to navigation items and main
  buttons, so younger students can find things without reading every label.
  Only functional icons; never decoration.
- **Touch.** Buttons are at least 40px tall (44px on phones).

## Finding your way (learnable in one lesson)

- **Phones:** a bottom tab bar (ホーム・復習・単語帳・コメント・設定), like
  the apps students already use. Hidden while reading, where the words panel
  sits at the bottom instead.
- **Home answers "what do I do now?"**: a greeting, then *Next* tiles —
  continue the text you were reading (or open your first one) and today's
  review — then the text lists.
- **Getting started** (はじめの一歩): a four-step checklist on Home for new
  students — open a text, save a word, write a comment, do a review. Each step
  ticks itself from real data; the box disappears once all four are done (or
  when the student closes it).
- **Empty states teach the gesture**: the empty Words panel in the reader shows
  the double-click picture, the empty Comments panel shows the select-and-
  comment picture.

## Instructor area

- Dashboard opens with four numbers (classes, students, texts, questions
  waiting) and, for 1-on-1 classes, a direct link to that student's
  *Before the lesson* page.
- Class pages show the student list first; the "add students" forms open from
  a button once the class has students.
