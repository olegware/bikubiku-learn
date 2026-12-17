# Biku Biku Learn

A website where Japanese students read English texts from their teacher.

- Point at a word (or tap it on a phone) to see what it means in Japanese and hear how it sounds.
- Double-click a word to save it. Saved words come back as flashcards.
- Select a sentence to write a comment, or ask the teacher about it. The teacher writes back in red pen.

びくびく is how you say "nervous" in Japanese. The site is for students who feel that way about English.

It runs for free on Cloudflare Pages with a D1 database.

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
   | `INSTRUCTOR_PASSWORD` | a long password only you know | **yes, select Encrypt** |

   Then open **Deployments**, open the menu (**⋯**) on the latest deployment and choose **Retry deployment**, so the new settings are used.

4. **Sign in.**
   Open `https://<your-project>.pages.dev/login` and sign in with your instructor username and password. You will land on the instructor page.

From now on, every push to `main` on GitHub deploys a new version automatically (about one minute).

5. **Your own address (optional).**
   If you have a domain in the same Cloudflare account, open the project's **Custom domains** tab → **Set up a custom domain**, type an unused sub-address such as `learn.yourdomain.com`, then **Continue → Activate domain**. Cloudflare adds the DNS record itself; the address usually works within a few minutes.
   The `pages.dev` address keeps working, but each address has its own sign-in. Print login slips while signed in on the address you want students to use: the slips show the address you are on.

### Your first lesson

1. On **Classes and texts**, type a class name and click **Create class**. One student is fine.
2. Paste your students' names into **Add many students**, one per line. If you don't have names yet, type a number and you get Student 01, Student 02 and so on. Every student gets a username like `maple-river-38`. Once a class has students, these boxes open from **Add students**.
3. Click **Print login slips**. You get ten slips to an A4 page, each with the address, a username, the password and a QR code that fills in the username. Cut along the dotted lines.
4. Click **New text**, paste your text or open a `.txt` or `.md` file, tick the class, choose **Published** and save. Leave a blank line between paragraphs. `# ` makes a heading, `**bold**` and `*italic*` work too.
5. Click **See it as a student** to check it. Anything you save or write there stays private.

### The students' first five minutes

On Home, a hamster tells students what to do next.

The site is in Japanese with small English labels. Students who want it all in English can switch on the login page, in the top bar, or in 設定 (Settings). Their account remembers it. Word meanings stay in Japanese.

- **まずはこの4つ** is a sticky note on Home with four things to try: open a text, save a word, write a comment, do a review. Each one gets a red tick when the student has really done it. The note goes away when all four are done. Students can also close it, and bring it back from 設定.
- The first time they open a text, three short cards show how to look up a word, save it and write a comment.
- On phones and tablets the menu is at the bottom of the screen.

For a first lesson, let them log in with the slip, open your text, save two or three words, write one わからない comment, then go back to ホーム and press **復習する** together.

### Student mode

**Student mode**, at the top right of your pages, shows you the site as a student sees it. Pick one class or all of them in the yellow bar, and press **Back to teacher view** when you are done. Words and comments you add there are yours alone and never show up in reports. Drafts don't appear, because students can't see them either.

### Replying, and getting ready for a lesson

- **Replying.** When students have questions for you, your front page says so. You can reply there, on a student's page, or in the text itself. The student sees your reply in red pen under their comment, the hamster tells them about it, and you can see when they have read it.
- **Before the lesson** is at the top of each student's page. It shows what they did since your last lesson: their questions and わからない comments with the whole sentence, the words they saved (hardest first), the texts they opened and how their flashcards are going. There is a box for your own notes, which only you can see. After the lesson, press **Lesson done** and it starts again from zero. A class with one student has a link to this page on your front page.
- **Reports** is for bigger classes. Choose a text and a class to see the words they saved most, who hasn't opened it yet, and the sentences they found hard.

### 復習 (flashcards)

Every word a student saves becomes a flashcard. The front has the word and the sentence they found it in. They lift the red sheet to see the answer, then pick one of four hamsters: もう一度, 難しい, 正解 or 簡単. On a computer, Space lifts the sheet and the keys 1 to 4 answer.

The timing comes from FSRS-6, the method used in Anki, with Anki's normal settings. Students get 10 new words a day and at most 100 reviews, and can change both in 設定. A new day starts at 4 in the morning, Japan time. Each day they review puts a sunflower seed in that week's row on Home.

In 単語帳, **赤シートで意味をかくす** covers the meanings so students can test themselves.

### Reading support

Students can change how a text looks from **読みやすさ** above it, or in 設定. Each student's choices are remembered.

- **Wider spacing between letters and words.** This has been shown to cut reading errors for children with dyslexia (Zorzi et al., PNAS 2012; Hakvoort et al. 2017).
- **Bold word starts (bionic reading).** Some students like it. A 2024 study found that it does not make reading faster or easier to understand, so treat it as a matter of taste.
- **A plain font**, a **coloured band** on the line being read, and **cream or dark colours**.
- **文を聞く** in the word popup reads the whole sentence aloud, at normal or slow speed.

### Word levels

Every word shows its CEFR level and roughly which 英検 grade that is, following the 文部科学省 table (A1 is 3級, A2 準2級, B1 2級, B2 準1級, C1 1級). 使い方 explains this to students.

For every text you see how many of its words are between A1 and B1, the range the 共通テスト is set at, and a list of the harder ones with their meanings. Students can open the same list above the text. Names and numbers are not counted.

There is no single "level" for a whole text. The published method for that (CVLA) is not available to us; see `docs/plan-review-and-levels.md`.

### Texts students add themselves

With **英文を追加** on Home, students can photograph a page from a textbook or handout, turn it the right way up, draw around the part they want and read it here with the dictionary. The photo is read on their own phone and never sent anywhere. They can also paste text or open a `.txt` file. It sometimes misreads letters, so they check the text before saving.

You can read the texts they add on their student page, and the site tells them so. These texts stay out of your own list and out of reports. Clean printed text works best. The first scan downloads about 7 MB, once. Each student can keep up to 300 texts.

### Changing passwords

- **The students' shared password:** change `SHARED_PASSWORD` in **Settings > Variables and Secrets**, then **Retry deployment**. Print new slips afterwards. Students who are already logged in stay logged in.
- **Your password:** change `INSTRUCTOR_PASSWORD` the same way. The students' password never opens your pages.
- **One student's own password:** on the class page click **Manage**, type a password (6 characters or more) and click **Set password**. The shared password stops working for that student. Nobody can look the password up later, so tell the student; if it is forgotten, set a new one or click **Use the shared password**.
- **A student lost their slip, or someone else knows their username:** on the class page click **Manage**, then **New username**. The old one stops working straight away. Their words and comments stay.

### Good to know

- Students see only their own comments and your replies. You see all of them.
- If you change a text after students have used it, their words and comments move with your changes. If you delete the words around one, the student still finds it in a list at the side.
- **Disable** stops a student from logging in and keeps everything. **Delete** removes their words, comments and texts for good, and tells you how much first.
- After ten wrong passwords from one internet connection in ten minutes, that connection has to wait ten minutes. A school often shares one connection. If a class gets locked out, add a variable `LOGIN_MAX_FAILURES` with a bigger number such as `50` and redeploy.
- Cloudflare's free plan is far more than a few classes need. If the daily limit is ever reached, a message says so and everything works again the next day (at 9:00 in the morning, Japan time).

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
The local database lives in `.wrangler/`. Delete that folder to start from scratch.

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
public/fonts/                Zen Maru Gothic and Klee One, copied from node_modules at build time (git-ignored)
public/illust/               illustrations from いらすとや (see below)
scripts/                     dictionary build, OCR and font copy, seed, migrations
tests/                       Vitest unit + API tests       e2e/  Playwright tests
```

The look and the writing are described in [docs/design.md](docs/design.md). Other decisions are at the end of [SPEC.md](SPEC.md).

The pictures are by [いらすとや](https://www.irasutoya.com/) and are used under its [terms](https://www.irasutoya.com/p/terms.html). They are not covered by this project's licence. If you want to use them, get them from the original site.

---

## Roadmap (not built yet)

- An estimated level for a whole text (CVLA); blocked because the method's papers are copy-protected (see `docs/plan-review-and-levels.md`, B3). The counted word levels are built.
- Review: Japanese → English cards as an option; class-wide review summary; fitting FSRS parameters per student once enough reviews exist.
- A live "stuck words" screen for the projector (needs look-ups to be recorded, not only saved words).
- Optional sentence translation per text.
- Read-aloud with word highlighting, or teacher-recorded audio.
