# Phase 2: the answers of Michael (22/12/2026)

Michael asked for the questions as cards. A card holds one question and at most four options, so the long lists of
[05-questions.md](05-questions.md) became ready sets: 22 question cards and one approval card. This file is the record.
"Words" = Michael wrote the answer himself; the text in quotes is his.

Phase 1 (documents 01 to 04) was approved on the same day, on a card.

## The answers

| # | Question | Answer | My pick? |
|---|---|---|---|
| 1 | Who reads the analytics | The sergeant, the commander **and the office above** (Μονάδα or Ταξιαρχία) | no |
| 2 | When people open it | **Every day**, next to the morning papers | no |
| 3 | Which subject comes first | **No subject first**: duty fairness, usable men and absences are equal. Words: "All three equal but the point is the customisability of course. Also highter priority on using proper tables instead of graphs" | no |
| 4 | Smaller subjects (exits, penalties, medical, weapons, vehicles, missing data) | Sources of tables only; the summary stays on the main subjects | yes |
| 5 | What confuses most in the current page | All of these: the meaning of the numbers, where to start, too much on one screen, numbers that differ from «Σήμερα» / «Δύναμη» / ΗΚΑΙ, the charts, the words, own questions too hard to make | yes |
| 6 | Centre of the new page | **One table that the user sets**; a short summary above; charts are a second view of the same table | yes |
| 7 | What a row is | Person, group, or day / month, with one switch above the table | yes |
| 8 | What the compare chips hold | **All five**: rooms or platoons, ΕΣΣΟ series, periods, offices below, single people | no |
| 9 | Meaning of Δύναμη, Παρόντες, Κωλυόμενοι, Απόντες | As «Σήμερα» and «Δύναμη» count them; the ΗΚΑΙ numbers are separate numbers with «ΗΚΑΙ» in the name | yes |
| 10 | New number «Ελεύθεροι» | Yes: present, not prevented and not on duty | yes |
| 11 | Period that opens first | This month | yes |
| 12 | Other periods | Month, 3 months, ΕΣΣΟ series, and a free range from a date to a date | yes |
| 13 | What a number compares with | **Nothing by default**; the user adds a comparison | no |
| 14 | Look ahead | Yes: the next 7, 14 or 30 days | yes |
| 15 | How results leave the screen | Excel, print on A4 (new), and «Βάλ' το σε έντυπο…» | yes |
| 16 | Screens | Office PC only, from 1024×768 up | yes |
| 17 | More than one office | One office and «Όλη η Μονάδα» from the first version; the office is a row or a column | yes |
| 18 | Who sees a saved view | As today: mine, the desks of my office, or the offices below | yes |
| 19 | Private fields (phone, ΑΜΚΑ, ΑΦΜ, IBAN, family fields) | Words: "We want them in terms of numbers. For example how many have each and in the calculations. Not the values of them per se" | neither option |
| 20 | Current parts kept as ideas | **None.** Words: "Start with nothing and research and propose at least 3-4 layouts and designs if possible" | no |
| 21 | Own calculated column | Yes, with + − × ÷ and % | yes |
| 22 | «[NAME OF PAGE]» in the prompt | The whole menu row «Αναλύσεις» (all nine inner pages) | yes |

Earlier words of the same day, which stand above every answer: "REmember that i dont like how analytics work now
overall, even in usability and design etc. I do not like the current version".

## What the answers change in the design

1. **The table is the product.** One table that the user sets (rows, columns, order, saved views) is the centre.
   Charts come second, as another view of the same table. No subject has a fixed first place: the first screen must be
   a neutral table the user can change at once, and the named views carry the subjects.
2. **Daily use and three readers.** The page opens every day and three kinds of reader use it. The sergeant sets the
   table; the commander and the office above read the result. So a saved view must be readable by a person who did not
   make it: its name, its period, its filters and the meaning of each column must show on the view itself, and on the
   Excel and the print.
3. **Compare everything.** Rooms, ΕΣΣΟ series, periods, offices below and single people can all be compared. The plan
   must say what a comparison of each kind does to the table (most likely: each compared thing is a column group or a
   row group). Man against man was not my pick; it needs care (see point 6).
4. **No comparison until asked.** A number shows alone. The three fixed comparison bases of the current home
   (01-audit.md) go away. A comparison is something the user adds, and the screen then names its base in words.
5. **One meaning per word.** Δύναμη, Παρόντες, Κωλυόμενοι, Απόντες mean what «Σήμερα» and «Δύναμη» mean (soldiers).
   The ΗΚΑΙ numbers keep «ΗΚΑΙ» in their name. «Ελεύθεροι» is a new number. This closes difference 2.1 to 2.4 of
   [04-other-pages-with-counts.md](04-other-pages-with-counts.md) for the analytics; «Σήμερα» and «Δύναμη» still differ
   from each other on Κωλυόμενοι (2.1), which the plan must settle.
6. **Private fields as counts only.** My reading, told to Michael on 22/12: a private field gives numbers. Analytics can
   count how many men have it filled or empty and can use that count in calculations. The value itself never shows in
   a table, in a group or in a list of people. Open point for the plan: a private field that is a category (blood
   group, religion) could give a count for each value; that shows the values as headings, so the plan asks before it
   allows it. This is a change from the engine of today, which refuses these fields everywhere
   (`src/core/analytics/personFields.ts`).
7. **Nothing carries over.** No part of the current page is kept, also not as an idea. Phase 5 proposes at least three
   to four layouts and designs (the prompt said two or three), each built on the research of Phase 3.
8. **Scope of the output.** Excel, print on A4 and «Βάλ' το σε έντυπο…». Print of an analysis does not exist today; the
   plan must say how the table goes through the print window of the app. Office PC only, so the mockups show a wide
   desktop and 1024×768, and no phone layout.

## Where an answer contradicts something else

- **Answer 3 against the reference page.** The reference page opens with "key findings". With no subject first, the
  summary cannot be a fixed list of findings about duties or strength. It must be made from the view that is open.
  Phase 3 looks at how this can work.
- **Answer 2 against answer 11.** The page opens every day, but the first period is the month. The plan must make sure
  a daily reader sees today's state without a change of period (for example a "today" column in a month view, or a
  saved daily view that opens first).
- **Answer 13 against answer 8.** No comparison by default, but compare chips for five kinds of thing. These do not
  clash when a chip is the act of adding a comparison: with no chip, no comparison.
