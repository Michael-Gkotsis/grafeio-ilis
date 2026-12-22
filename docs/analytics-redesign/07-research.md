# Phase 3: external research

Written 22/12/2026. This document answers the three parts of Phase 3: what the reference page does and what of it
fits this app, how good products let a user set the columns and rows of a table and save the result, and which
standards the new design must meet. It ends with one recommended approach.

Michael, 22/12 09:39: "This page is just a reference. Research more if required". So the reference page is one source
of eleven here, and section 2 looks at other products.

Nothing in the app's source changed.

## 1. What I read, and what I could not read

| Source | What I took from it |
|---|---|
| Artificial Analysis, comparison page (the reference) | The structure of the page, section 2 |
| Airtable help, "Getting started with Airtable views" | What a saved view holds; personal, shared and locked views |
| Notion help, "Views, filters, sorts & groups" | Settings for each view; filter groups; "save for everyone" |
| Linear docs, "Display options" | Display settings apart from filters; own changes on top of a shared default |
| GitHub docs, "Managing your views" | The mark for changes that are not saved |
| SAP Fiori design guidelines, "Table personalization" and "Variant management" | When to use which settings window; rules for saved views |
| Microsoft support, "Use the Field List to arrange fields in a PivotTable" | The four areas of a pivot table and the default place of a field |
| AG Grid docs, "Columns Tool Panel" | A column list with search, and pivot areas, in one panel |
| Microsoft Learn, "Matrix visual" (Power BI) | Open and close of row groups; how a total is made |
| Tableau help, "Insight types in Tableau Pulse" | How a product writes a summary in sentences |
| Carbon Design System: data table, empty states, loading | Table parts; empty, loading and error states |
| Stephen Few, "Show Me the Numbers", 2nd ed. 2012, chapter 3 | When a table is right and when a chart is right |
| W3C: "What's New in WCAG 2.2"; ARIA Authoring Practices, grid pattern | Accessibility rules |
| Nielsen's ten usability heuristics (read from a university copy of the list) | Usability rules |
| ICU / CLDR data for Greek | Number and date formats |

Limits, said plainly:

- **I read the reference page as text, not as a picture.** The fetch tool gives the words and the order of the page.
  It does not show colours, sizes or what a script draws after the page loads. Where Michael's description and the
  text differ, section 2.2 says so.
- **I could not read the Nielsen Norman Group article "Data Tables: Four Major User Tasks".** The fetch service
  refused three times because of its own limit on visits to that site (not a refusal of the site). I have only the
  four task names from a public summary: find records that fit criteria, compare data, view or edit one row, take
  action on records. I do not quote its recommendations.
- I read the documents of these products. I did not use the products.
- No real sergeant tried anything. Every recommendation here is from documents and from the code of the app.

## 2. The reference page

### 2.1 What the page is, top to bottom

1. A title, one sentence that says what is compared, and **three sentences of findings**. Each sentence has the same
   form: for one subject, which thing wins and the two numbers. Example: Opus 5.6 leads on intelligence, 65 against 59.
2. A row "Releases compared" with **one chip for each thing compared** and a button "Add release".
3. **One comparison table.** A column is a thing that is compared (10 columns). A row is a number. The rows sit under
   four section rows: Intelligence (16 rows), Cost (5), Performance (5), Features (6). A control above the table says
   "Expand all 10 of 10 effort levels": it opens and closes columns and it counts them. An empty cell shows "--".
4. A row of **links that jump** to the sections below: Intelligence, Cost, Performance, Capability Scores, Benchmarks.
5. For each section: a heading, **one line that says what the number is and how it is made**, and a chart. Examples of
   that line, word for word: "Weighted average cost (USD) per Intelligence Index task · Segmented by token type ·
   Lower is better" and "Inference time (minutes) per Intelligence Index task · Lower is better".
6. Counters next to headings: "30 of 827 models", "22 of 50 evaluations".
7. Notes about time: a mark "Updated" on a section, and the sentence "Speed and latency metrics average each
   endpoint's runs over the past 5 days."

### 2.2 Where the text of the page differs from Michael's description

- **"A visible updated time".** The text has the word "Updated" as a mark on a heading and on some cards, and the
  sentence about the past 5 days. I found no date or hour. The new design must do better than the reference here: an
  exact day and hour.
- **"Filter chips with counts".** The text has counters next to headings ("22 of 50 evaluations") and a row of
  category labels (Coding, Agentic, Finance…) with a "See more" button. I found no number on a single chip. The page
  may draw such numbers with a script that the text does not show. The design can still put a count on each chip; the
  app has the numbers.
- **"Collapsible sections".** The one control I can confirm opens and closes **columns** ("Expand all 10 of 10").
  I cannot confirm that a section of rows closes. The design can still do both.

### 2.3 The most useful fact of the page: the table lies on its side

On the reference page the things compared are the **columns** and the numbers are the **rows**. That works because it
compares 2 to 10 things on about 30 numbers.

This app has two cases, and they need opposite shapes:

| Case | How many things | Shape that fits |
|---|---|---|
| Compare a few things: 5 rooms, 2 ΕΣΣΟ series, 3 months, 4 offices, 2 men | 2 to about 8 | **As the reference**: a thing is a column; the numbers are rows in sections |
| List many things: 140 soldiers, 31 days | 20 to 200 | **The other way**: a thing is a row; the numbers are columns in groups |

So one table must be able to turn: «Γραμμές ⇄ Στήλες». The sections stay the same in both shapes. In the first shape a
section is a block of rows that opens and closes. In the second shape it is a group of columns that opens and closes.
This also answers how the five kinds of compare chip (answer 8) and the switch «Άτομα / Ομάδες / Χρόνος» (answer 7)
can live in one table.

### 2.4 Which patterns transfer, and how

| Pattern of the page | Transfers? | In this app |
|---|---|---|
| Three sentences of findings on top | Yes, changed | Michael wants no fixed subject first (answer 3). So the sentences come from the view that is open: one sentence for each section that shows, with the same form as the reference (who is highest, who is lowest, both numbers). Fixed sentence forms, no language model: the app is offline. Section 4 |
| Chips for the things compared, and "Add" | Yes | «Συγκρίνονται: Θ1 × · Θ2 × · + Πρόσθεσε». A chip is a room, an ΕΣΣΟ series, a period, an office below or a man. With no chip there is no comparison (answer 13) |
| One table in sections that open and close | Yes | The centre of the page (answer 6). Sections are the subjects: Δύναμη, Υπηρεσίες, Άδειες και απουσίες, and the smaller ones as the user adds them |
| A counter "visible of total" | Yes | «Στήλες 8 από 31», «Άτομα 137 από 161», on the table bar, always in view |
| Links that jump to a section | Yes | A row of section names that stays on top while the user scrolls; a press scrolls to the section. In the app this is a scroll, not a new page |
| A chart with a plain line of what the number means | Yes, stronger | Every number has «Τι σημαίνει»: one sentence, how it is counted, which page shows the same number, and "more is better / fewer is better" only where that is true. Reached from the column heading, not only next to a chart |
| "Updated" | Yes, exact | «Στοιχεία ως Τρ 22/12/2026 09:41». For «Όλη η Μονάδα», the day of the newest package of each office (the app already knows it: `freshness` in `src/core/org/orgFile.ts`) |
| Category chips with counts | Yes | Value chips of a filter with the count of rows behind each: «Θ1 (18)» |
| "--" for a missing value | Yes | «—» for "no value", never 0. The engine of today already keeps the two apart (`Table.none`, `src/core/analytics/types.ts`) |
| Charts as the main content of each section | **No** | Michael, answer 3: "highter priority on using proper tables instead of graphs". A chart is a second view of a table (section 5) |
| A page that only compares | **No** | The page of the reference has one job. This app also needs lists of people and days, look-ahead and saved views |

## 3. How products let a user set a table

### 3.1 Three families

**A. The pivot field list (Excel, AG Grid, Power BI).** A list of all fields and four areas: Filters, Columns, Rows,
Values. The user drags a field into an area. Excel puts a ticked field in a default area: "nonnumeric fields are added
to the Rows area, numeric fields are added to the Values area". AG Grid has the same areas under a column list with a
search box, "select all", and optional Apply, Cancel and Reset buttons.

**B. A bar above the table with one small menu for each job (Airtable, Notion, Linear, GitHub Projects).** Hide
fields, Filter, Group, Sort are separate buttons. Each view remembers its own settings. Airtable lists what a view
holds: which fields show, field order, row height, filters, groups, sorts, colours. Linear keeps "display" (what shows
on an item) apart from "filter" (which items show).

**C. One settings window with tabs (SAP Fiori).** A "Settings" button at the right end of the table bar opens a window
with tabs: Columns (tick boxes; "Two buttons on the left-hand side enable a selected column to be moved up or down"),
Sort, Filter, Group. SAP gives a rule for the size: the simple windows for fewer than about 20 columns, the large one
for analytical tables, for more than about 20 columns, or for complex questions.

### 3.2 How they compare for this app

| Need of this app | A. Pivot areas | B. Bar with menus | C. One window |
|---|---|---|---|
| A clerk with little PC practice understands it at first sight | Weak: "Values" and "Columns" are words of the tool, and an empty area explains nothing | Good: each button says its job | Good |
| Works without drag (WCAG 2.5.7, and an old mouse on Windows 7) | Weak: built on drag | Good | Good: move up / move down buttons |
| The table stays in view while the user changes it | Good | Good | Weak: the window covers the table |
| 30 or more possible columns, in sections | Good | Middle: a menu is small for 30 items | Good |
| Rows can be people, groups or time | Good: its strong point | Weak: these tools have fixed rows | Middle |
| Fits 1024×768 | Weak: the panel takes a third of the width | Good | Good |
| The same feeling as Έντυπα › «Στήλες» | Weak | Good: Έντυπα already has a list of columns with one open row and «+ Πρόσθεσε στήλη» (03-entypa-new-table.md) | Good |

### 3.3 Saved views

The products agree on almost every rule. Each row below is a rule I recommend, with the product it comes from.

| Rule | From |
|---|---|
| A view holds everything the user set: rows, columns and their order, filters, groups, sort, the things compared, the period | Airtable (list of what a view holds) |
| The app gives ready views. A ready view cannot be changed or deleted, only copied | SAP: the standard view "cannot be modified or deleted" |
| «Αποθήκευση» writes over the open view; «Αποθήκευση ως…» makes a new one with a name | SAP: "Save overwrites the active variant", "Save As… a new variant" |
| A view with changes that are not saved shows a mark and a word | GitHub: "a dot is displayed next to the view name"; SAP: an asterisk on the title. A mark alone fails WCAG 1.4.1 for some readers, so the word «αλλαγμένη» goes with it |
| Changes stay while the user works; nobody else sees them until the save | GitHub: "No one else will see your changes"; Linear: own changes stay when you go to another screen |
| One view opens first; the user chooses which | SAP: "The variant that is set to default is selected when the user launches the app" |
| A view is mine, or shared. A shared view of another person is read only; I can copy it | SAP public and private; Airtable personal and locked. In this app: mine, the desks of my office, the offices below (answer 18, and the sharing that exists today in `src/core/analytics/share.ts`) |
| «Επαναφορά» puts the view back as it was saved | Linear "Reset to default"; AG Grid "Reset" |
| Copy, rename, delete sit in one menu next to the view name | Airtable, GitHub |

### 3.4 How a total must be made

Power BI: "By default the total row shows the result of evaluating the field across the entire filter context", not
the sum of the rows on the screen. This matters for every number that is a ratio or counts people: 5 rooms with
3,1 / 2,9 / 3,4 duties for each man do not add up to a total, and a man who is in two rows must count once. The engine
of today already makes totals this way for formulas (`src/core/analytics/formulaRun.ts`, described in CLAUDE.md under
L25.11). The rule must hold for every number of the new table, and the plan must say it in the metric catalogue.

## 4. The recommended approach

**One recommendation: family B for daily work, with the column list of family C as a side panel, and two ideas of
family A.** In the words of the screen:

1. **A view bar above the table**, read left to right as a sentence:
   «Προβολή: Υπηρεσίες ανά θάλαμο ▾ · Γραμμές: Ομάδες (Θάλαμος) ▾ · Στήλες 8 από 31 ▾ · Φίλτρα 2 ▾ · Ταξινόμηση ▾ ·
   Περίοδος: Δεκέμβριος ▾». Each part opens its own small panel. The table stays in view.
2. **«Στήλες» opens a side panel**, not a small menu: every possible column, in its section, with a tick box, a search
   box, «Όλες / Καμία» for a section, and ▲ ▼ to move a column. No drag is needed; drag can be added as a shortcut.
   Each line has «Τι σημαίνει». The heading says «8 από 31».
3. **«Γραμμές» is one choice of three** (answer 7): «Άτομα», «Ομάδες» (then which group: θάλαμος, ουλαμός, βαθμός,
   ΕΣΣΟ, υπηρεσία, γραφείο), «Χρόνος» (then day, week or month). With «Ομάδες», a row opens to its people.
4. **From the pivot table, two ideas only.** First, a default place by kind: a number goes to the columns, a category
   goes to the row groups or the filters, so the user never faces an empty area. Second, one button «Γραμμές ⇄ Στήλες»
   for the shape of section 2.3. The four named areas and the drag are left out.
5. **Compare chips** above the table (section 2.4). With chips, the table takes the shape of the reference page.
6. **Saved views** by the rules of 3.3.
7. **The summary** on top: at most three sentences, each made from a section of the open view by a fixed form, each
   with the two numbers it speaks of, and each opens the rows behind it. The user can close the summary. Tableau Pulse
   shows the limits of this idea: its summary reads only two kinds of fact (change between two periods, and a value
   out of its usual range) and uses a language model to write the text. This app has no language model and, by
   answer 13, no comparison by default. So its sentences can only say what the table itself shows: the highest and
   the lowest row of a column, how many rows are at zero, and how much of the total a few rows hold. Phase 4 must
   list the exact forms, and leave out any form that supports no decision.

Why not family A as it is: its areas need drag, its words belong to the tool, and it takes a third of a 1024 px
window. Why not family C alone: the window hides the table, so the user cannot see what a tick does.

What this approach costs: «Γραμμές» as three kinds is more than any product of family B does, so there is no ready
example to copy for that part. The mockups of Phase 5 must prove it.

## 5. Tables first, charts second

Stephen Few gives the rule. Use a table when: "The display will be used to look up individual values", "It will be
used to compare individual values", "Precise values are required", "The quantitative values include more than one unit
of measure", "Both detail and summary values are included". Use a graph when: "The message is contained in the shape
of the values (e.g., patterns, trends, and exceptions)", "The display will be used to reveal relationships among whole
sets of values".

The work of a sergeant's office meets all five table conditions: he looks for one man, compares two men, needs the
exact count of duties, mixes people, days and percentages, and wants rows with a total. This agrees with Michael's
answer 3. So:

- The table is the default view of every saved view.
- A chart is a second view of the same rows and one chosen column, never a separate thing to build.
- The chart kind follows the question, and the user is not asked to pick from a long list:

| The question | Chart | Rules |
|---|---|---|
| Which group or man has more | Horizontal bars, sorted | Bars start at 0; the value is written at the end of each bar |
| How a number moves over days | Line; columns for counts of a month | The axis names its unit; a % axis is 0 to 100; no second axis |
| How a whole splits | One bar cut in parts | Only for 2 to 5 parts; each part has its name and number |
| How many men did 0, 1, 2… | Columns, one for each count | The zero column always shows |
| Where the busy days are | The table itself with shaded cells | Shade plus the number in every cell, never shade alone |

- A chart that cannot be honest for the data on the screen does not show, and the screen says why in a sentence.

## 6. Standards, and what each one demands here

### 6.1 Nielsen's ten heuristics

| Heuristic | What it demands in this design | Fails today (01-audit.md) |
|---|---|---|
| 1. Visibility of system status | «Στοιχεία ως…», the counters «8 από 31», the mark «αλλαγμένη», rows that stay while a new number comes | No time of the data; three comparison bases with no label |
| 2. Match with the real world | The words of «Σήμερα», «Δύναμη» and the papers; one meaning for each word (answer 9) | Eight words for one item; «Διαθέσιμοι» counts otherwise than its text says |
| 3. User control and freedom | «Επαναφορά» of a view, undo of a save, a way back from every panel with Esc | Nine inner pages with different ways back |
| 4. Consistency and standards | Columns, conditions and their words are those of Έντυπα; numbers agree with the page that owns them | Numbers differ from «Σήμερα» on the same day |
| 5. Error prevention | A choice that gives no rows shows its count (0) before the user takes it | A grey kind explains itself only on hover |
| 6. Recognition rather than recall | Every setting of a view shows on the view bar; «Τι σημαίνει» on every column | The user must remember what a δείκτης counts |
| 7. Flexibility and efficiency | Ready views for the new user; own views, own columns and keyboard for the practised one | One path through five steps for every question |
| 8. Aesthetic and minimalist design | One table, one bar, a summary that closes; no number without a decision behind it | Six default cards, four tiles, findings and a list on one home |
| 9. Help with errors | Plain Greek, the cause, and one button that fixes it | — |
| 10. Help | «Τι σημαίνει» in the same place on every column; a guide topic | No guide topic for the meaning of a number |

### 6.2 WCAG 2.2 level AA

| Criterion | What it demands here |
|---|---|
| 1.3.1 Info and relationships | A real table with headings for rows and columns; a section row is a heading of its rows |
| 1.4.1 Use of colour | Never colour alone: a shaded cell has its number, a state has a word or a sign, a changed view has the word «αλλαγμένη», chart series have direct labels |
| 1.4.3 Contrast (text) | 4,5:1 at least. The app already asks more: 7:1 for text and 4,5:1 for secondary text (`test/contrast.test.ts`, line 2). Every new colour pair goes into that test |
| 1.4.11 Contrast (not text) | 3:1 for borders of controls, bars, lines of a chart and the focus ring |
| 2.1.1 Keyboard, 2.1.2 No trap | Every act with the keyboard: move in the table, sort, open a number, tick a column, move a column, save a view; Esc leaves a panel |
| 2.4.3 Focus order, 2.4.7 Focus visible | Summary, chips, view bar, table, in that order; a panel gives the focus back to the button that opened it |
| 2.4.11 Focus not obscured (new in 2.2) | The row of headings and the section links stay on top while the user scrolls; they must not cover the cell that has the focus |
| 2.5.7 Dragging movements (new in 2.2) | Each act "without dragging": ▲ ▼ for the order of columns, a menu for row and column swap, typed widths |
| 2.5.8 Target size (new in 2.2) | 24 by 24 px at least for ×, ▲ ▼, the open / close arrow of a section and the sort arrow |
| 3.2.6 Consistent help (new in 2.2) | «Τι σημαίνει» sits in the same place on every column and every number |
| 3.3.1 Error identification | A wrong date or an empty name says what is wrong, in words, next to the field |
| 4.1.2 Name, role, value | A heading that sorts tells its sort state (`aria-sort`); a section tells if it is open |
| 4.1.3 Status messages | «137 άτομα», «Αποθηκεύτηκε», «Δεν βρέθηκαν γραμμές» are told to a screen reader without a move of the focus |

Keyboard model of the table: the W3C grid pattern. The table is one stop of the Tab key; the arrow keys move from cell
to cell, Home and End go to the ends of a row, Ctrl+Home and Ctrl+End to the corners, Page Up and Page Down move by a
screen; Enter on a number opens the records behind it. The pattern says that a heading needs the focus when it has a
function such as sort, so the headings are part of the grid. This is also how Excel moves, which the clerks know.

### 6.3 Empty, loading and error states

From the Carbon patterns:

- **Three kinds of empty**, each with its own words. No data yet (a new unit with no duties): say what will show and
  where to enter it. Nothing fits (the filters leave 0 rows): say so, name the filters, offer «Καθάρισε τα φίλτρα».
  Cannot show (an office with no package, a view of another desk that is gone): say why and what to do.
- "Empty states should replace the element that would ordinarily show": no table headings above an empty message.
- **Loading**: rows in grey shape (a skeleton) for the first load, "for only a few seconds". When the user changes one
  column, the rows already on the screen stay and only the new column waits. The app's current people table already
  works this way (`src/renderer/pages/analyses/model/usePeopleTable.ts`); the rule is kept, the screen is not.
- **Error**: plain Greek, the cause if known, «Ξαναδοκίμασε», and the last good table stays in view with its time.

### 6.4 Greek numbers and dates

| Thing | Form | Note |
|---|---|---|
| Decimal mark | comma: 3,7 | CLDR / ICU for Greek |
| Thousands mark | period: 1.240 | CLDR / ICU for Greek |
| Percent | 98,1% | One decimal at most, as the app writes today |
| Date | 22/12/2026 | The rule of the app (CLAUDE.md rule 2: dd/mm/yyyy). CLDR's short form is d/M/yy; the app's rule wins |
| Day names | Δευ, Τρί, Τετ, Πέμ, Παρ, Σάβ, Κυρ | The week starts on Monday, as the duty screens do |
| Month names | Ιαν, Φεβ, Μαρ, Απρ, Μαΐ, Ιουν, Ιουλ, Αυγ, Σεπ, Οκτ, Νοε, Δεκ | |
| No value | — | Never 0 and never an empty cell |
| Numbers in a column | Right-aligned, same count of decimals in a column | So the eye compares sizes |

A fact of the code that the plan must respect: the analytics of today formats numbers in at least three ways, and one
of them warns that the built-in formatter "may lack Greek data" on the app's old engine
(`src/core/analytics/findingsState.ts`, line 76: `n.toFixed(1).replace('.', ',')`; `findingsMore.ts`, line 29 uses
`toLocaleString('el-GR')`; `formulaText.ts`, line 42 uses `String(v).replace('.', ',')`, which writes no thousands
mark). The new design needs one way to write a number, used by the table, the summary, the Excel and the print.

## 7. What this research changes in the plan (Phase 4)

1. The table has two shapes and one button to turn it (2.3).
2. The settings of the table are a view bar with small panels and a side panel for the columns (section 4).
3. Saved views follow the nine rules of 3.3.
4. The summary is made from the open view by fixed sentence forms (section 4, point 7).
5. Every total is counted on the whole, never added from the rows (3.4).
6. A chart is a second view; five chart kinds, each tied to a question (section 5).
7. The checklists of section 6 become acceptance checks of the mockups in Phase 5.

## 8. What I could not determine

- If a clerk understands «Γραμμές: Άτομα / Ομάδες / Χρόνος» without help. No product I read has this exact control.
- If three sentences made by fixed forms are useful every day, or become noise. The forms must be few.
- How the reference page looks (see section 1). If the look matters as much as the structure, a screenshot from
  Michael of the parts he likes most would help Phase 5.
- The recommendations of the Nielsen Norman Group article on data tables.

## Sources

- Artificial Analysis: https://artificialanalysis.ai/models/comparisons/claude-opus-5-6-vs-claude-sonnet-5-6
- Airtable: https://support.airtable.com/docs/getting-started-with-airtable-views
- Notion: https://notion.com/help/views-filters-and-sorts
- Linear: https://linear.app/docs/display-options
- GitHub: https://docs.github.com/en/enterprise-server@3.20/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/managing-your-views
- SAP Fiori, table personalization: https://www.sap.com/design-system/fiori-design-web/v1-96/foundations/best-practices/ui-elements/tables/overview-table-personalization
- SAP Fiori, variant management: https://experience.sap.com/fiori-design-web/v1-52/variant-management
- Microsoft, PivotTable Field List: https://support.microsoft.com/en-us/Excel/get-started/use-the-field-list-to-arrange-fields-in-a-pivottable
- AG Grid, Columns Tool Panel: https://www.ag-grid.com/javascript-data-grid/tool-panel-columns/
- Microsoft, Power BI matrix visual: https://learn.microsoft.com/en-us/power-bi/visuals/desktop-matrix-visual
- Tableau Pulse, insight types: https://help.tableau.com/current/online/en-us/pulse_insights_platform_insight_types.htm
- Carbon, data table: https://carbondesignsystem.com/components/data-table/usage/
- Carbon, empty states: https://carbondesignsystem.com/patterns/empty-states-pattern/
- Carbon, loading: https://carbondesignsystem.com/patterns/loading-pattern
- Stephen Few, Show Me the Numbers, chapter 3: https://fenix.iseg.ulisboa.pt/downloadFile/1688983004260707/Few_2012_Chpt-3.pdf
- W3C, What's New in WCAG 2.2: https://w3.org/WAI/standards-guidelines/wcag/new-in-22/
- W3C, ARIA Authoring Practices, grid pattern: https://www.w3.org/WAI/ARIA/apg/patterns/grid
- Nielsen's heuristics (university copy): https://web.cs.wpi.edu/~kal/courses/hci/module6/neilsen10heuristics.htm
- Nielsen Norman Group, Data Tables (not read, see section 1): https://nngroup.com/articles/data-tables
- ICU data for Greek: https://www.localeplanet.com/icu/el/index.html
