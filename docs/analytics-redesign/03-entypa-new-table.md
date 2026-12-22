# Phase 1.3: How Έντυπα works when a new Πίνακας is added, and what analytics can reuse

Paths are from the repo root. The screen is `src/renderer/pages/reports/`; the rules are `src/core/reports/`; the
stored shape of a form and its tables is `src/core/model/reportTypes.ts`.

## 1. The flow, step by step

A form («Έντυπο», `Report`) holds one first table and any number of more tables (`Report.more: RepTable[]`) and tables
with numbers (`Report.vals: ValueTable[]`). The form page takes the whole window (`ui/ReportPage.tsx`, frame
`ui/FlowFrame.tsx`). The steps and all their words are in `model/flow.ts` (`STEP`): «Αρχή», «Ποιους αφορά», «Ποιοι
μπαίνουν», «Στήλες», «Η σελίδα», «Πού βγαίνει», «Έλεγχος». The paper shows at the right all the time
(`ui/PagePreview.tsx`).

### 1.1 «+ Πίνακας»

On a form with two or more tables a line «Πίνακες της σελίδας» shows under the steps (`ui/TablesLine.tsx`: one button
per table, «+ Πίνακας», «+ Πίνακας με αριθμούς», «Όλοι με μια ματιά»). «+ Πίνακας» adds a table and opens it on the step
«Ποιους αφορά» (`model/pageTables.ts`, `tableActions`). From there the three steps «Ποιους αφορά», «Ποιοι μπαίνουν» and
«Στήλες» speak about that table: the question of the step says «Ποιους αφορά ο πίνακας 2;», «Ποιες στήλες έχει ο
πίνακας 2;» (`model/flow.ts`, `stepQuestion`).

### 1.2 The data source: «Ποιους αφορά»

The user picks ONE kind of row from seven large choices, each with the number of rows it has today
(`ui/steps/StepKind.tsx`, counts from `kindCounts` in `model/pickRows.ts`). The kinds are `REP_KINDS` in `src/core/reports/kinds.ts` and
`RepKind` in `reportTypes.ts`:

| Kind | A row is |
|---|---|
| Στρατιώτες (`people`) | one soldier |
| Στελέχη (`cadre`) | one cadre member |
| Καταστάσεις (`status`) | one status record of the day |
| Υπηρεσίες ημέρας (`duty`) | one seat of the day |
| Οπλισμός (`weapon`) | one weapon |
| Κινήσεις όπλων (`wmove`) | one weapon move |
| Κενός πίνακας (`blank`) | a row the user writes |

So the "data source" of Έντυπα is the answer to one plain question: "what is a row?".

### 1.3 The filter: «Ποιοι μπαίνουν»

`ui/steps/StepPick.tsx` shows one sentence that says who goes in, and below it ONLY the conditions in use. Each
condition is a row with its two answers and «Βγάλε» (`ui/steps/PickConds.tsx`). «+ Πρόσθεσε όρο» opens the list of the
other conditions. The rules are pure in `model/pickRows.ts`; the stored shape is `RepPick` in `reportTypes.ts`.

- Ten yes/no conditions (`REP_CONDS`, `src/core/reports/conds.ts`): Παρών τη μέρα, Υπηρεσία τη μέρα ή την επόμενη,
  Πόστο, Ιατρικό τη μέρα, Ποινή τη μέρα, Άδεια τη μέρα, Εισαγωγή τη μέρα, Δικαίωμα ΔΝ, Όπλο, Προσωπικά στοιχεία.
  Each has a Greek word for yes and for no («Παρόντες» / «Απόντες»).
- Value conditions: Θάλαμος, Σ.Ι., Ειδικότητα, ΕΚΕ, Θρήσκευμα (`extraRows` in `model/pickRows.ts`), and for the other
  kinds the status categories and types, the duty, the weapon reason.
- Groups joined with «Ή», «always in» and «never in» people, and «Πόσοι» (all, the first N, N by draw).
- The people who go in show at once in the tab «Ποιοι μπαίνουν (N)» of the paper pane (`ui/PickList.tsx`).

All conditions are judged for ONE day: the day of the paper (`Report.day`: today, tomorrow or asked). The function is
`candidates(s, r, d)` in `src/core/reports/candidates.ts`.

### 1.4 The fields: «Στήλες»

A column is one row in a list and ONE row is open (`ui/build/ColsEditor.tsx`). «+ Πρόσθεσε στήλη» opens the fields in
groups with a search (`ColAdd`; groups from `colGroups` in `model/colRows.ts`). The fields are `FIELDS` per kind in
`src/core/reports/fields.ts` (about 90 for all kinds), plus the group «Δικά μου πεδία» (`src/core/reports/ownCols.ts`)
and a column of own text. Each column has a heading, a width and a format (`ui/build/ColFmt.tsx`). The user can press
a column on the paper to open it (`ui/Preview.tsx`). The order of the rows is one choice (`RepSort`: name, room, rank,
pick order, from, seat).

### 1.5 Numbers: «+ Πίνακας με αριθμούς»

A second kind of table holds numbers, not people (`ui/values/ValueTableEditor.tsx`). A row says how its number is
made and shows the number of the day (`ValueRow.tsx`): one of about 70 ready numbers in 10 groups (`metricsOf` in
`src/core/reports/metrics.ts`: Δύναμη, Καταστάσεις, Ιατρικά, Αιτήσεις, Έξοδοι και παραμένοντες, Υπηρεσίες της μέρας,
Κωλυόμενοι, Στελέχη, Οπλισμός, Σύνολα ΗΚΑΙ), with «+ Πρόσθεσε», «− Αφαίρεσε» and «Μόνο κάποιοι…»
(`ValueTerms.tsx`). Each ready number calls the same counter as its screen (for example `str.total` calls the counter of
«Δύναμη», `hk.total` calls `hkaiCounts`), and its hint says which meaning it has.

### 1.6 The result

The paper pane draws the same file that the export writes (`main/reports.ts` `fillReport`), so the user sees the real
paper while he picks. The form is saved with a name and opens again on «Έλεγχος».

## 2. Why this model is easier than the one of analytics

| | Έντυπα › new Πίνακας | «Αναλύσεις» today |
|---|---|---|
| First question | "What is a row?" 7 kinds with Greek names and today's count | "What do you count?" 16 sources × 11 calculations |
| Filter | Rows with two Greek answers each; only the ones in use show | A window with field, operator (8 kinds), value |
| Fields | About 90, in groups, with a search, each a column | About 60 «Ανά …» options, each a group, with engine names |
| Result | The real paper, live, at the right | A chart or a table after 5 steps |
| Words | Written for a sergeant | Written for the engine |

## 3. Can analytics reuse the same sources and field picker?

**Yes for the model and for the two screens parts. The data rows need one addition: time.**

What analytics can reuse as it is:

1. **The seven kinds as the choice of a row.** The 16 sources of analytics map onto them: Στρατιώτες (people, caps),
   Στελέχη (cadre), Καταστάσεις (status, cadreAbs, requests, exits), Υπηρεσίες (duties, cadreDuties), Οπλισμός (assets),
   Κινήσεις όπλων (weaponMoves, assetEvents). Analytics keeps two kinds that Έντυπα has as «Πίνακας με αριθμούς»: the
   numbers of a day (hkai, metrics).
2. **The field list** `FIELDS` with its groups and its search (`colGroups`), and the own fields. Analytics already
   has a people table with person fields as columns (`src/core/analytics/peopleCols.ts`, `peopleTable.ts`), but it reads
   its own field list (`personFields.ts`), not `FIELDS`. The two lists must become one.
3. **The conditions** `REP_CONDS` and the value conditions, with their Greek yes and no words, and the groups joined
   with «Ή». The people table of analytics has «+ όρος» and «+ ομάδα όρων (Ή)» today, but it opens the filter window of
   the engine (field, operator, value: `src/renderer/pages/analyses/ui/PeopleWho.tsx`), not these conditions.
4. **The ready numbers** of `metricsOf`. Analytics already has them as the source `metrics`
   (`src/core/analytics/srcDays.ts`).
5. **The way back to a paper**: «Βάλ' το σε έντυπο…» already puts an analytics table into a form
   (`src/renderer/features/ana-to-form`, `src/core/reports/anaResolve.ts`).

What must be added:

1. **A period.** An Έντυπα table is the rows of ONE day (`candidates(s, r, d)`). Analytics needs a range of days. For
   rows that are events (a status, a seat, a weapon move, an exit) the range selects the events. For rows that are
   people the range feeds the number columns («Υπηρεσίες στο διάστημα», «Μέρες άδειας στο διάστημα»).
2. **Number columns for a row.** Έντυπα columns are facts of the row (name, room). Analytics needs counted columns per
   row: duties, ΣΚ duties, armed duties, days away, exits, and the difference from the mean. The people table has five
   of them today (`numCatalog` in `src/core/analytics/peopleDef.ts`).
3. **Rows that are groups.** In Έντυπα a row is always one record. Analytics needs a row to be also a room, a rank, an
   ΕΣΣΟ, a service, a day, a week, a month or an office, with the people behind it one press away.
4. **Row and column show/hide, reorder and named views.** Έντυπα saves a whole form. Analytics needs to save only the
   set-up of one table as a view.
5. **Conditions over a period.** «Παρών τη μέρα» is clear for one day. For a period the words must change («Παρών όλο
   το διάστημα», «Έλειψε έστω μία μέρα») or the condition must be tied to one day of the period.
6. **One list of numbers.** Today there are two catalogues: about 70 ready numbers of «Πίνακας με αριθμούς»
   (`metricsOf`) and 26 δείκτες (`measureCat.ts`). The redesign needs ONE catalogue that both screens read.

What cannot be shared: the paper parts of Έντυπα (page, signatures, header, where it is written). Analytics has no
paper until the user presses «Βάλ' το σε έντυπο…» or prints.

## 4. Verdict

The redesigned analytics can follow the Έντυπα model: first "what is a row", then "who goes in", then "which columns",
with the result shown live. It can use the same kinds, fields, conditions and ready numbers, so a user who has made a
table in Έντυπα already knows how to make one in analytics. The additions are a period, counted columns, rows that are
groups, and saved views.
