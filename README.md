# Biku Biku Learn

An English reader for Japanese students. Students open a text their teacher assigned and:

- **point at a word** (tap on a phone) to see its meaning in Japanese, with pronunciation, level and related Japanese words;
- **double-click a word** (double-tap) to save it to their word list;
- **select a sentence** to write a comment or a question for the teacher.

The teacher has one instructor account to create classes, add students, print login slips, upload texts and see reports.

It runs for free on Cloudflare Pages (a `something.pages.dev` address) with a Cloudflare D1 database.

---

## Put it online (Cloudflare Pages)

You need a free Cloudflare account and this code in a GitHub repository.

1. **Create the Pages project.**
   In the [Cloudflare dashboard](https://dash.cloudflare.com/) open **Workers & Pages** and select **Create application**.
   At the bottom of that page choose the link to **Pages** (it says *Get started* or *Continue to Pages*), then **Import an existing Git repository → GitHub**.
   Pick this repository and select **Begin setup**. Set:
   - Production branch: `main`
   - Framework preset: *None*
   - Build command: `npm run build`
   - Build output directory: `dist`

   Select **Save and Deploy**. (Cloudflare may suggest "Workers" instead; for this app choose Pages, which gives the `pages.dev` address.)
   The first deploy works, but nobody can sign in until steps 2 and 3 are done.

2. **Create the database and connect it.**
   In the dashboard open **D1 SQL database** (under *Storage & databases*) and select **Create Database**. Name it `bikubiku-learn` and select **Create**.
   Then open **Workers & Pages →** your project **→ Settings → Bindings → Add → D1 database bindings**.
   Variable name: `DB` (exactly, in capitals). D1 database: `bikubiku-learn`. Save.
   You do not need to create any tables: the app does that by itself the first time it runs.

3. **Add the passwords.**
   In the project open **Settings → Variables and Secrets → Add** and add these three for *Production*:

   | Variable name | Value | Encrypt? |
   |---|---|---|
   | `SHARED_PASSWORD` | the password all students use (if missing: `EngToolTest`) | no |
   | `INSTRUCTOR_USERNAME` | your instructor username, e.g. `teacher` | no |
   | `INSTRUCTOR_PASSWORD` | a long password only you know | **yes — select Encrypt** |

   Then open **Deployments**, open the menu (**⋯**) on the latest deployment and choose **Retry deployment**, so the new settings are used.

4. **Sign in.**
   Open `https://<your-project>.pages.dev/login` and sign in with your instructor username and password. You will land on the instructor page.

From now on, every push to `main` on GitHub deploys a new version automatically (about one minute).

5. **Your own address (optional).**
   If you have a domain in the same Cloudflare account, open the project's **Custom domains** tab → **Set up a custom domain**, type an unused sub-address such as `learn.yourdomain.com`, then **Continue → Activate domain**. Cloudflare adds the DNS record itself; the address usually works within a few minutes.
   The `pages.dev` address keeps working, but each address has its own sign-in. Print login slips while signed in on the address you want students to use: the slips show the address you are on.

### Your first lesson

1. On **Classes & texts**, type a class name and click **Create class**.
2. On the class page, paste your students' names (one per line) into **Add many students**, or type a number to make "Student 01…" slots. Every student gets a username like `maple-river-38`. (Once a class has students, these forms open from the **Add students** button above the list.)
3. Click **Print login slips**. You get A4 pages with 10 slips each: site address, username, password, a QR code that opens the login page with the username filled in, and one line of Japanese instructions. Cut along the dashed lines.
4. Click **New text**, paste or upload a `.txt`/`.md` file, tick the class, choose **Published**, and save.
   Formatting: a blank line starts a new paragraph, `# ` makes a heading, `**bold**`, `*italic*`.
5. Click **Preview as student** to see what students see. Pins and comments you make there are private to you.

### The students' first 5 minutes

You don't need to explain much; the app shows students what to do:

- **Home** greets them and shows two things to do next: the text to read (or carry on with) and today's review. Below that, **はじめの一歩** (Getting started) lists four steps — open a text, save a word, write a comment, do a review — and ticks each one as they really do it. It disappears when all four are done (or they can close it; Settings can bring it back).
- **The first time they open a text**, a three-step picture tour shows the three gestures (point/tap for the meaning, double-click/double-tap to save, select to comment). On phones it says "tap" instead of "point".
- **Empty panels teach too**: the Words and Comments panels show a small picture of how to fill them.
- **On phones** the menu is a bar at the bottom of the screen (ホーム・復習・単語帳・コメント・設定), like other apps; Help and Log out are at the top right.

A good first lesson: let them sign in with the slip, open the text you assigned, save two or three words, write one わからない comment, then press **復習** on Home together.

### Student mode

Click **Student mode** at the top right of the instructor area to use the whole app exactly as a student does: Home, the reader, My words, My comments, My readings, Settings and Help. A thin bar at the top lets you choose which class's texts to show (or all classes) and has **Back to teacher view**. Words, comments and readings you add in student mode are yours alone and never appear in reports. Drafts are not shown, because students can't see them; use **Preview as student** in the text editor for those.

### Before the lesson, and replying to students

- **Replies.** In **Reports → Questions inbox** (it opens on the questions still waiting for a reply), on a student's page, or in **Show in the text**, press **Reply** under any comment. The student sees **先生の返信 / Teacher's reply** under their comment in the text and on **My comments**, a small number next to **コメント** in their menu until they have seen it, and the reader opens on the Comments tab. You see "seen" or "not seen yet" under each reply; editing a reply shows it to the student as new again.
- **Before the lesson** (top of each student's page; on a class with one student there is a **Before the lesson →** button). Everything the student did since your last lesson: their questions and わからない comments with the whole sentence, the words they saved (hardest first, with **Copy list** and **CSV**), and the texts they opened. Your private notes for the next lesson are saved there too. After the lesson press **Lesson done — start a new period**; the next summary starts from then (**Undo** if pressed by mistake). You can also look at the last 7 or 30 days, or everything.
- **For bigger classes**, **Reports** shows, for a text and class, the **sentences students found hard** (marked わからない or 質問), most students first, with what each student wrote — a ready list of what to go over in class.

### Review (復習) — built-in flashcards

Every word a student saves becomes a flashcard automatically (words saved before this feature were added too). **復習 / Review** in the menu, and **今日の復習** on Home, show today's cards:

- the front shows the word, a pronunciation button and the student's own sentence from the text; **答えを見る** shows the meaning and the full dictionary entry;
- four buttons like Anki — **もう一度 / 難しい / 正解 / 簡単** — each showing when the card will come back (for example 1分, 10分, 3日); on a computer Space and the keys 1–4 work;
- scheduling uses **FSRS-6**, the algorithm in current Anki, with Anki's default settings (90% target, learning steps of 1 and 10 minutes); the review day starts at 04:00 Japan time;
- students start with **10 new words a day** and up to 100 reviews (changeable in 設定); **もう覚えた** takes a word out of review (saving it again brings it back); removing a word from 単語帳 also removes its card, keeping its history.

In **Before the lesson** you see, for the period: how many cards the student answered and on how many days, how much they remembered of words they had already learned (Anki's "true retention"), how many cards are due, and the words they keep forgetting.

### Reading support (learning differences)

Each student can change how texts look and sound, from the **読みやすさ** button above any text or in 設定. Choices are saved per student and apply at once:

- **太字ガイド (bionic reading):** the first part of each word in bold. Offered because some students like it; note that a 2024 peer-reviewed study found no gain in reading speed or comprehension, so treat it as a preference.
- **Wider letter and word spacing:** shown to reduce reading errors for children with dyslexia (Zorzi et al., PNAS 2012; Hakvoort et al. 2017).
- **Font:** the standard serif font or a clean sans-serif (dyslexia organisations note there is no single best font, so it is a choice).
- **Reading guide:** a soft band on the line being read (follows the mouse; on phones, the last tapped word).
- **Background:** light, **cream** (off-white with dark navy text, suggested for visual stress) or dark.
- **Listening:** "文を聞く" in the word popup reads the whole sentence aloud; reading-aloud speed normal or slow.
- A fifth, larger text size; animations are reduced when the device asks for reduced motion.

### Word and text levels

- **Words:** the dictionary popup, review cards and teacher reports show each word's CEFR-J level; the popup and cards add the 英検 equivalent from MEXT's official CEFR table (A1 3級 · A2 準2級 · B1 2級 · B2 準1級 · C1 1級; it describes the level of learners holding that grade). Help has the table and sources.
- **Texts:** every text gets a *counted* (not estimated) word-level profile: the share of its running words at each level, the share inside the 共通テスト range (A1–B1, per 大学入試センター), and the list of words above B1 with meanings — words worth pre-teaching. Names and numbers are left out; inflections count as their base word. You see it live in the text editor; students see it folded above each text ("この文章の単語レベル", tap a word to find it); the texts list and students' Home show a short summary.
- An *estimated* overall level for a text (CVLA method) is not included: its exact published formulas couldn't be obtained (see `docs/plan-review-and-levels.md`).

### My readings (texts students add themselves)

On Home, students have a **自分の文章 / My readings** section with **文章を追加 / Add a reading**. They can:

- **scan photos** of a textbook page or handout (several pages at once). Each photo is shown first: they turn it the right way up if needed (phones often save photos of a page lying flat upside down or sideways) and draw a box around the text they want, so headings, page numbers or the facing page stay out. The text is read on their own phone or computer, the photo is never uploaded, and they check and fix the text before saving;
- **paste text**, or open a `.txt` file.

The student types the title themselves (for example 教科書 Unit 3 p.24); it is required.

A reading works like one of your texts: dictionary, saved words and comments. You can see each student's readings on their student page (**Own reading**, with **Open reading**), the **Own readings** count on the class page, and 質問 questions on them in the Questions inbox. Only the student can edit or delete a reading. Deleting a student also deletes their readings. Each student can keep up to 300 readings.

Scanning works best with one page per photo, good light, and the camera straight above the page. The first scan downloads the reading engine (about 7 MB) once; after that it is cached.

### Changing passwords

- **Shared student password:** change `SHARED_PASSWORD` in **Settings → Variables and Secrets**, then **Retry deployment**. Students use the new password from then on; reprint the slips (old slips show the old password). Students who are already signed in stay signed in.
- **Instructor password or username:** change `INSTRUCTOR_PASSWORD` / `INSTRUCTOR_USERNAME` the same way and redeploy. The shared student password can never open the instructor account.
- **One student lost their slip or someone else knows their username:** on the class page click **Manage → Issue new username**. The old username stops working at once; their words and comments are kept.

### Good to know

- **Free tier.** Cloudflare's free plan allows about 5 million database reads and 100,000 writes per day. A class of 40 reading every day uses a small part of that. If a daily limit is ever reached, students see a short message in Japanese and English and everything works again the next day.
- **Many failed logins.** After 10 wrong passwords from the same internet address in 10 minutes, that address waits 10 minutes. A whole school often shares one address, so if a class gets locked out while learning to sign in, add the variable `LOGIN_MAX_FAILURES` with a bigger number such as `50` and redeploy.
- **Disabling vs deleting.** *Disable* stops a student signing in but keeps their data. *Delete* removes their account, words, comments and reading progress; the confirmation tells you how many items will be lost.
- **Editing a text after students used it.** Pins and comments follow your edits. If you delete the words a comment was on, the comment is kept and shown to the student at the bottom of their panel as 外れたコメント (detached).
- **Comments.** Students only see their own comments and your replies to them. You see all of them: questions tagged 質問 appear in **Reports → Questions inbox**, and **Show in the text** opens the student's view of that spot, where you can also reply.

---

## Run it on your own computer

You need [Node.js 20 or newer](https://nodejs.org/) (22 recommended).

```bash
npm install
cp .dev.vars.example .dev.vars     # then edit .dev.vars and set INSTRUCTOR_PASSWORD
npm run dev                        # builds and starts http://localhost:8788 with a local D1 database
npm run seed                       # (in a second terminal) one class, 3 students, the sample text
```

`npm run seed` prints the three student usernames. Sign in at <http://localhost:8788/login>.

For screenshots or a demo with realistic data (a 1-on-1 class, a class of five, saved words, comments and a reply), start the separate test server `bikubiku-design` from `.claude/launch.json` (port 8797, its own database and made-up logins `design-teacher` / `design-teacher-pw`, students use `design-shared-pw`) and run `npm run seed:demo`.
The local database lives in `.wrangler/` — delete that folder to start from scratch.

For UI work with hot reload, keep `npm run dev` running and also run `npm run dev:ui` (Vite on port 5173, forwarding `/api` to 8788).

### Tests

```bash
npm test             # unit tests (tokenizer, lemmatizer on 200 words, phrases, anchoring) + API tests on a local D1
npm run test:e2e     # browser tests on desktop, iPhone and iPad sizes (needs: npx playwright install chromium)
npm run check        # TypeScript
```

The end-to-end tests start their own server on port 8799 with a separate throwaway database.
Phones and tablets are emulated in Chromium (touch events and mobile screen sizes). To also test real Safari, run `npx playwright install webkit` and change `browserName` in `playwright.config.ts` for the iPhone and iPad projects.

---

## The dictionary

The dictionary is a set of static files in `public/dict/` (about 520 small JSON files, ~9 MB, under 3 MB compressed). The browser downloads only the files it needs, keeps them in the browser cache, and looks words up without asking the server.

It is built from open data by `scripts/build-dictionary.mjs`:

| Source | Used for | Licence |
|---|---|---|
| [EJDict-hand](https://github.com/kujirahand/EJDict) | Japanese meanings (~47,000 headwords) | Public domain (CC0) |
| [JMdict](https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project) via [jmdict-simplified](https://github.com/scriptin/jmdict-simplified) | related Japanese words, some phrasal verbs | CC BY-SA 4.0 |
| [CMU Pronouncing Dictionary](https://github.com/cmusphinx/cmudict) | pronunciation (converted to IPA) | BSD-style |
| [CEFR-J Wordlist 1.5 + Octanove C1/C2](https://github.com/openlanguageprofiles/olp-en-cefrj) | level badges A1–C2 | free with citation / CC BY-SA 4.0 |
| [WordNet 3.0](https://wordnet.princeton.edu/) (npm `wndb-with-exceptions`) | irregular forms, parts of speech | WordNet licence |
| `scripts/data/phrases-ja.tsv`, `scripts/data/irregular-verbs.tsv` | phrasal verbs like "look up"; past vs past participle | CC0 (written for this app) |

Because the files include JMdict and Octanove material, the generated files are shared under CC BY-SA 4.0. The in-app **クレジット / Credits** page lists every source and the required citations.

### Rebuilding it

The generated files are committed, so normal deploys never download anything. To rebuild (for example after changing the phrase list):

```bash
npm run dict
```

This downloads the pinned versions listed in `scripts/dict-sources.json` into `.dict-cache/` (about 55 MB, git-ignored), checks their SHA-256 checksums, and rewrites `public/dict/`. Commit the result.

- **Add or fix a phrase:** edit `scripts/data/phrases-ja.tsv` (phrase, `pv` or `h`, meanings separated by ` / `, core meaning in 『』), then `npm run dict`.
- **Update a source:** change its commit, version or tag in `scripts/dict-sources.json`, then run `npm run dict -- --update-hashes` once to record the new checksums.
- Behind a corporate proxy, Node needs `NODE_USE_ENV_PROXY=1` (Node 22.21+) to use `HTTPS_PROXY`.

---

## How it is built

- **Front end:** Vite + TypeScript + Preact, built to `dist/`. Student pages are Japanese first with small English labels; all student strings are in `src/i18n.ts`. The instructor area (`/admin`) is in English.
- **API:** one Cloudflare Pages Function, `functions/api/[[route]].ts`, running a [Hono](https://hono.dev/) app (`server/`). `public/_routes.json` sends only `/api/*` to it, so static files never start the function.
- **Database:** D1 bound as `DB`. `server/schema.ts` is the schema; the API applies new migrations on the first request after a deploy (`schema_version` table). The same SQL is in `migrations/` (regenerate with `npm run gen:migrations`) if you prefer `wrangler d1 migrations apply`.
- **No `wrangler.toml`** on purpose: Cloudflare would then take bindings from the file instead of the dashboard. Local development passes the database on the command line (see `npm run dev`).
- **Sessions:** a random token in an HttpOnly, Secure, SameSite=Lax cookie (30 days); the database stores only its SHA-256 hash. State-changing requests must be JSON and come from the site's own origin.
- **Positions of pins and comments** are character offsets plus the quoted text and 32 characters of context on each side (W3C Web Annotation TextQuote + TextPosition), so they can be found again after the teacher edits a text (`shared/anchor.ts`).
- **Photo scanning** uses [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0) in the browser. `scripts/copy-ocr.mjs` copies its worker, WebAssembly engine and English model into `public/ocr/` before every build, so the site serves them itself (no CDN). `src/ocr/clean.ts` joins the printed lines back into paragraphs.

```
functions/api/[[route]].ts   Pages Function entry
server/                      Hono API: auth, student routes, admin routes, schema
shared/                      text format parser and anchoring (used by server and browser)
src/                         Preact app: reader/, admin/, pages/, dict/ (lookup library)
public/dict/                 generated dictionary
public/ocr/                  photo-to-text engine, copied from node_modules at build time (git-ignored)
scripts/                     dictionary build, OCR copy, seed, migrations
tests/                       Vitest unit + API tests       e2e/  Playwright tests
```

Design decisions made while building are listed at the end of [SPEC.md](SPEC.md).

---

## Roadmap (not built yet)

- An estimated level for a whole text (CVLA); blocked because the method's papers are copy-protected (see `docs/plan-review-and-levels.md`, B3). The counted word levels are built.
- Review: Japanese → English cards as an option; class-wide review summary; fitting FSRS parameters per student once enough reviews exist.
- A live "stuck words" screen for the projector (needs look-ups to be recorded, not only saved words).
- Optional sentence translation per text.
- Read-aloud with word highlighting, or teacher-recorded audio.
- Per-student passwords (the `users.password_hash` column is already there).
