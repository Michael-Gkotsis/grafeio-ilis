# Phase 4: the redesign plan

Written 22/12/2026. It stands on the audit (01 to 04), the answers of Michael (06) and the research (07).
It describes what the new «Αναλύσεις» does. It does not fix where each part sits on the screen: Phase 5 proposes at
least three to four layouts for that. Nothing in the app's source changed. Paths are from the repo root.

## 0. The plan in one page

- **One page, not nine.** «Αναλύσεις» is one table that the user sets, with a short summary above it. Everything else
  (columns, rows, filters, meaning of a number, the people behind a number, saved views) opens next to the table and
  closes again.
- **Three questions make a table, the same three as Έντυπα › «+ Πίνακας»:** what is a row, who goes in, which columns.
  Analytics adds a fourth: which days.
- **One catalogue of numbers** for analytics and for «Πίνακας με αριθμούς» of Έντυπα. Each number has one meaning,
  one sentence that explains it, and the name of the page that shows the same number.
- **A view** is a table set-up with a name. The app gives eight ready views. The user copies, changes and saves his own.
- **Tables first.** A chart is a second look at the same rows.
- **No number without a decision.** The catalogue has 41 numbers (section 3). Today the app has 26 δείκτες and about
  70 ready numbers that overlap.

## 1. The questions that analytics must answer

Michael's answer 3: duty fairness, usable men and absences are equal, and no subject comes first. So the order below is
not a rank of the subjects. It is the order of how often a reader asks (answer 2: every day; answer 1: the sergeant,
the commander and the office above).

| # | The question | Who asks | How often | The ready view that answers it (section 4.8) |
|---|---|---|---|---|
| 1 | How many men do I have today, and how many can I use now? | Sergeant, commander | Every day | «Ο μήνας μέρα με τη μέρα» (the row of today), «Σήμερα ανά θάλαμο» |
| 2 | Who is away, until when, and who comes back? | Sergeant | Every day | «Οι επόμενες 14 μέρες», «Απουσίες του μήνα ανά στρατιώτη» |
| 3 | Are tomorrow's and the next days' seats covered? | Sergeant | Every day | «Οι επόμενες 14 μέρες» |
| 4 | Who has done more duties and who fewer, and why? | Sergeant, commander | Every week | «Υπηρεσίες του μήνα ανά στρατιώτη» |
| 5 | Do the rooms (or platoons) carry the same load per man? | Commander | Every week | «Υπηρεσίες του μήνα ανά θάλαμο» |
| 6 | Who took the ΣΚ and holiday duties? | Sergeant | Every week | «Υπηρεσίες του μήνα ανά στρατιώτη» |
| 7 | How many days was each man away this month, and for what? | Commander | Every month | «Απουσίες του μήνα ανά στρατιώτη» |
| 8 | Who has leave left, and who leaves the unit soon? | Sergeant | Every month | «Απουσίες του μήνα ανά στρατιώτη» (columns «Υπόλοιπο κανονικής», «Μέρες ως την απόλυση») |
| 9 | How do the offices below compare today and this month? | Office above | Every day | «Όλη η Μονάδα σήμερα» |
| 10 | Which records have gaps (no room, no weapon number, no ΑΣΜ, no phone, no IBAN)? | Sergeant | Sometimes | «Κενά στοιχεία» |
| 11 | Any other count from the data of the app (exits, penalties, medical, weapons, vehicles) | Any | Sometimes | No ready view: the user makes a table from that source (answer 4) |

A question that is not in this list gets no ready view and no number in the summary.

Michael 22/12 10:00: the office above reads analytics on its own PC ("They view analytics in their own pc"). So that
reader works in «Όλη η Μονάδα» and in the view of one office below, from the copies that the offices send. Question 9
is a daily question of the screen, not of a paper, and the age of each office's data («Στοιχεία ως») must always show.

## 2. Information architecture

### 2.1 The parts of the page

| Part | What it does | Always in view? |
|---|---|---|
| **Προβολή** (the name of the open view) | Shows which view is open, with the word «αλλαγμένη» when it has changes that are not saved. Opens the list of views | Yes |
| **Στοιχεία ως** | «Στοιχεία ως Τρ 22/12/2026 09:41». In «Όλη η Μονάδα»: the oldest office, «2ος Λόχος: 19/12» | Yes |
| **Σύνοψη** | At most three sentences made from the open view (section 2.3). The user can close it | Until closed |
| **Συγκρίνονται** | Chips for the things that are compared, and «+ Πρόσθεσε». Empty at the start (answer 13) | Only when the user adds one |
| **Γραμμή προβολής** | «Γραμμές · Στήλες 8 από 31 · Φίλτρα 2 · Ταξινόμηση · Περίοδος». Each word opens its panel | Yes |
| **Ενότητες** | The names of the column sections; a press scrolls the table to that section | When the table has two or more sections |
| **Ο πίνακας** | Section 4 | Yes |
| **Το χαρτί** | «Αποθήκευση σε Excel», «Εκτύπωση», «Βάλ' το σε έντυπο…», and the switch «Πίνακας / Γράφημα» | Yes |

Things that open next to the table and close again:

| Panel | Opens from | Holds |
|---|---|---|
| Προβολές | The view name | Ready views, my views, views of other desks, views from the office above; copy, rename, delete, «Άνοιγε πρώτη» |
| Γραμμές | The view bar | What a row is (section 4.1), groups, rows hidden by hand |
| Στήλες | The view bar | Every possible column in its section: tick, search, ▲ ▼, «Τι σημαίνει», «+ Δική μου στήλη» |
| Φίλτρα | The view bar | The conditions in use and «+ Πρόσθεσε όρο» (section 5.3) |
| Περίοδος | The view bar | The four periods, the free range, the look-ahead (section 6) |
| Τι σημαίνει | A column heading, a line of the «Στήλες» panel | The explanation of one number (section 3.1) |
| Ποιοι είναι | A press on any number | The records behind the number (section 4.7) |

### 2.2 How the user moves

- The menu row «Αναλύσεις» always opens the table, on the view marked «Άνοιγε πρώτη». There are no inner pages and no
  "back" links. Esc closes the open panel and gives the focus back to its button.
- A panel never covers the whole table. The table changes while the panel is open, so the user sees what a tick does
  (research, section 3.2).
- From a person in «Ποιοι είναι» the user opens the soldier card, as on every other page.
- From a number, «Τι σημαίνει» names the page that shows the same number, with a link to it.

### 2.3 The summary

Up to three sentences, one for each section of the table that shows, in the order of the sections. No fixed subject
(answer 3). Each sentence is one of four fixed forms, and each opens the rows it speaks of:

| Form | Example | Shows when |
|---|---|---|
| Highest and lowest of the sorted column | «Περισσότερες υπηρεσίες: ΠΑΠΑΣ Γ. (9). Λιγότερες: ΝΙΚΑΣ Α. (2).» | Rows are people or groups; 3 or more rows; highest ≠ lowest |
| How many rows are at zero | «12 στρατιώτες δεν έκαναν υπηρεσία τον Δεκέμβριο.» | A count column has rows at 0 |
| The row of today | «Σήμερα: 137 παρόντες από 139, 2 απόντες, 96 ελεύθεροι.» | Rows are days and the period holds today |
| How far a group is from the rest | «Ο Θ3 έχει 3,4 υπηρεσίες ανά άτομο· οι άλλοι θάλαμοι από 2,6 ως 2,9.» | Rows are groups; one group is outside the range of the others |

No sentence compares with another period unless the user added that comparison. No sentence judges («καλό», «κακό»).
If no form applies, the summary does not show: no empty box.

## 3. The metric catalogue

### 3.1 What every number carries

Each number of the catalogue has the same six items. The panel «Τι σημαίνει» shows them in this order:

1. The Greek name (one or two words, as a column heading).
2. One sentence that a clerk understands.
3. How it is counted, in words, with the numbers of the open row as an example: «9 = 7 σε θέσεις + 2 γραμμένες με το χέρι».
4. Which page shows the same number, with a link.
5. Of which kind it is: **«της μέρας»** (the state on one day) or **«του διαστήματος»** (counted over the period).
6. What it does not count, when a reader could think it does.

Two rules for every number:

- **A number «της μέρας» is never added over days.** In a period view it shows the value of the reference day (today
  when the period holds today, else the last day of the period). The heading says the day: «Παρόντες · 22/12».
  With days as rows, each row has its own day.
- **A total is counted on the whole, never added from the rows** (research 3.4). A man in two groups counts once in
  the total. A ratio of the total is the ratio of the totals.

The time of a count «της μέρας» follows the page «Δύναμη» (`strengthAt`, `src/core/duty/presence.ts:140`): today = now,
another day = the hour of the ΗΚΑΙ (`rules.hkTime`, 08:00). «Τι σημαίνει» says the hour.

### 3.2 Δύναμη (numbers «της μέρας», soldiers)

Michael's answer 9: these words mean what «Σήμερα» and «Δύναμη» mean. The source column names the counter that the
number must call, so that it cannot differ from its page.

| Greek name | The sentence | Formula | Source in the app | Same number on | Decision it supports |
|---|---|---|---|---|---|
| Δύναμη | Οι στρατιώτες που ανήκουν στη μονάδα εκείνη τη μέρα. | Active soldiers in the strength | `strengthView` total (`src/core/outs/strengthView.ts:171`); number `str.total` (`src/core/reports/metrics.ts`) | Σήμερα, Δύναμη | The base of every other number |
| Παρόντες | Όσοι είναι στο στρατόπεδο και δεν είναι κωλυόμενοι. | Δύναμη − Απόντες − Κωλυόμενοι | `str.present` | Δύναμη (see risk R1 for «Σήμερα») | How many men are here |
| Κωλυόμενοι | Όσοι έχουν δήλωση κωλυόμενου που τους βγάζει από τους παρόντες, και όσοι είναι σε ΣΤΕΠ. | Declared prevented that are taken off the present + ΣΤΕΠ | `str.kol` (`kolView`, `src/core/duty/kolyomenoi.ts:54`) | Δύναμη (see R1) | Who is here but cannot be used |
| Απόντες | Όσοι λείπουν: άδεια, νοσοκομείο, έξοδος ή ΔΝ. | Soldiers with an absence at the hour of the count, each once (`Status.top`) | `str.away` | Σήμερα, Δύναμη | Who is not here |
| Σε υπηρεσία | Οι στρατιώτες που έχουν θέση υπηρεσίας τη μέρα. | Soldiers who hold a seat of the day | `duty.people`, soldiers only (`dutyPicks`) | Υπηρεσίες › Θέσεις (the filled seats of the day) | Who is busy |
| **Ελεύθεροι** (new, answer 10) | Οι παρόντες που δεν έχουν υπηρεσία τη μέρα. | Παρόντες − (Σε υπηρεσία that are also Παρόντες) | New: the two counters above | No page today | How many men I can give a task now |
| Σε άδεια | Όσοι είναι σε άδεια τη μέρα. | Soldiers with a status of the category «Άδειες» (`TYPES.cat === 'abs'`) in force | `cat.abs` (`src/core/reports/metrics.ts:146`) | The number on the menu row «Άδειες» (`statusCounts`, `src/renderer/pages/statuses/model/view.ts:44`; it counts records, so a man with two records counts twice there) | May I approve one more leave |
| Αιτήσεις που περιμένουν | Οι αιτήσεις που δεν έχουν απάντηση. | Waiting requests of active soldiers | `req.waiting` (`isWaiting`, `src/core/model/records.ts:147`) | The number on the menu row «Αιτήσεις» (same file) | Answer them |

The ΗΚΑΙ numbers are separate numbers with «ΗΚΑΙ» in the name (answer 9). They count soldiers and cadre at 08:00.

| Greek name | The sentence | Formula | Source | Same number on | Decision |
|---|---|---|---|---|---|
| ΗΚΑΙ: Δύναμη | Στρατιώτες και στελέχη, όπως τους γράφει η ΗΚΑΙ. | `total` of `hkaiCounts` | `hk.total` (`src/core/duty/hkaiCount.ts:190`) | ΗΚΑΙ, «Συγκεντρωτική δύναμη», «Όλη η Μονάδα» | Check the paper before it leaves |
| ΗΚΑΙ: Κωλυόμενοι | Όσοι είναι σε στήλη κωλυομένων της ΗΚΑΙ: υπηρεσία, ΕΥ, ποινή και οι άλλες. | `kol` | `hk.kol` | Same | Same |
| ΗΚΑΙ: Απόντες | Όσοι είναι σε στήλη απόντων της ΗΚΑΙ. | `apo` | `hk.apo` | Same | Same |
| ΗΚΑΙ: Διαθέσιμοι | Δύναμη της ΗΚΑΙ χωρίς τους απόντες. Οι κωλυόμενοι είναι μέσα. | `total − apo` | `hk.avail` | Same | Same; the only numbers that an office with no app sends |

In a Λόχος the word is ΗΚΑΛ and in a Πυροβολαρχία ΗΚΑΠ (`HK()`, `src/core/model/unit.ts`).

### 3.3 Υπηρεσίες (numbers «του διαστήματος», unless marked)

Every duty total of a man comes from the counter of «Έλεγχος υπηρεσιών» (`dutyStats`, `src/core/duty/dutyStats.ts:60`),
so it counts a day with two duties once when the user said «Μετρά για 1», and it adds the totals written by hand.

| Greek name | The sentence | Formula | Source | Same number on | Decision |
|---|---|---|---|---|---|
| Υπηρεσίες | Πόσες υπηρεσίες έκανε στο διάστημα. | `DutyStat.total` of the days of the period | `dutyStats`, `monthStats` | Υπηρεσίες › Έλεγχος, column «ΣΥΝ.»; the Excel «Έλεγχος υπηρεσιών» | Who is owed a rest, who is next |
| ΣΚ και αργίες | Πόσες από αυτές ήταν Σάββατο, Κυριακή ή αργία. | `DutyStat.hol` | Same | The weekend order of «Επόμενος» (`fairOf`) | Who gets the next weekend duty |
| Ανά υπηρεσία | Πόσες έκανε σε κάθε υπηρεσία (μία στήλη για κάθε υπηρεσία). | `DutyStat.byKind` | Same | Υπηρεσίες › Έλεγχος, the duty columns | Who always gets the same duty |
| Διαφορά από τον μέσο όρο | Πόσες υπηρεσίες πάνω ή κάτω από τον μέσο στρατιώτη που κάνει υπηρεσίες. | Υπηρεσίες − mean of the soldiers in the strength without «Καμία υπηρεσία» | `dutyStats` + `noDutySet` (`src/core/duty/whoDoes.ts`) | The end line of «Συμπλήρωση μήνα…» («Από X ως Y υπηρεσίες ο καθένας», `monthSpread`) | Is the month fair |
| Μέρες που μπορούσε | Πόσες μέρες του διαστήματος μπορούσε να κάνει υπηρεσία (όχι σε άδεια, νοσοκομείο, ΕΥ, ΣΤΕΠ). | `availDays` (`src/core/duty/fairness.ts:192`) | Same rule as the fairness order | No screen shows it today; the fairness order uses it | Explains a low count: he was away |
| Μέρες από την τελευταία | Πόσες μέρες πέρασαν από την τελευταία του υπηρεσία. Number «της μέρας». | Reference day − `DutyStat.last` | `dutyStats` | The seat picker («Γιατί πρώτος», `orderWhy.ts`) | Who has not served for long |
| Υπηρεσίες ανά άτομο (rows = groups) | Οι υπηρεσίες της ομάδας διά τους στρατιώτες της που κάνουν υπηρεσίες. | Sum of Υπηρεσίες ÷ men of the group without «Καμία υπηρεσία» | `dutyStats` | No screen today (the rule of the old finding `roomMean`) | Do the rooms carry the same load |
| Κενές θέσεις (rows = days or services) | Οι θέσεις που δεν έχουν άνθρωπο. | Seats of the day − filled seats | `duty.empty` (`postsOn`), `emptyOn` | The day strip of Υπηρεσίες › Θέσεις; the menu badge (tomorrow) | Fill them |

Two limits that «Τι σημαίνει» must say (they come from how the app stores the data):

- A total written by hand («Γράψε με το χέρι») belongs to a whole month. A period that cuts a month counts the hand
  total only when the whole month is inside the period.
- The duties before the app (`baseline`) have no date. They count only in the period «Όλη η σειρά ΕΣΣΟ».

### 3.4 Άδειες και απουσίες

| Greek name | The sentence | Formula | Source | Same number on | Decision |
|---|---|---|---|---|---|
| Μέρες απουσίας | Πόσες μέρες του διαστήματος έλειπε. Κάθε μέρα μετρά μία φορά. | Days of the period with an absence, overlaps once | `daysOfStatuses` (`src/core/leaves/service.ts:40`) over the absent kinds | No screen shows a period sum today | Who is away most |
| Μέρες άδειας | Πόσες από αυτές ήταν άδεια. | Same, leave kinds only | Same | Soldier card › Διοικητικά › Άδειες («πήρε»), for the year (`usedDays`) | Leave given per man |
| Μέρες ιατρικού | Πόσες μέρες είχε ιατρικό (ΕΥ, ΕΑ, νοσοκομείο και τα δικά σου). | Same, medical kinds | Same | Καταστάσεις › Ιατρικά lists the records | Who is often unfit |
| Ποινές | Πόσες ποινές πήρε στο διάστημα. | Penalty records that start in the period | `statuses`, category Ποινές | Καταστάσεις › Ποινές lists the records | Discipline by room or series |
| Υπόλοιπο κανονικής | Πόσες μέρες κανονικής άδειας του μένουν. Number «της μέρας». | Right − taken | `leaveFacts` (`src/core/leaves/facts.ts`), `balanceOf` | Soldier card › Διοικητικά › Άδειες | Who must take leave before he leaves |
| Υπόλοιπο ΤΑΠ | Το ίδιο για την ΤΑΠ (μόνο σε παραμεθόριο). | Same | Same | Same | Same |
| Μέρες ως την απόλυση | Πόσες μέρες μένουν ως τη μέρα απόλυσης. Number «της μέρας». | `dischargeDay` − reference day | `src/core/leaves/discharge.ts` | Soldier card › «Θητεία και απόλυση»; «Λήξεις» | Plan the leaves and the duties of the last weeks |

### 3.5 Οι επόμενες μέρες (look-ahead, answer 14; rows = days)

| Greek name | The sentence | Formula | Source | Same number on | Decision |
|---|---|---|---|---|---|
| Φεύγουν | Πόσοι αρχίζουν άδεια ή άλλη απουσία εκείνη τη μέρα. | Absences with `from` = the day | `statuses` | Καταστάσεις › Άδειες (future) | Papers and seats to change |
| Γυρίζουν | Πόσοι τελειώνουν απουσία εκείνη τη μέρα. | Rows of `endsOf` that end on the day (`src/core/ends/ends.ts:153`) | Same | «Λήξεις» | Who comes back into the duty pool |
| Απολύονται | Πόσοι απολύονται εκείνη τη μέρα. | `dischargeEnds` + planned moves out | `src/core/ends/dischargeEnds.ts` | «Λήξεις»; the job «Απολύονται αύριο» of «Σήμερα» | The strength of next week |
| Θα λείπουν | Πόσοι έχουν ήδη γραμμένη απουσία για εκείνη τη μέρα. | Soldiers with an absence that covers the day | `statusesOn` (`src/core/duty/statuses.ts`) | Δύναμη, when the user moves it to that day | May I approve one more leave on that day |
| Κενές θέσεις | As 3.3 | | | | Fill them before the day comes |

A look-ahead number is what the app knows today. «Τι σημαίνει» says: «Μετρά μόνο όσα είναι ήδη γραμμένα.»

### 3.6 Στελέχη

Answer 9 keeps the main words for soldiers. The cadre have their own source (rows = cadre) and four numbers.

| Greek name | The sentence | Source | Same number on |
|---|---|---|---|
| Στελέχη | Τα ενεργά στελέχη. | `cadre.all` | Δύναμη › Στελέχη |
| Στελέχη απόντες | Τα στελέχη που λείπουν τη μέρα. | `cadre.apo` (`cadreClassify`) | Δύναμη › Στελέχη |
| Υπηρεσίες στελέχους | Πόσες υπηρεσίες έκανε στο διάστημα (το «ΑΥΔΜ/ΕΕΑΣ» της ίδιας μέρας μετρά όπως απάντησες). | `cadreCheckTotal` (`src/core/cadre/checkRoster.ts:65`) | Στελέχη › Υπηρεσίες στελεχών |
| Μέρες απουσίας στελέχους | Πόσες μέρες του διαστήματος έλειπε. | `cadreAbs`, overlaps once | Στελέχη › Πρόγραμμα αδειών (the grid) |

### 3.7 The smaller sources (answer 4: tables only, not in the summary)

| Source | Numbers | Same number on | Decision |
|---|---|---|---|
| Έξοδοι | «Έξοδοι» (in the period, with the automatic exit holders when the setting is on: `withAutoOuts`), «Μέρες από την τελευταία έξοδο» | The paper «Εξοδούχοι» | Who has not been out |
| Όπλα | «Όπλα εκτός» (now: `weaponsOut`), «Χωρίς όπλο» (`w.without`) | Οπλισμός; «Σήμερα» | Weapons to get back; numbers to give |
| Οχήματα | «Συντήρηση σε N μέρες», «Χιλιόμετρα στο διάστημα» (from the km events, not the meter) | Οχήματα | Book a service |
| Κενά στοιχεία | «Χωρίς <πεδίο>»: one number for each field the user ticks (room, weapon number, ΑΣΜ, phone, IBAN, ΑΜΚΑ…) | No screen today | Complete the records |

«Κενά στοιχεία» is where the private fields enter (answer 19): a private field gives the count «έχει / δεν έχει» and
can be a term of an own column. Its value never shows in a cell, a group heading or a list of people.

### 3.8 Own columns (answer 21)

An own column is a formula on the columns of the catalogue with + − × ÷ and «% του…». Example: «ΣΚ και αργίες ÷
Υπηρεσίες» as a percentage. It has a name and the user's own sentence for «Τι σημαίνει»; the app adds the formula in
words under it. A division by zero shows «—».

## 4. The table that the user sets

### 4.1 What a row can be

First the source (the question of Έντυπα «Ποιους αφορά», section 5.1), then one switch (answer 7). The first word of
the switch is the name of the source.

| Switch | A row is | Choices |
|---|---|---|
| **Στρατιώτες** (or Στελέχη, Όπλα, Οχήματα… by source) | One record of the source | Optional «Ομαδοποίηση κατά»: the rows stand under group lines with their own sums |
| **Ομάδες** | One group | Θάλαμος, Ουλαμός, Βαθμός, ΕΣΣΟ, Σ.Ι., Ειδικότητα, Πόστο, Υπηρεσία, Είδος κατάστασης, a list field of «Δικά μου πεδία», Γραφείο (in «Όλη η Μονάδα»), or «Όλο το γραφείο» (one row). Up to two levels (Ουλαμός › Θάλαμος). A row opens to its people |
| **Χρόνος** | One day, week or month | The days of the period; today is marked; a week or month that is only partly inside the period says so |

### 4.2 What a column can be

| Kind | From | Note |
|---|---|---|
| A fact of the row | The fields of Έντυπα (`FIELDS`, `src/core/reports/fields.ts`): βαθμός, θάλαμος, ΕΣΣΟ, Σ.Ι.… | Only for rows that are records |
| A number of the catalogue | Section 3 | For every kind of row |
| An own field | «Δικά μου πεδία» (`of:` columns, `src/core/reports/ownCols.ts`) | Not in «Όλη η Μονάδα»: each office has its own fields |
| An own column | Section 3.8 | |
| A split of one number | «Ανάλυσε τη στήλη ανά…»: one number across the values of one category (Υπηρεσίες ανά υπηρεσία) | One split in a table |
| A compared thing | A chip of «Συγκρίνονται» (4.6) | |

Columns stand in sections with a name (Δύναμη, Υπηρεσίες, Άδειες και απουσίες…). A section closes to its first column.
At most 40 columns show; the panel says «40 από 52» and why.

### 4.3 Show, hide, reorder

- **Columns**: tick boxes in the «Στήλες» panel; ▲ ▼ move a column inside its section and a section among sections.
  The counter «Στήλες 8 από 31» is on the view bar. A drag also works but is never needed (WCAG 2.5.7).
- **Rows by rule**: the filters (5.3), and a filter on any column from its heading: «Υπηρεσίες: 0», «≥ 5».
- **Rows by hand** (Michael: "also which rows are shown"): tick rows, then «Κρύψε» or «Μόνο αυτές». The counter says
  «137 από 139 · 2 κρυμμένες με το χέρι», with «Δείξε τες». A view remembers them.
- **Order of rows**: a press on a heading sorts (up, down, off); a second key with Shift. Rows that are groups can also
  take a hand order with ▲ ▼ (rooms in the order of the building). Rows that are people or days only sort.
- **Sum row**: «Σύνολο» for the rows that show; it says how many («Σύνολο 137 στρατιωτών»). Group lines carry their
  own sums. The mean that «Διαφορά από τον μέσο όρο» uses is the mean of the office and does not move when rows hide.

### 4.4 A cell

- A number is right-aligned with the same decimals in its column; no value is «—», never 0 (research 6.4).
- A yes/no fact is a word («Ναι», «Όχι»), not a colour or a mark alone.
- The user can turn on a bar in one number column, drawn from 0, with the number still written.
- A press (or Enter) on any number opens «Ποιοι είναι» (4.7).
- The first column (the name of the row) and the heading row stay in view while the table scrolls.

### 4.5 «Γραμμές ⇄ Στήλες»

One button turns the table (research 2.3). It is on when the table has few rows (up to about 12): a view by group, by
«Όλο το γραφείο», or with compare chips. The numbers then stand as rows under their section lines and the groups or
the compared things stand as columns, as on the reference page.

### 4.6 «Συγκρίνονται» (answers 8 and 13)

Nothing is compared until the user adds a chip. Each chip adds one column group, and the screen names the base in the
heading. With chips the table opens turned (4.5).

| Chip | What it adds | Limit |
|---|---|---|
| Θάλαμος or Ουλαμός | The numbers of that room | Up to 8 chips of all kinds together |
| Σειρά ΕΣΣΟ | The numbers of that series | |
| Περίοδος | The same numbers for another period: «Νοέμβριος», «ίδιες μέρες πέρσι». The heading says the days | Numbers «του διαστήματος» only |
| Γραφείο | The numbers of an office below | Only with offices below |
| Στρατιώτης | The numbers of one man | Two to four men; see risk R6 |

An optional column «Διαφορά» shows the second thing minus the first, in the same unit; never a percent of a percent.

### 4.7 From a number to the records behind it

A press on a number opens «Ποιοι είναι»: the title repeats the row, the column and the period («Θ3 · Υπηρεσίες ·
Δεκέμβριος · 51»), then the records that make the number: for people, rank, name and the value of each; for duties,
the day, the seat and the man; for absences, the kind, from and until. A hand total shows as a line «Γραμμένες με το
χέρι: 2». The list adds up to the number, and says so. From it: open the card of a man, «Άνοιξε ως πίνακα» (a new
unsaved view with these rows), Excel. A number with no records behind it (an ΗΚΑΙ number of an office with no app)
says «Το γραφείο στέλνει μόνο νούμερα.»

### 4.8 Saved views

A view holds: the source, the kind of row and its groups, the columns with their order and sections, the split, the
filters, the rows hidden by hand, the sort, the compare chips, the period, the bar, and table or chart. The nine rules
of the research (07, section 3.3) apply. In short: a ready view cannot be changed, only copied; «Αποθήκευση» writes
over my view and «Αποθήκευση ως…» makes a new one; a changed view shows the word «αλλαγμένη»; «Επαναφορά» puts it back;
one view is marked «Άνοιγε πρώτη».

The ready views (the defaults of a first-time user):

| Ready view | Rows | Columns | Period |
|---|---|---|---|
| **Ο μήνας μέρα με τη μέρα** (opens first) | Days | Δύναμη: Παρόντες, Απόντες, Ελεύθεροι · Υπηρεσίες: Σε υπηρεσία, Κενές θέσεις · Άδειες: Σε άδεια, Φεύγουν, Γυρίζουν | This month; the row of today is marked and in view |
| Σήμερα ανά θάλαμο | Rooms | Δύναμη, Παρόντες, Κωλυόμενοι, Απόντες, Σε υπηρεσία, Ελεύθεροι | Today |
| Υπηρεσίες του μήνα ανά στρατιώτη | Soldiers under their room | Υπηρεσίες, ΣΚ και αργίες, Διαφορά από τον μέσο όρο, Μέρες που μπορούσε, Μέρες από την τελευταία | This month |
| Υπηρεσίες του μήνα ανά θάλαμο | Rooms | Στρατιώτες, Υπηρεσίες, Υπηρεσίες ανά άτομο, ΣΚ και αργίες | This month |
| Απουσίες του μήνα ανά στρατιώτη | Soldiers | Μέρες απουσίας, Μέρες άδειας, Μέρες ιατρικού, Ποινές, Υπόλοιπο κανονικής, Μέρες ως την απόλυση | This month |
| Οι επόμενες 14 μέρες | Days | Φεύγουν, Γυρίζουν, Απολύονται, Θα λείπουν, Κενές θέσεις | From tomorrow |
| Όλη η Μονάδα σήμερα (only with offices below) | Offices | ΗΚΑΙ: Δύναμη, Κωλυόμενοι, Απόντες, Διαθέσιμοι · Παρόντες, Ελεύθεροι where the office has the app | Today |
| Κενά στοιχεία | «Όλο το γραφείο», turned | Χωρίς θάλαμο, Χωρίς αριθμό όπλου, Χωρίς ΑΣΜ, Χωρίς τηλέφωνο, Χωρίς IBAN | Today |

Why «Ο μήνας μέρα με τη μέρα» opens first: it meets four answers at once. The period is the month (answer 11). The
daily reader sees today without a change of period (answer 2). The three subjects stand side by side as three
sections, none first (answer 3). It is a plain table (answer 6).

### 4.9 Excel, print, «Βάλ' το σε έντυπο…» (answer 15)

All three write what the table shows: the same rows, columns, order and sums. Each carries the name of the view, the
period, the filters in words and «Στοιχεία ως…», so that a reader who did not make the view can read it (answers 1
and 2).

| Output | How | Exists today? |
|---|---|---|
| Αποθήκευση σε Excel | One sheet with the table, in CAPITALS as every Excel of the app (rule 2 of CLAUDE.md), and a second sheet «ΤΙ ΣΗΜΑΙΝΕΙ» with the sentence of each column | Yes, for the old answer (`exportAnalysis`, `src/main/excelAnalysis.ts`); the second sheet is new |
| Εκτύπωση | The same file, written to a temp folder, opens in the print window of the app; no file stays in the papers folder | **New.** The path exists for Έντυπα «Μόνο εκτύπωση» (`writeTempPrint`, `src/main/features/reports/printOnly.ts`; `printPreview`) |
| Βάλ' το σε έντυπο… | The table becomes a table of a form of Έντυπα and fills again at each export | Yes (`src/renderer/features/ana-to-form`, `Report.ana`); it must learn the new shape of a view |

A wide table prints on a lying A4 page; the print window already picks the page set-up so that the letters stay 7 pt or
more (`firstProposal`, `src/main/shared/print/proposal.ts`). A table too wide for that says so before it prints.

The chart prints and saves as a picture under its table, never alone.

## 5. Data sourcing: one system with Έντυπα

The user who has added a «Πίνακας» in Έντυπα (document 03) already knows the three steps. Analytics uses the same
steps, the same words and the same lists.

| Step | Έντυπα › «+ Πίνακας» | «Αναλύσεις» |
|---|---|---|
| 1. What is a row | «Ποιους αφορά»: 7 kinds with today's count | «Γραμμές»: the same kinds as sources, then the switch of 4.1 |
| 2. Who goes in | «Ποιοι μπαίνουν»: the conditions in use as rows, «+ Πρόσθεσε όρο», groups with «Ή» | «Φίλτρα»: the same conditions, the same words, the same «Ή» groups |
| 3. Which columns | «Στήλες»: fields in groups with a search | «Στήλες»: the same fields in the same groups, and the numbers of the catalogue |
| 4. Which day | The day of the paper | «Περίοδος» (new in analytics) |
| The result | The paper at the right, live | The table, live |
| Save | A form with a name | A view with a name |

### 5.1 Sources

| Source (as the kinds of Έντυπα, `REP_KINDS`, `src/core/reports/kinds.ts`) | A record is | Kind in Έντυπα |
|---|---|---|
| Στρατιώτες | One soldier | `people` |
| Στελέχη | One cadre member | `cadre` |
| Καταστάσεις (άδειες, ιατρικά, ποινές, αιτήσεις) | One record | `status` |
| Υπηρεσίες | One seat of one day | `duty` |
| Όπλα | One weapon | `weapon` |
| Κινήσεις όπλων | One move | `wmove` |
| Έξοδοι | One exit | New as a kind; today a status category |
| Οχήματα | One vehicle | New as a kind |

The 16 sources of the engine of today (`SOURCE_IDS`, `src/core/analytics/types.ts`) go behind these eight names. The
user never sees an engine name.

### 5.2 What the two features share (one list each, read by both)

1. The kinds of row.
2. The fields and their groups (`FIELDS`; today analytics has its own list in `src/core/analytics/personFields.ts`).
3. The conditions with their Greek yes and no words (`REP_CONDS`, `src/core/reports/conds.ts`).
4. The catalogue of numbers of section 3. «Πίνακας με αριθμούς» of Έντυπα reads the same catalogue, so a number has one
   name and one sentence in both places (today: `metricsOf` with about 70 numbers and `measureCat.ts` with 26).
5. The own fields («Δικά μου πεδία»).

### 5.3 What analytics adds, and the one trap

- **The period.** A condition of Έντυπα is judged for one day («Παρών τη μέρα»). In analytics each such condition says
  its day in words: «Παρών σήμερα (22/12)». Where a period form makes sense it is a second answer of the same row:
  «Έλειψε έστω μία μέρα του διαστήματος».
- **Counted columns** for a record, **groups as rows**, **views**.
- The trap: a table of analytics that goes into a form («Βάλ' το σε έντυπο…») fills for the day of the paper. Its period
  is then counted back from that day («ο μήνας της μέρας»), as today (`rangeFor`, `src/core/analytics/anaPer.ts`).

## 6. Global filters

Three filters stand above the view and act on every part: the summary, the table, the chart, «Ποιοι είναι», the Excel
and the print. Nothing on the page may ignore one of them (today the period chips change the cards but not the tiles,
01-audit.md 3.2).

| Filter | Choices | Default |
|---|---|---|
| **Γραφείο** | My office; one office below (read only); «Όλη η Μονάδα». It is the switch that the top bar already has (`ScopeSwitch`) | My office |
| **Περίοδος** | «Αυτός ο μήνας», «3 μήνες», «Όλη η σειρά ΕΣΣΟ» (from the first day of the running series, `settings.essos`), «Από … ως …», and «Οι επόμενες 7 / 14 / 30 μέρες». ◂ ▸ move a month. A view of one day has «Σήμερα» | «Αυτός ο μήνας» (answer 11) |
| **Ποιοι** | The filters of 5.3. In a unit that also works as a centre: «Οργανική / ΕΣΣΟ / Όλοι» (`EssoSplit`) | All |

Rules:

- The view bar shows each filter in words all the time. A filter that leaves no rows shows «0» on its chip before the
  user takes it.
- A number «της μέρας» reads the reference day (3.1). The period does not change its meaning, only its day.
- In «Όλη η Μονάδα» each number says how old the data of the oldest office is; an office with no app gives only the
  four ΗΚΑΙ numbers and «—» elsewhere.
- «Καθάρισε τα φίλτρα» puts the three back to the saved state of the view.

## 7. Permissions

The app has no log-in and no roles: whoever sits at the PC sees all the data of the office. So "who sees what" is
decided by the office level, the desk and the kind of field.

| Case | What the reader can do |
|---|---|
| My office | Everything: make, change, save, share and delete my views |
| One office below, shown from its copy | Read every view on its data; make a view and save it as mine. No change to the data of that office (as every screen of that scope) |
| «Όλη η Μονάδα» | Read; the office is a row or a column (answer 17). Own fields are not offered (each office has its own) |
| An office with no app | Only its four ΗΚΑΙ numbers; no people, no «Ποιοι είναι» |
| A view of another desk of my office | Open and copy; only its desk changes it (as today, `canChange`, `src/core/analytics/share.ts:33`) |
| A view sent from the office above | Open and copy; read only |
| Sharing a view (answer 18) | «Μόνο εγώ», «Τα γραφεία του γραφείου μου», «Τα γραφεία από κάτω» |
| Private fields (answer 19) | Counts «έχει / δεν έχει» and terms of an own column. Never a value, a group or a row filter that would name a person by the value |
| Free text (notes, remarks) | Never a group or a column of analytics |

Open point for Michael (section 10, Q1): a private field that is a category (blood group, religion).

## 8. What is removed, and why

Michael's answers 20 and 22: nothing of the current page is kept, and the whole menu row is replaced.

| Removed | Why |
|---|---|
| The home «Δείκτες»: the left list, the six cards, the four tiles, the line «Σύγκριση με…» | Three comparison bases under one label; tiles that repeat «Σήμερα» with other numbers; almost no number on the first screen (01-audit.md 1, 3.2) |
| The page of one δείκτης | Its parts («Γιατί/Πού άλλαξε», «Ανά …», «Ποιοι είναι») become the table, its groups and «Ποιοι είναι» |
| «Η εικόνα της Ίλης» and the rules | The two findings a sergeant acts on stay in their own pages: empty seats in Υπηρεσίες and «Σήμερα», an old office in «Ανταλλαγή». The other three become plain tables (ready views) with no hidden rule |
| «Νέα ερώτηση…», the six kind cards, the five steps | 16 sources × 11 calculations × about 60 «Ανά…» (01-audit.md 3.4). Replaced by the three questions of Έντυπα |
| The answer page with 11 chart kinds and «Γιατί είναι γκρι» | Five chart kinds, each tied to a question; a kind that cannot be honest is not offered (07-research.md 5) |
| The six «Έτοιμες αναλύσεις» | Replaced by ready views. «Δικαιοσύνη υπηρεσιών» showed every room above the mean (01-audit.md 3.5) |
| «Δικό μου πεδίο» as a page | It becomes «+ Δική μου στήλη» inside the «Στήλες» panel, on the columns the user already sees |
| «Πίνακας ατόμων» as a hidden page | It is the main table now |
| The words δείκτης, πλακίδιο, ανάλυση, ερώτηση, έτοιμη ανάλυση, εικόνα, κανόνας, πεδίο | Three words remain: **πίνακας**, **στήλη**, **προβολή** |

Numbers that leave the catalogue:

| Number today | Why it leaves |
|---|---|
| Διαθέσιμοι (με στελέχη) as a percent | Its text is wrong and its name clashes with «Παρόντες». It stays only as «ΗΚΑΙ: Διαθέσιμοι», a count |
| Άτομα σε υπηρεσία; Έξοδοι μέσα στο διάστημα | Each repeats another number with another rule |
| Ένοπλες υπηρεσίες, Υπηρεσίες σε ΣΚ ή αργίες as totals of the unit | A total of the unit supports no decision; the number per man does («Ανά υπηρεσία», «ΣΚ και αργίες») |
| Αιτήσεις αδειών; Κινήσεις όπλων | No decision behind them |
| Χιλιόμετρα οχημάτων | It showed the meter, not the km of the period |
| Όπλα που βγήκαν και δεν γύρισαν | Replaced by «Όπλα εκτός», the number of Οπλισμός |
| Στελέχη as a number of a period | It is a number «της μέρας» |
| Χαρτιά που βγήκαν | Its text names papers that its source does not hold; the made papers live outside the stored state |
| The 11 calculations (Διάμεσος, % της στήλης…) | Words of a statistics tool. What remains: count, sum, per man, difference from the mean, and own columns |

What must still work after the change (data of users, rule 3 of CLAUDE.md): the kept analyses and the followed
δείκτες that a unit has saved, the sharing of them between desks and offices, and every form of Έντυπα that holds an
analytics table. Phase 6 says how each is carried over. Nothing a user saved may be lost.

## 9. Risks, and what I could not determine

| # | Risk | What I propose |
|---|---|---|
| R1 | **«Σήμερα» and «Δύναμη» do not agree with each other** on «Κωλυόμενοι» and «Παρόντες» (04, sections 2.1 and 2.2). Answer 9 says "as Σήμερα and Δύναμη", and that is two rules | Analytics follows the page «Δύναμη», because there Παρόντες + Κωλυόμενοι + Απόντες = Δύναμη always. A small fix of «Σήμερα» is outside this task. Michael decides (Q2) |
| R2 | «Ελεύθεροι»: "on duty" can mean "holds a seat of the day" or "is on his shift at this hour" | The plan uses "holds a seat of the day". It is simple and it agrees with Θέσεις. The second needs the hours of every seat (Q3) |
| R3 | Hand totals belong to a month and the old duties have no date (3.3). A free range cannot hold them exactly | Say it in «Τι σημαίνει» and in «Ποιοι είναι». Never guess a split |
| R4 | The duty counter serves months today (`monthStats`). A free range and a per-day count with «Μετρά για 1» need the same rule by day | A calculation change for Phase 6; a test must prove month view = «Έλεγχος υπηρεσιών» for every man |
| R5 | The three kinds of row in one switch have no example in the products I read (07, section 4) | The mockups of Phase 5 must make it clear without help |
| R6 | Man against man (answer 8) puts two names side by side on a paper that the office above may read | Chips of people are not saved in a view that is shared below or above, unless Michael says otherwise (Q4) |
| R7 | The summary sentences may become noise for a daily reader | Four forms only, a close button that the view remembers |
| R8 | Old saved analyses and δείκτες must stay readable | Phase 6; not all of them map onto a table (a chart of a distribution has no table form) |
| R9 | In «Όλη η Μονάδα» the soldier numbers (Παρόντες, Ελεύθεροι) need the full copy of each office; an office with no app has none | «—» with the reason in «Τι σημαίνει» |
| R10 | A wide table on a 1024 px screen and on A4 | Sections that close, a frozen first column, and the print check of 4.9. The mockups must show 1024×768 |
| R11 | Speed on the target PC (Atom, 2 GB) with 140 rows and a new number in every column | The engine of today answers a year in 12 to 30 ms on the build machine. Not measured on the target PC. Columns must fill one at a time, the rows staying in view |
| R12 | Nothing here is tested with a real clerk, on Windows 7, with a screen reader or on a real printer | Say so in every report |

Could not determine:

- If «Ουλαμός» is in use in the units, or only «Θάλαμος».

## 10. Questions that the plan leaves to Michael

They do not block the mockups. Each has my pick.

| # | Question | My pick |
|---|---|---|
| Q1 | A private field that is a category (blood group, religion): a count for each value, or only «έχει / δεν έχει»? | Only «έχει / δεν έχει». A count for each value shows the values as headings |
| Q2 | «Κωλυόμενοι» and «Παρόντες»: as the page «Δύναμη» counts them? | Yes (R1) |
| Q3 | «Ελεύθεροι»: no seat on the day, or not on shift at this hour? | No seat on the day (R2) |
| Q4 | A comparison of single men: may it be saved in a view that is shared with other offices? | No (R6) |
| Q5 | The view that opens first for a new user | «Ο μήνας μέρα με τη μέρα» (4.8) |

## 11. Changes after Michael's choice of layout 1 (22/12)

Michael chose layout 1 and asked for an easier way to set up and change a προβολή, more data, own columns with a name, and the numbers of «Πίνακας με αριθμούς» (his example: «Αποσπασμένοι»). The detailed mockups and `10-detailed-mockups.md` apply them. This section says what changes in the plan. Where it differs from a section above, this section wins.

| Plan section | Before | Now |
|---|---|---|
| 2.2 How the user moves | A list of views apart from the table | The view name is the switch: a press lists every view with a search box and the actions of a view |
| 3 Metric catalogue | 41 numbers | The whole list of Έντυπα › «Πίνακας με αριθμούς» (`metricsOf`, `src/core/reports/metrics.ts:55`) plus the new numbers of the plan: 113 numbers of a day in the mockup. For soldiers as rows: 71 columns in the mockup |
| 3 Metric catalogue | One line for each number | A family (status types, leave kinds, medical kinds, move reasons, services, Σ.Ι., ΗΚΑΙ columns) is one line «Μία στήλη για κάθε…» that opens |
| 3.8 Own columns | + − × ÷ and % | A name, six kinds (Άθροισμα, Διαφορά, Διαίρεση, Ποσοστό, Μέσος όρος, Δικός τύπος), a formula line of chips with brackets and numbers, «Αν … τότε», «% του συνόλου», «Μέσος όρος όλων», «Τρέχον άθροισμα», «Θέση στη σειρά», a trial, the user's own sentence for «Τι σημαίνει» |
| 4 The table | A small panel for each button of the bar | One panel «Ρύθμιση του πίνακα» with five tabs: Γραμμές, Στήλες, Φίλτρα, Ταξινόμηση, Περίοδος |
| 4 The table | Changes only in the panels | Also a menu on each column heading, and «+ Στήλη» as the last heading |
| 4.8 Saved views | «Νέα προβολή» not specified | One window: what a row is, the first columns, a name |
| 3.2 Δύναμη | No number for secondments | «Σε απόσπαση» (status `APS`, a number of «Πίνακας με αριθμούς» today) and the new «Αποσπασμένοι σε εμάς» (`Person.attached`, `src/core/model/person.ts:54`) |

**The rule "fewer, well-explained metrics" and the longer list.** The first screen stays small: a ready view shows 5 to 10 columns. The list is long, and each line must have «Τι σημαίνει». A number with no explanation does not enter the list. The text of these explanations is work of Phase 6.

**New risk R13.** A formula with «Αν … τότε», «Τρέχον άθροισμα» and «Θέση στη σειρά» needs more than the formula engine of the current «Αναλύσεις» gives (`src/core/analytics/formulaShape.ts`: + − × ÷, percentage, difference, mean). Phase 6 must say which of these keys are in the first version.

