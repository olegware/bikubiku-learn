# Biku Biku Learn — notes for Claude

English reader for Japanese students: hover a word for its Japanese meaning, double-click to save it, select text to comment. One instructor account manages classes, students and texts. Hosted on Cloudflare Pages + D1. The full specification and every design decision is in `SPEC.md`; deployment steps for the teacher are in `README.md`.

The person you are working with is the teacher. They are not a programmer: explain things in plain words, give one step at a time, and do the technical work yourself whenever you can.

## First-time setup (do this first if it has not been done)

This folder was built in a cloud session that could not reach GitHub, so the code may not be on GitHub yet.

1. Check the remote: `git remote -v` should show `https://github.com/olegware/bikubiku-learn.git`. If not, set it with `git remote add origin https://github.com/olegware/bikubiku-learn.git` (or `set-url`).
2. Check what is on GitHub: `git ls-remote origin`.
   - Nothing listed (empty repo): run `git push -u origin main`.
   - `main` already matches our `main`: nothing to do.
   - The repo has a different commit on `main` (e.g. GitHub's auto-created README): tell the teacher, and only with their OK run `git push -f -u origin main` (it replaces that README; our history is the real project).
3. If the push fails because git is not signed in: if the GitHub CLI is installed, run `gh auth login` and let the teacher finish the sign-in in their browser; otherwise let Git Credential Manager open its sign-in window. Never ask the teacher to paste a password or token into the chat.
4. Then `npm install` and `npm test` to confirm everything works on this computer (Node 20+ needed; 22 recommended).
5. Offer to walk the teacher through the Cloudflare setup in `README.md` → "Put it online" (4 steps: Pages project, D1 database bound as `DB`, three variables, sign in at `/login`). The teacher clicks in the Cloudflare dashboard; you explain each screen.

## Commands

```bash
npm install
cp .dev.vars.example .dev.vars   # local passwords (git-ignored); set INSTRUCTOR_PASSWORD
npm run dev                      # build + wrangler pages dev on http://localhost:8788 with a local D1
npm run seed                     # with dev running: one class, 3 students, sample text
npm run seed:demo                # with the "bikubiku-design" launch config (port 8797, throwaway logins): realistic demo data for screenshots
npm test                         # Vitest: unit tests + API tests on a local D1
npm run test:e2e                 # Playwright (desktop, iPhone, iPad sizes); needs `npx playwright install chromium`
npm run check                    # TypeScript (browser + server configs)
npm run dict                     # rebuild public/dict/ from pinned sources (downloads ~55 MB to .dict-cache/)
```

Every push to `main` redeploys on Cloudflare Pages (build `npm run build`, output `dist`).

## Layout

- `functions/api/[[route]].ts` → Hono app in `server/` (auth, student routes, admin routes, schema + auto-migration).
- `shared/` → text format parser and pin/comment anchoring, used by both server and browser. Offsets are into the *plain* text.
- `src/` → Preact app: `reader/` (popup, pins, comments, side panel), `admin/` (instructor area, English UI), `pages/` (student pages, incl. `ReadingEditor` for My readings), `dict/` (tokenizer, lemmatizer, lookup, shard loader), `ocr/` (photo scanning with Tesseract.js + text clean-up), `studentMode.ts` (instructor's student-view switch).
- `public/ocr/` → OCR engine copied from node_modules by `scripts/copy-ocr.mjs` on every build (git-ignored; `npm run build` does it).
- Students' own readings = normal `texts` rows + a `text_owners` row; admin queries exclude them with `NOT_PERSONAL` from `server/texts.ts`.
- `public/dict/` → generated dictionary (commit it after `npm run dict`). Licence CC BY-SA 4.0 because of JMdict/Octanove material.
- `scripts/` → dictionary build, seed, migration generator; `scripts/data/` hand-written phrase list and irregular verbs.
- `tests/` Vitest, `e2e/` Playwright.
- `docs/` → plans and notes with verified sources: `docs/plan-review-and-levels.md` (FSRS review and word/text levels, built; the CVLA text estimate is blocked) and `docs/design.md` (the look, the pictures and the writing; read it before changing the UI).
- `src/styles/` → base (colours, type, menus, buttons, page frame, bubbles, notes, cards), student, reader, teacher. `src/components/`: `Bi.tsx` (labels and phrase-aware line breaks), `LangSwitch.tsx`, `Headline.tsx` (the corrected worksheet on the login page), `RingCard.tsx`, `Pic.tsx` (every picture), `Status.tsx` (bubble, empty, error, page head), `Icon.tsx` (tab bar icons), `Nav.tsx` (logo, menus).
- `public/fonts/` → copied from node_modules by `scripts/copy-fonts.mjs` on every build (git-ignored), like `public/ocr/`.

## Rules

- The design must not look or read as if an AI made it (the teacher's strongest request, 2026-12-16). Follow `docs/design.md`: things from a student's desk, a friendly hamster (never one that is scared of English), what to keep out, and how to write Japanese and English. No boxes everywhere, number tiles, icon-per-label, gradients, emoji or sparkles; no dashes, arrows or dots gluing phrases together.
- Pictures come only from いらすとや, at most 20 different ones in the whole site (their terms); `src/components/Pic.tsx` is the list.
- Student pages have two languages (`src/lang.ts`, switch on the login page, in the top bar and in Settings). Japanese mode: headings, menu items and field labels add a small English label, buttons and hints have the English as a tooltip. English mode: everything is English except word meanings and what people wrote. Every student string needs both: in `src/i18n.ts`, or `tx(ja, en)` / `<Say>` for longer text, shown through `<L>`, `<J>` or `jp()` so Japanese lines break between phrases. The instructor area is English.
- Never put real passwords in code, docs or commits. They live in Cloudflare variables (`SHARED_PASSWORD`, `INSTRUCTOR_USERNAME`, `INSTRUCTOR_PASSWORD`) and in the git-ignored `.dev.vars` locally.
- No `wrangler.toml` at the root on purpose: Pages would then ignore the dashboard bindings.
- Schema changes: add a new entry to `MIGRATIONS` in `server/schema.ts` (idempotent SQL), then `npm run gen:migrations`. Never edit an existing migration.
- Mind the Cloudflare free tier: indexed queries only, `db.batch()` / `json_each` for bulk work, at most ~50 queries per request.
- Run `npm test` (and `npm run test:e2e` for UI changes) before committing; record notable decisions at the end of `SPEC.md`.
