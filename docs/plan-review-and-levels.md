# Plan: built-in word review (復習) and accurate difficulty levels

Written 2026-12-06 after the teacher asked for (1) a built-in, Anki-quality spaced-repetition review of saved words, because their students (mostly middle and high school, some elementary, many preparing for 大学受験) won't know Anki, and (2) difficulty levels for words and texts that are **accurate, not guessed**. After both are done comes a design pass (see the end).

Everything under "Verified facts" was checked against the sources listed. Anything not verified is marked **to verify** and must be checked before it is built.

---

## Verified facts

| # | Fact | Source |
|---|---|---|
| 1 | Anki's modern scheduler is **FSRS**; FSRS-6 is used from Anki 25.05. 0.90 desired retention is the recommended starting point. | [FSRS4Anki docs](https://docsearch.algolia.com/mcp/docs/repo/open-spaced-repetition/fsrs4anki), [Anki forum: FSRS 6](https://forums.ankiweb.net/t/fsrs-6-seeing-cards-too-often/60745), [Anki deck options](https://docs.ankiweb.net/deck-options.html?highlight=fsrs) |
| 2 | **ts-fsrs 5.4.2** (npm) implements FSRS v6, is MIT-licensed, has no runtime dependencies and supports Node ≥ 20 (ts-fsrs 6.x needs Node ≥ 24, which Cloudflare's build image and our `.node-version` 22 don't give us). Defaults: `request_retention 0.9`, `learning_steps ['1m','10m']`, `relearning_steps ['10m']`, fuzz on. | `npm view ts-fsrs`, [README 5.4.1](https://cdn.jsdelivr.net/npm/ts-fsrs@5.4.1/README.md), [npm](https://npmjs.com/package/ts-fsrs) |
| 3 | MEXT's official CEFR table (平成30年3月, still the reference): **A1 ≈ 英検3級, A2 ≈ 準2級, B1 ≈ 2級, B2 ≈ 準1級, C1 ≈ 1級**. These match *test-taker ability*, not individual words. | [MEXT 外国語教育 資料](https://www.mext.go.jp/a_menu/kokusai/gaikokugo/index_00006.htm), [MEXT 資料 (CEFR B2 英検準1級等 …)](https://www.mext.go.jp/content/20250924-mxt_kyoiku01-000044934_16.pdf) |
| 4 | 英検 **準2級プラス** (new in 2025, between 準2級 and 2級) is **not** in the MEXT table; secondary sources only say "around A2". → We do not use it in labels until an official correspondence exists. | [旺文社 新CEFR対照表](https://eic.obunsha.co.jp/file/exam_info/2025/0331_2.pdf), [toraiz](https://toraiz.jp/english-times/success/17015) |
| 5 | **共通テスト 英語** (from 令和7年度) sets texts, vocabulary and tasks at **CEFR A1–B1**. | 大学入試センター 問題作成方針, quoted in [Benesse](https://gt.benesse.co.jp/com/pdf/pg/info/230704/eng.pdf) — **to verify** against the original on dnc.ac.jp |
| 6 | MEXT targets (第4期教育振興基本計画): 中学卒業 **A1以上**, 高校卒業 **A2以上** (60% of students), 高校卒業 **B1以上** for 30%. | [MEXT 教育振興基本計画](https://www.mext.go.jp/a_menu/keikaku/index.htm), [MEXT 資料](https://www.mext.go.jp/content/20230516-mxt_kyoiku01-00029835_1.pdf) |
| 7 | Our dictionary's word levels come from the **CEFR-J Wordlist 1.5** (A1–B2, Tono) and **Octanove C1/C2**. Headwords per level: A1 1,064 · A2 1,229 · B1 2,077 · B2 2,286 · C1 759 · C2 697 (8,112 levelled). 38,885 headwords have no level (rare/technical words, names, abbreviations, phrases). | `public/dict/` (counted 2026-12-06), Credits page |
| 8 | **CVLA** (Uchida & Negishi 2018) estimates the CEFR-J level of a text from 4 features: **ARI**, **VperSent** (verbs per sentence), **AvrDiff** (average CEFR-J level of content words) and **BperA** (B-level ÷ A-level content words), using regression models fitted on CEFR-levelled textbooks. Reported accuracy: **≈53% exact, ≈80% within one level**. CVLA3 averages more measures, and a 2026 coefficient correction moved about a quarter of texts by one level. | [CVLA 3.2](http://dd.kyushu-u.ac.jp/~uchida/cvla.html), [Uchida & Negishi 2018](https://www.researchgate.net/publication/341998576_Assigning_CEFR-J_Levels_to_English_Texts_Based_on_Textual_Features), [validation (Kobe Univ.)](https://da.lib.kobe-u.ac.jp/da/kernel/81012537/81012537.pdf), [Uchida 2025](https://files.eric.ed.gov/fulltext/EJ1466280.pdf), [JAECS](https://jaecs.com/jnl/ECS32/ECS32_165-174.pdf) |

### What we will **not** claim (no reliable open source)

- **No school-year labels per word** ("中2の単語", "高1レベル"). The 学習指導要領 gives word *counts* per stage, not word lists, and the lists schools use for 受験 (ターゲット, システム英単語, LEAP, 鉄壁, JACET 8000, SVL) are copyrighted.
- **A word is not "an 英検2級 word."** We show the CEFR-J level and, as a help note, the official ability correspondence: "B1 = 英検2級相当の学習者が身につけるレベル". Wording to be checked with the teacher.
- **Text levels are estimates.** Even the best published method is right about half the time exactly and four times in five within one level, so it is shown as a range with the evidence (word profile) next to it.

---

## Part A — Built-in review (復習)

**Status: built 2026-12-06** (see SPEC.md "Built-in review"). Not yet done from this part: the class-wide review summary in Reports, a per-class default for the daily limits, Japanese → English cards, fitting personal FSRS parameters.

**Why:** students won't export to Anki; retrieval practice with spacing is the best-supported way to remember vocabulary.

- **Algorithm:** FSRS-6 via `ts-fsrs@5.4.2` (exact pin), run **on the server** (Worker) so every device agrees and results can't be edited in the browser. `request_retention 0.9`, fuzz on, Anki's default learning steps. Every review is logged with everything the optimizer needs, so per-student parameters can be fitted later (FSRS's optimizer needs a few hundred to a thousand reviews; until then, default parameters — as Anki does).
- **Cards:** one card per student per word (lemma), **created automatically when a word is saved**; saving the same word again adds the new sentence as another example. Removing a word from 単語帳 stops its card; the review history is kept. Students can also suspend a card ("もう覚えた").
- **Card (English → Japanese, i.e. recognition, which is what 受験 reading needs):**
  front = the word, a speaker button (existing browser voice), and the student's own sentence from the text with the word highlighted;
  back = the main Japanese meaning, part of speech, CEFR-J level, other meanings, the text it came from.
  Four buttons like Anki, in plain Japanese: **もう一度 / 難しい / 正解 / 簡単**, each showing the next interval ("10分", "3日"). Keys 1–4 and Space on a computer; large buttons on phones.
  (Japanese → English production cards can be added later as an option.)
- **Daily amount:** new cards per day default **10** (Anki's default is 20; younger students need less) and reviews per day up to 100 — both adjustable by the student in 設定, and by the teacher per class later.
- **Where:** a **復習 / Review** item in the student menu with the number due; on Home a "今日の復習 N枚" button; an end screen with today's count and a day streak (plain number, no badges).
- **Teacher:** in *Before the lesson* — reviews done, % remembered on review cards, cards due, and the words most often forgotten (most "もう一度"). For bigger classes, a review summary per class in Reports.
- **Data (new migration):** `review_cards` (user_id, lemma, FSRS state: due, stability, difficulty, elapsed/scheduled days, learning step, reps, lapses, state, last_review, suspended, created_at; unique (user_id, lemma); index (user_id, due)) and `review_logs` (card_id, user_id, rating, state, due, stability, difficulty, elapsed days, scheduled days, review time, answer time ms).
- **Free tier:** one review = 1 indexed read + 2 writes; a class of 40 doing 50 reviews/day ≈ 6,000 writes/day, well inside 100,000.
- **Tests:** scheduler wrapper with fixed clocks (new → learning → review; lapse → relearning; daily limits), API (ownership, limits, logs, deleting words), E2E review on desktop and phone.

## Part B — Difficulty levels

**Status 2026-12-15:** B1 and B2 built and live. B3 blocked: the CVLA papers (APCLC 2018, Kobe 2021, ECS 2025) are copy-protected PDFs and the CVLA web pages don't give the formulas, so the estimate was not built. Options: ask the Uchida lab for the method (contact on cvla.langedu.jp), or keep the counted profile only.

**B1. Word level labels** (popup, 単語帳, review cards, teacher reports): the CEFR-J level as now, plus a help note with the MEXT correspondence (A1 英検3級 · A2 準2級 · B1 2級 · B2 準1級 · C1 1級 相当) and "共通テストは A1〜B1". C2 has no 英検 equivalent in the table and is shown as C2 only.

**B2. Text profile (objective, no estimation)** — computed in the browser with the existing tokenizer, lemmatizer and dictionary, for the teacher's editor, the teacher's text list, and students' Home/My readings:
- share of running content words at each level (A1 … C2, and "not in the list"); names, numbers and function words excluded, inflections mapped to the base word (as the popup already does);
- **"共通テストの範囲 (A1–B1) の単語: 94%"** and the list of words above B1 to pre-teach, hardest first, with counts;
- for a student: how many of those words they have already saved or reviewed.

**B3. Estimated text level (CVLA method)** — only after:
1. getting the exact feature definitions and regression coefficients from the 2018 paper / CVLA documentation (**to verify**; including the 2026 correction);
2. checking that our implementation gives the same level as the official CVLA tool on ~20 texts of different levels (our sample texts; needs the teacher's OK to paste texts into that site);
3. calibrating against real exam passages: run the profile and estimate on official 共通テスト reading passages (and, if useful, 英検 2級/準1級 sample passages) — **needs the teacher's OK to download the official PDFs from dnc.ac.jp / eiken.or.jp**; only numbers are kept, never the texts. Shown to the teacher as benchmarks, e.g. "R7共通テスト リーディング本文: A1–B1の単語 96%".
Shown as "推定 B1（A2–B2の範囲）", with the word profile as the evidence.

## Order

1. Part A (review) — fully specified above; can be built now.
2. B1 word labels with the help note.
3. B2 text profile.
4. B3 estimate + calibration (needs the two OKs above).
5. **Design pass** (teacher's request): keep it clean but more visually appealing — something that looks good in an interview and makes students want to study; intuitive enough to learn in the first 5–10 minutes of a first lesson (first-run guidance, clear empty states, obvious next step on Home).
