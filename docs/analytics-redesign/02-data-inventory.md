# Phase 1.2: Data inventory

Every entity the app stores, its fields, the page where the user enters it, what «Αναλύσεις» does with it today and
what it could do. Paths are from the repo root.

Where the lists come from:

- The whole stored state is `AppState` (`src/core/model/state.ts`). The record shapes are in `src/core/model/`
  (`person.ts`, `records.ts`, `cadreRecord.ts`, `dutyRules.ts`, `settings.ts`, `hkaiSettings.ts`, `reportTypes.ts`,
  `ownField.ts`, `measures.ts`).
- What analytics reads today is one table with a decision for every key: `src/core/analytics/registry.ts`
  (`STATE_USE`, `PERSON_USE`, `TABLE_USE`). A new field does not compile until someone decides its use there.
- The 16 sources of analytics are `SOURCE_IDS` in `src/core/analytics/types.ts`; their field lists are in
  `src/core/analytics/sources.ts`, `personFields.ts` and `src*.ts`.

Marks in the column "In analytics today": **yes** = a source reads it; **part** = some fields only; **no** = ignored.

## 1. People

| Entity (state key) | Fields | Where the user enters it | In analytics today | What analytics could give |
|---|---|---|---|---|
| Soldier (`people`) | rank, origin, spec, last, first, father, asm, phone, room, si, siCat, post, role, essos, sub, came, attached, active, notes, dn, weapon, wtype, rack, wpos, monthMax, dutyMax, cid, offDays, skips, inOn, outOn, outAt, outWhy, outTo, moves, serve, enlist, resident, borderBefore, leaveBefore, overOk, dischargeFix, added; personal: iban, amka, afm, email, relEmail, blood, religion, eid, ΕΚΕ, matro, resid, momPhone, dadPhone | Στρατιώτες (card, «+ Νέος στρατιώτης», quick table, roster Excel import); room and weapon also in Οπλισμός and Ρυθμίσεις › Θάλαμοι | **part**: source `people` with about 38 person fields (`personFields.ts`). Not read: phone, notes, outAt, leaveBefore, overOk, dischargeFix, iban, amka, afm, email, relEmail, blood, matro, resid, momPhone, dadPhone (`PERSON_USE`) | Strength by rank, room, ΕΣΣΟ, Σ.Ι., specialty, post; arrivals and departures by month; discharge by week; data quality (who has no room, no weapon, no ΑΣΜ, no phone: a count of empty fields needs no private value) |
| Move of a soldier (`people[].moves`) | dir, why, where, on, at, back, done, of, st | Στρατιώτες card › «Κίνηση δύναμης…», «Εκτός δύναμης…», Καταστάσεις › Κινήσεις | **part**: arrival and leave dates as person fields; the list of moves is not a source | Moves in and out by month and reason; secondments that ended late |
| Exception (`people[].skips`) | from, to, why, grp, armed, fresh | Υπηρεσίες › Εξαιρέσεις, «Χωρίς υπηρεσία ως…», Ημερολόγιο μήνα | **no** as rows (only the count of his exceptions as a person number, `skipsN` in `personFields.ts`) | Days out of the duty pool by reason; who carries the duties when many are excepted |
| Deleted people (`gone`) | name parts only | Στρατιώτες › «Διαγραφή…» | **no** (names for old duties only) | Nothing. Keep out. |
| Cadre (`cadreList`) | rank, origin, hk, last, first, spec, am, phone, role, active, pos, monthMax, pid, weapon, wtype, rack, wpos, eid, iban, amka, afm, religion, sex, si, outOn, outWhy, outTo, sub | Στελέχη (card, «+ Νέο στέλεχος», Excel import) | **part**: source `cadre`, 16 fields | Cadre by rank, ΗΚΑΙ row, sex, role; planned departures |
| Own fields (`ownFields`) | name, kind (text, date, yes, list), items, who, values per person | Στρατιώτες or Στελέχη › «Δικά μου πεδία…», the person card | **yes**: joined to every source with a person as `of:<id>` | Any count or group by an own field. Not in «Όλη η Μονάδα» (each office has its own fields) |

## 2. Statuses, leaves, requests

| Entity (state key) | Fields | Where the user enters it | In analytics today | What analytics could give |
|---|---|---|---|---|
| Status of a soldier (`statuses`) | pid, type, from, to, kind, note, pending, by, reason, on, open, fromTime, toTime, top, leaveFrom, req, dest, minus, hkCol, noOut, auto, days | «Δήλωσε κατάσταση» (Δύναμη, Στρατιώτες, card), Καταστάσεις › Ιατρικά, Ποινές, Άδειες; approval of a request; Εξοδούχοι (exits) | **yes**: sources `status` and `exits`. The rows do not judge overlaps (`top`) and do not hold the automatic exits (`src/core/analytics/srcStatus.ts`) | Days away by kind and month; who is away most; leaves by room on the same days; penalties by kind; returns that were late |
| Request (`requests`) | pid, date, text, leave, decision, decided, sid, old | Καταστάσεις › Αιτήσεις | **yes**: source `requests` | Waiting time to an answer; approved and refused by kind |
| Cadre absence (`cadreAbs`) and «Δεν θέλει υπηρεσία» (`cadreNoDuty`) | cid, kind, from, to, note | Στελέχη › Πρόγραμμα αδειών, cadre card | **yes**: source `cadreAbs` | Cadre away by kind and month |
| Cadre leave allowance (`cadreGrants`) | cid, year, quota, days, kind, note | Στελέχη › card › tab of leaves (`src/renderer/widgets/cadre-sheet/ui/GrantDialog.tsx`), Πρόγραμμα αδειών | **no** (marked "later") | Leave days left per member; who must take leave before the year ends |
| Leave rules and balance of soldiers (settings `leaveRules`, `leaveCommon`, `border`, `notService`; person `leaveBefore`, `overOk`, `enlist`, `resident`, `borderBefore`) | see `src/core/leaves/` | Ρυθμίσεις › Λίστες › Είδη άδειας › «Κανόνες αδειών στρατιωτών»; card › Διοικητικά | **part**: three person numbers (Υπόλοιπο κανονικής, Υπόλοιπο ΤΑΠ, Μήνες παραμεθορίου: `src/core/leaves/facts.ts`) | Who has leave left near discharge; who passed a limit |
| Benefit measures (`settings.measures`, `cadreDutyOf[].measures`) | measure: name, what it stops, length; member: mid, from, to, why | Στελέχη › Ευεργετικά Μέτρα | **no** | Who holds a measure and until when; duties the others carry because of it |
| Notes (`notes`) | text, at, pids, cids, rem, remAt, star, done | Σημειώσεις, person card | **yes**: source `notes` (counts; the text is not a group) | Open reminders by day. Low value for decisions |

## 3. Duties

| Entity (state key) | Fields | Where the user enters it | In analytics today | What analytics could give |
|---|---|---|---|---|
| Seats of each day (`guards`) | day → seat key → person | Υπηρεσίες › Θέσεις (fill, picker, month fill, swap), Ημερολόγιο μήνα | **yes**: source `duties`, one row per seat per day, empty seats too (`src/core/analytics/srcDuty.ts`) | Duties per man against the mean; ΣΚ and holiday duties per man; armed duties; empty seats by day and service; days of rest between duties |
| Duties with no seat (`dutyLog`) | d, pid, kind, t, l, h, x, u, dy, a | Old duties from Excel; seats that the office above gave («Υπηρεσίες Μονάδας») | **yes**: inside `duties` | Same as above |
| Month totals by hand (`dutyHand`) | person, month, duty, total | Υπηρεσίες › «Γράψε με το χέρι» | **no** ("typed totals with no day") | They must count in a per-man total, as «Έλεγχος υπηρεσιών» counts them. Today analytics and «Έλεγχος» can differ |
| Duties before the app (`baseline`) | person, totals per kind | First set-up, card | **no** | Same: part of the fairness total |
| «Μετρά για 1» (`dutyOnce`) | person and day → 1 or 2 | Question after a second duty on one day | **no** ("a counting choice") | It changes the per-man total. Analytics must apply it to agree with «Έλεγχος» |
| Who can do what (`caps`) | person → duty → yes or no, `none` | Υπηρεσίες › «Ποιος κάνει τι», card | **yes**: source `caps` | How many men can do each duty; duties that depend on few men |
| Duty rules (`rules`) and services (`settings.blocks`, `blocksSpen`, `phases`, `fixed`, `holidays…`) | rest days, limits, order, hours, armed and unarmed seats, permanent posts | Υπηρεσίες › Ρύθμιση, «Κανόνες» | **no** as data (they shape the `duties` rows) | Rule breaks by day (the app has `ruleBreaks`, `src/core/duty/ruleBreaks.ts`, not in analytics) |
| Cadre duties (`cadreDuties`, `cadreDutyOf`) | date, svc, cid, auto, why, via; member: group, more, limit, none, only, noDow, measures, skip | Στελέχη › Υπηρεσίες στελεχών | **yes**: source `cadreDuties` (the member settings only as fields) | Cadre duties per member against the limit and the mean of the group |
| Armed-time corrections (`dutyFix`) | day, post, n, out, in, why | Οπλισμός › Κινήσεις (`src/renderer/features/weapon-move/ui/DutyFixDialog.tsx`) | **no** | Low value |
| Night training (`nightTraining`), day plan (`dayPlan`) | day → flags, hours, rooms of the exit | ΗΚΑΙ, Εξοδούχοι | **yes**: inside the `hkai` day rows | Low value alone |

## 4. Exits

| Entity (state key) | Fields | Where the user enters it | In analytics today | What analytics could give |
|---|---|---|---|---|
| Saved exits (statuses of the exit kinds) | as a status, plus `dn`, `noOut` | Εξοδούχοι | **yes**: source `exits` | Exits per man; who has not been out for N days; exits by room and weekend |
| Automatic exit holders (`outStay`, setting `autoOut`) | calculated each day, «Μένει» marks | Ρυθμίσεις › Έξοδοι και ΗΚΑΙ; Εξοδούχοι | **no** ("calculated, never saved") | With the setting on, the exit numbers of analytics are too low. Analytics must use the same calculated view as the Εξοδούχοι screen (`withAutoOuts`, `src/core/outs/autoOut.ts`) |
| Exit remarks (`outNotes`), return corrections (`backFix`) | free text, hours | Εξοδούχοι, card | **no** | Late returns by man (from `backFix`). Text stays out |

## 5. Weapons, vehicles, material

| Entity (state key) | Fields | Where the user enters it | In analytics today | What analytics could give |
|---|---|---|---|---|
| Register item (`assets`) | cat, type, no, qty, holder, place, rack, wpos, state, why, warOnly, maint, extra, acc, accs, note, plate, driver, km, kmOn, gone | Οπλισμός › Μητρώο, Οχήματα | **yes**: source `assets` | Weapons by type and state; free and held; vehicles due for service |
| Register event (`assetLog`) | aid, date, what, text, litres, km | Οχήματα (fuel, km, repair), Οπλισμός | **yes**: source `assetEvents` | Km and litres per vehicle per month; days in repair |
| Weapon move (`weaponLog`) | pid, weapon, reason, outDay, outTime, inDay, inTime, inReason, note | Οπλισμός › Κινήσεις | **yes**: source `weaponMoves` | Weapons out now by reason; moves that stayed open more than a day |

## 6. Papers and the day

| Entity (state key) | Fields | Where the user enters it | In analytics today | What analytics could give |
|---|---|---|---|---|
| ΗΚΑΙ of a day (calculated; hand cells `hkaiManual`) | counts per row and column; cells typed by hand | ΗΚΑΙ | **yes**: source `hkai`, one row per day from `hkaiCounts` | Strength, absent, prevented by day in the ΗΚΑΙ meaning |
| Prevented calendar by hand (`imer`) | cells typed by hand | Στρατιώτες › Ημερολόγιο κωλυομένων | **no** | Nothing: it is a paper aid |
| Printed papers (`printed`), Ημερήσια Διαταγή (`hd`) | day → printed; aydm, dn, ilxos, ax, op, free | Υπηρεσίες (print), Ημερήσια Διαταγή | **part**: source `papers` holds only the printed ΦΡΟΥΡΑ and the ΗΔ | "Which papers of the day did not come out" needs the made-days record, which lives outside the state (`meta.json` `madeDays`, `forms.json`), so analytics cannot read it today |
| History (`audit` table) | time, action text, source | Every command | **no** ("later": the history is not in the state) | Actions per day; undo counts. Low value for decisions |

## 7. Office levels

| Entity | Where it lives | In analytics today | What analytics could give |
|---|---|---|---|
| Copies of the offices below | `data/orgs/<id>/ilh.db`, read only | **yes**: «Όλη η Μονάδα» runs each source on each copy (`src/core/analytics/queryEach.ts`) | Every table with the office as a row or a column |
| Day numbers of an office with no app | `data/orgs/<id>/sums.json` (strength, absent, prevented, available per day) | **no** in questions; **yes** in the strength table of the ready analyses (`orgRows`) | Only the four ΗΚΑΙ numbers. No people |
| Messages (`proposals`, `ordersOut`, `ordersIn`) | state | **no** | Nothing |

## 8. What analytics ignores today and should not

In order of the value for a decision:

1. `dutyHand`, `baseline`, `dutyOnce`: without them a per-man duty total does not agree with «Έλεγχος υπηρεσιών».
2. Automatic exit holders: without them the exit numbers are low for a unit that uses the setting.
3. `skips` as rows and the benefit measures: they explain why some men carry more duties.
4. `cadreGrants`: leave left for the cadre.
5. Rule breaks (`ruleBreaks`) and the leave checks (`src/core/leaves/check.ts`): the app calculates them and analytics
   cannot count them.
6. The moves of a soldier as rows (arrivals, departures, secondments by month).
7. Made papers per day (outside the state today).

## 9. What must stay out

Private fields (ΑΜΚΑ, ΑΦΜ, IBAN, phone, e-mail, family fields, blood group) are never a group or a number
(`PERSON_USE` in `registry.ts`; `personFields.ts`). They can be a column of a people table only where Έντυπα already
allows them as a column (`src/core/reports/fields.ts`). Free text (notes, remarks, reasons typed by hand) is never a
group.
