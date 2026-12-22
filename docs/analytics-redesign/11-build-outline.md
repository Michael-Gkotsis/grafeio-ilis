# Phase 6: how to build the new «Αναλύσεις» (words only, no code)

Written 22/12/2026. This document is for the people who build: an Opus thread that manages and reviews, and Sonnet 5.6
agents that write the code (Michael 22/12 14:25: "The code should be written from Sonnet 5.6 along with opus as the
manager/orchestrator, the fable should only plan"). It assumes that the reader did not see the planning thread.

Nothing in the app changed during the planning. Everything below is still to do.

## 1. Read these first

All paths are in the repo, folder `docs/analytics-redesign/`, branch `claude/project-thread-rehic5` (no PR; the build
thread decides if the folder goes into `main` with its first PR).

| Document | Read it for |
|---|---|
| `08-plan.md` | The plan Michael approved. Section 3 = the numbers, 4 = the table, 5 = how it shares lists with Έντυπα, 6 = filters, 7 = who sees what, 8 = what leaves, 9 = risks R1–R13, **11 = the changes after his choice of layout; section 11 wins where it differs** |
| `10-detailed-mockups.md` + `mockups/detail.html` + `mockups/shots2/` | The approved look and every state. Open `detail.html?v=month\|people\|rooms&s=<state>` in a browser |
| `06-answers.md` | Michael's 22 answers, word for word |
| `01-audit.md` | What is wrong in the current page, with files. Section 3 lists the wrong numbers |
| `04-other-pages-with-counts.md` | Every other page with a count and its rule. The new numbers must agree with these |
| `03-entypa-new-table.md` | How Έντυπα › «+ Πίνακας» picks rows, conditions and columns. Analytics must use the same lists |
| `02-data-inventory.md` | Every stored field and the page where the user enters it |
| `07-research.md` | The reasons behind the design; section 6 = the checks (Nielsen, WCAG 2.2 AA, chart practice) |

The mockup data is invented. The mockup is plain HTML; it shares no code with the app.

## 2. Michael's decisions that every step must follow

| # | Decision | Source |
|---|---|---|
| D1 | The whole menu row «Αναλύσεις» is replaced. Nothing of the current page is carried over, in function, use or look | 22/12 08:43, 08:45, cards 20 and 22 |
| D2 | The point is that the user sets the table himself. Proper tables come before charts | 09:33 |
| D3 | Layout 1: one bar above a full-width table | 10:21 |
| D4 | An easy way to make, change and switch a προβολή | 10:21 |
| D5 | Much more data in the column list, with every number of Έντυπα › «Πίνακας με αριθμούς» (his example: «Αποσπασμένοι») | 10:21, 10:26 |
| D6 | Own columns with a name: sums, divisions, percentages, and longer formulas "if possible" | 10:21, card 21 |
| D7 | Rows are soldiers, groups or days, with one switch | card 7 |
| D8 | «Δύναμη», «Παρόντες», «Κωλυόμενοι», «Απόντες» count soldiers only, as the page «Δύναμη». ΗΚΑΙ numbers are separate and have «ΗΚΑΙ» in the name | card 9, plan Q2 |
| D9 | New number «Ελεύθεροι» = present and with no seat on that day | card 10, plan Q3 |
| D10 | First period = this month. Other periods: 3 months, the whole ΕΣΣΟ series, a free range, the next 7 / 14 / 30 days | cards 11, 12, 14 |
| D11 | No comparison shows until the user adds one. Compare chips: rooms, ΕΣΣΟ series, periods, offices below, single men | cards 8, 13 |
| D12 | Out of the screen: Excel, print on A4 (new), «Βάλ' το σε έντυπο…» | card 15 |
| D13 | Office PC only, from 1024×768. No phone layout | card 16 |
| D14 | One office and «Όλη η Μονάδα» from the first version. The office above reads analytics on its own PC | card 17, 10:00 |
| D15 | A saved view is mine, or shared with the desks of my office, or sent to the offices below | card 18 |
| D16 | A private field (phone, ΑΜΚΑ, ΑΦΜ, IBAN, family fields) gives only counts and terms of a calculation. Its value never shows | 09:37, plan Q1 |
| D17 | A comparison of single men is not saved in a view that other offices see | plan Q4 |
| D18 | The view «Ο μήνας μέρα με τη μέρα» opens first | plan Q5 |
| D19 | The smaller subjects (exits, penalties, medical, weapons, vehicles, missing data) are sources of tables, not of the summary | card 4 |
| D20 | "Prefer fewer, well-explained metrics over many unexplained ones." A number with no sentence does not enter the list | the task, plan section 11 |
| D21 | The menu row opens the new page from the first ship, with no link to the old page. The old analytics is not carried over: "we dont care about the old analytics at all" | 22/12 14:31 |

## 3. Repo rules that this build meets (CLAUDE.md)

- **Rule 1, outputs.** Three outputs change, each only in its own step and each named in its PR: the analytics Excel
  gets a second sheet (step 8), the print path is new (step 8), a form that holds a table of the new kind (step 8).
  Every other Excel and Word stays byte-identical, also «Πίνακας με αριθμούς» of Έντυπα after step 1.
- **Rule 3, frozen data.** The kv keys `analyses` and `anaDefs` (`src/main/shared/db/kv.ts:42`) stay and stay
  readable. A new key goes at the END of `KV_KEYS`. Every Ctrl+K command stays: «Αναλύσεις» and «Αναλύσεις › Νέα
  ερώτηση…» (`src/renderer/app/paletteActions.ts:172`, `paletteMore.ts:52`) must still open something that makes sense.
- **Rule 5.** This is a feature, not a refactor. A step that removes an old screen replaces its tests with tests of
  the new screen in the same PR and says so. About 40 test files start with `analyses-` or `analytics-`.
- **Rule 4 and the target PC.** No new dependency. No API newer than Node 16. The work of a table runs in the worker.
- Each PR that changes a screen: `bench/ui/run.mjs`, `bench/ui/styles-walk.mjs`, the guide topic `analyses`
  (`src/renderer/guideAnalyses.ts`), CLAUDE.md, the DS card of a changed shared part, and one `User-Note:` line.
- Design: the `unslop` skill and Design Slop Cop on each new screen. The mockup passed with 0 of 14.

## 4. What stays, what changes, what goes (code)

| Part today | What happens | Why |
|---|---|---|
| The page `src/renderer/pages/analyses/` (9 inner pages) | Replaced by one page at the first ship (step 4), with no link to the old one. Its code and tests go in step 11 at the latest | D1, D21 |
| The engine `src/core/analytics/` (query, sources, fact rows, `runQueryEach`) and its worker path (`analysisRun`, `src/main/shared/db/analysis.ts`) | The build thread may reuse the parts that read data. It may NOT reuse a rule that gives a number different from another page | 01-audit.md section 3 |
| The numbers of Έντυπα (`metricsOf`, `src/core/reports/metrics.ts:55`) | They become the one catalogue (step 1). Their ids are stored in forms: no id may change | D5, rule 3 |
| The 26 numbers of `src/core/analytics/measureCat.ts` | Leave with the old page; the ones worth keeping are already in the plan's catalogue | plan section 8 |
| The pure code of a people table that forms use (`anaGrid`, `buildPeople`, `anaResolve`, `Report.ana`) | Stays as long as a saved form needs it | Forms of users must fill as before |
| The chart kit `src/renderer/shared/ui/charts/` | Stays. The new page uses five kinds (step 10) | D2 |
| Stored `analyses`, `anaDefs`, shared analyses in answers (`Answer.analyses`) | Not carried over and not shown (D21). The keys stay in `KV_KEYS` and the app deletes nothing, so a database of today opens as before and an older version still reads its own data | D21, rule 3 |

## 5. The steps in order

Each step is one or a few small PRs to `main`. "Needs" = the steps that must be merged first.

### Step 0. Measure before building (no PR, half a day)

Count how long the day numbers take: all numbers of `metricsOf` for each of 31 days and of 92 days, on the sample data
(`/mnt/project-files/demo/sample-2026-12-15/`), in the worker. This decides step 2: count on demand, or keep the
numbers of past days (the day series of `src/core/facts/` already does this for the offices below). I did not measure
it. Risk R11.

### Step 1. One catalogue of numbers (core, no screen change)

- One list in `src/core/` that Έντυπα and analytics both read. Each number has the six items of plan 3.1: name,
  sentence, how it is counted, the page with the same number, «της μέρας» or «του διαστήματος», what it does not count.
- Start from `metricsOf`. Keep every id. Add the new numbers of plan section 3 and section 11.
- A family (status types, leave kinds, services, Σ.Ι., ΗΚΑΙ columns) is one entry that opens to its members.
- **The mockup shows 113 day numbers and 71 soldier columns. I did not match each name with the code.** This step
  makes the exact list. A name of the mockup with no source in the code is dropped or asked, not invented.
- **The sentences.** Opus writes them in Greek; Michael reads them, because the test is that he understands them. Do
  the columns of the eight ready views first (about 35), then section by section. A number without its sentence stays
  out of the list (D20). Today only a part of the numbers has a help line (the optional `tip`,
  `src/core/reports/metricDefs.ts:20`).
- Private fields: only «έχει / δεν έχει» counts (D16). A test proves that no private value can be a column, a group or
  a row of «Ποιοι είναι».
- Done when: the golden outputs are identical; a test lists every catalogue number with its six items.
- Needs: nothing.

### Step 2. The numbers agree with the other pages (core, no screen change)

| Change | Detail | Proof |
|---|---|---|
| «Παρόντες», «Κωλυόμενοι», «Απόντες» | Read `strengthView` (`src/core/outs/strengthView.ts:171`) at the hour of `strengthAt` (D8) | For the sample data, equal to the page «Δύναμη» on 10 days |
| Duty totals | Read `dutyStats` (`src/core/duty/dutyStats.ts:60`): «Μετρά για 1» and hand totals count. Add a count for a free range of days (today only months, `monthStats`, line 216) | For every man and month: equal to «Έλεγχος υπηρεσιών». A hand total counts only when its whole month is inside the range; the duties before the app only in «Όλη η σειρά ΕΣΣΟ» (plan 3.3, R3, R4) |
| Exits | Read the state with the automatic exit holders (`withAutoOuts`, `src/core/outs/autoOut.ts:217`) | Equal to the page Εξοδούχοι |
| «Ελεύθεροι» | Present and no seat in the guards of that day (D9) | New test |
| «Σε απόσπαση» and «Αποσπασμένοι σε εμάς» | The first is status `APS` and exists. The second counts `Person.attached` (`src/core/model/person.ts:54`) and is new | New test |
| Look-ahead numbers | Φεύγουν, Γυρίζουν, Απολύονται (`dischargeDay`, `src/core/leaves/discharge.ts:26`), Θα λείπουν, Κενές θέσεις, from what is already written for the coming days | The screen line «Από αύριο: όσα είναι ήδη γραμμένα» |
| Totals | Counted on the whole set, never added from the rows. A ratio of a total is the ratio of the totals | Test with a man in two groups |
| One number format | One function for every number and date of the page (today three ways; `src/core/analytics/numFmt.ts` is one). It must not need the Greek locale data of the PC | Test |

Needs: step 1.

**Not part of this build:** «Σήμερα» and «Δύναμη» count «Κωλυόμενοι» and «Παρόντες» differently
(`04-other-pages-with-counts.md` 2.1, 2.2; risk R1). Analytics follows «Δύναμη». A fix of «Σήμερα» needs Michael's yes.

### Step 3. The table engine (core + worker, no screen)

- The shape of a view: source, kind of row and groups, columns in sections, filters, hidden rows, sort, period, chips.
- It answers a view with rows, cells, group lines, end rows and, for each cell, the records behind it.
- Filters are the conditions of Έντυπα (`REP_CONDS`, `src/core/reports/conds.ts`); fields are the fields of Έντυπα
  (`FIELDS`, `src/core/reports/fields.ts`). One list each, read by both features (plan 5.2).
- «Όλη η Μονάδα»: each office from its own copy, the office as a row or a column, the age of each office's data in the
  answer; an office with no app gives its four ΗΚΑΙ numbers and «—» (plan 6, R9, D14).
- Columns answer one at a time, so the rows stay in view while a new column fills (R11).
- Done when: a speed test (perf tier) for 139 rows × 10 columns over a month and over a year; the eight ready views of
  plan 4.8 give the expected tables on the sample data.
- Needs: steps 1 and 2.

### Step 4. The first screen: ready views that explain themselves — FIRST SHIP

Mockup pictures: `01-main`, `09-people`, `14-meaning`, `15-who`, `16-rooms`, `18-empty`, `19-loading`, `20-error`.

- The new page: the bar, the table, the view switch with the eight ready views (read only), the period, at most three
  summary sentences, the end rows, «Στοιχεία ως…».
- «Τι σημαίνει» on every heading; a press on any number opens «Ποιοι είναι», and the list adds up to the number.
- «Αποθήκευση σε Excel» as today (one sheet).
- The menu row, the two Ctrl+K commands and the guide topic open this page from this step on (D21). The old page has
  no link. One effect: «Βάλ' το σε έντυπο…» is not on the screen from this step until step 8. Forms that already hold
  an analytics table keep filling.
- 1024×768: the bar on two lines, 7 of 9 columns, the first column fixed.
- Keyboard: every action without a drag and without the mouse; focus stays visible; no meaning by colour alone.
- Needs: step 3.

### Step 5. Set the table — SECOND SHIP

Mockup pictures: `05-columns`, `06-find-column`, `07-heading-menu`, `08-rows`, `12-filters`, `13-period`, `17-rooms-turned`.

- One panel «Ρύθμιση του πίνακα» with five tabs: Γραμμές, Στήλες, Φίλτρα, Ταξινόμηση, Περίοδος.
- «Στήλες»: the whole catalogue in sections that fold, «N από M», search, family lines, ▲ ▼, «?».
- The menu on a column heading, «+ Στήλη» as the last heading, rows hidden by hand, «Γραμμές ⇄ Στήλες».
- A change applies at once and the view shows «αλλαγμένη». Nothing is stored yet: the change lives until the user
  leaves the page.
- Needs: step 4.

### Step 6. Saved views — THIRD SHIP

Mockup pictures: `02-views`, `03-new-view`, `04-changed`.

- «Αποθήκευση», «Αποθήκευση ως…», «Πάρ' το πίσω», «Άνοιγε πρώτη», rename, copy, delete; «Νέα προβολή» in one window.
- Storage: my advice is a NEW kv key at the end of `KV_KEYS`, one entry for each view, so an older version ignores it
  and loses nothing. Do not put the views inside `analyses`: an older version drops entries it cannot read when it
  next saves. The new key needs its lines in the desk map, the journal areas and the registry
  (`src/core/org/deskMap.ts`, `src/core/org/journalAreas.ts`, `src/core/analytics/registry.ts`), as `ownFields` did
  (`deskMap.ts:84`).
- Sharing (D15): the three choices and the rules of today (`src/core/analytics/share.ts`); views go down to the
  offices below in the answer file, in a new optional field next to `analyses`. A view with chips of single men is
  not shared (D17).
- Needs: step 5.

Steps 4, 5 and 6 together are the first full version: Michael can open it, set it and keep what he set.

### Step 7. Own columns

Mockup pictures: `10-own-percent`, `11-own-formula`.

- 7a: the window «Δική μου στήλη»: a name, the kinds Άθροισμα, Διαφορά, Διαίρεση, Ποσοστό, Μέσος όρος, the formula
  line of chips (columns, numbers, brackets, + − × ÷), «Δείξε ως», a trial on real rows, the user's own sentence. A
  division by zero shows «—». The formula shapes of today cover this (`src/core/analytics/formulaShape.ts:31`).
- 7b: «% του συνόλου», «Μέσος όρος όλων», «Αν … τότε», «Τρέχον άθροισμα», «Θέση στη σειρά». The last three need new
  formula parts (risk R13). An older version must refuse a view with them, not show a wrong number.
- «Στη γραμμή Σύνολο»: the same calculation on the totals (first choice), or the sum of the rows, or empty.
- An own column is saved with its view, and the section «Δικές μου στήλες» of the column list offers it to the other
  views. So the own columns of an office are entries of their own, next to the views in the new key, and a view names
  them by id.
- Needs: step 6 (7a), 7a (7b).

### Step 8. Out of the screen

- Excel: the second sheet «ΤΙ ΣΗΜΑΙΝΕΙ» with the sentence of each column. **Output change** (`src/main/excelAnalysis.ts`).
- Print: the same file in a temp folder, then the print window (`writeTempPrint`,
  `src/main/features/reports/printOnly.ts`). **New output path.** A table too wide for A4 at 7 pt says so first.
- «Βάλ' το σε έντυπο…»: a form holds the view and fills it for the day of the paper (`Report.ana` gets one more
  optional shape; an older version writes a blank table with the headings, as today). **Output change only for a
  form that the user makes this way.**
- Needs: step 6. 8 does not need 7.

### Step 9. Compare chips

- «Συγκρίνονται»: rooms, ΕΣΣΟ series, periods, offices, single men (2 to 4); up to 8 chips; the table opens turned;
  the optional column «Διαφορά» (plan 4.6, D11).
- **Not drawn in the detailed mockups.** The build thread makes a small mockup first and shows it to Michael.
- Needs: step 5.

### Step 10. The chart as a second view of the table

- Five kinds, each tied to a question; a kind that cannot be honest for the table is not offered; axes from 0;
  the chart prints and saves under its table (07-research.md section 5).
- **Not drawn in the detailed mockups.** A small mockup first.
- Needs: step 5. Last on purpose (D2).

### Step 11. Remove what is left of the old analytics

Michael 22/12 14:31: "we dont care about the old analytics at all". So nothing is carried over: the kept analyses, the
followed δείκτες, the tiles and the rules of «Η εικόνα» get no place in the new page.

- Remove the old inner pages and their tests (replaced by the tests of the new page, rule 5), the old engine parts
  that nothing reads, the commands that only the old page ran, and the bench rows of the old page. Update CLAUDE.md.
- Keep, because they are not the old page: the kv keys `analyses` and `anaDefs` (unread, never deleted by the app),
  the answer field `analyses` (an older office above may still send it; the new app ignores it), and the code that
  fills a form of Έντυπα which holds an analytics table (`Report.ana`). **Such a form is a paper of the user and must
  fill byte for byte as today.** If Michael wants these forms to go too, he must say so.
- Needs: step 8 (so that «Βάλ' το σε έντυπο…» has its new form before the old code that it shares is touched).

### Step 12. Test by use

A script that drives the built app, as `bench/levels-*-e2e.mjs`: the eight ready views against the pages they name,
set-up, save, share to a desk and to an office below, Excel, print window, a form, 1024×768, light and dark,
`bench:ui`, `bench:mem`. Then a list of what a clerk could not do without help.

## 6. What depends on what

```
0 measure
1 catalogue ──► 2 same numbers ──► 3 engine ──► 4 first screen ──► 5 set-up ──► 6 saved views
                                                                      │             ├──► 7a own columns ──► 7b
                                                                      │             ├──► 8 Excel, print, form
                                                                      ├──► 9 chips  │
                                                                      └──► 10 chart └──► 11 remove the old code ──► 12 test by use
```

Work that can run side by side: the sentences of step 1 while steps 2 and 3 are built; steps 7a, 8, 9 after step 6.

## 7. What gives value first

| Ship | Steps | What Michael gets |
|---|---|---|
| First | 0–4 | A page that he can read: eight tables, each number with its sentence, the people behind each number, and numbers that agree with «Δύναμη», «Έλεγχος υπηρεσιών» and Εξοδούχοι. This answers "I do not understand what it is telling me" |
| Second | 5 | He sets the table himself: any column of the long list, any rows, filters, sort |
| Third | 6 | He keeps and switches his views and shares them |
| Then | 7a, 8 | Own columns; print and forms |
| Last | 7b, 9, 10, 11, 12 | Longer formulas, comparisons, charts, the old code goes |

## 8. Michael's choice (22/12 14:31)

"Approve, new page at once and we dont care about the old analytics at all". The menu row opens the new page from the
first ship. There is no link to the old page and no carry-over of what the old page saved (D21).

## 9. What I could not determine

- The speed on the target PC (Atom, 2 GB, Windows 7). Nothing is measured there.
- If the units use «Ουλαμός» or only «Θάλαμος» as a group.
- The size of each step in days. I made no estimate.
- No clerk tried the design. The mockups were seen only in the browser of the planning machine.
