# CLAUDE.md: rules for working in this repo (branch `main`)

"Γραφείο Λοχία" (grafeio-ilis): offline Electron desktop app for a Greek army squadron ("Ίλη") office:
personnel, duties, outs, medical, penalties, ΗΚΑΙ, and Excel/Word outputs filled from templates.
Target: Windows 7 x64, Intel Atom, 2 GB RAM, no internet. Runtime: Electron 22 = Chromium 108 / V8 10.8 / Node 16.17
(the last Electron for Win7). npm, TypeScript, React + htm. All user-facing texts (screens, Excel, Word, guide) are
Greek. Code comments on main are Greek too: match the file you edit.

## Commands (repo root; CI `.github/workflows/elegxos.yml` runs the first three on every PR)
- `npm run typecheck`: `tsc --noEmit` over src, test, bench. Must pass.
- `npm test`: vitest over `test/**/*.test.ts` (rules, Excel/Word output, print, UI render). Must pass.
- `npm run build`: esbuild main/preload/worker + vite renderer into `dist/`. Must pass.
- One test file: `npx vitest run test/<name>.test.ts`
- Optional checks: `npm run bench` (hot paths), `npm run bench:full` (main/db), `npm run bench:ui` (screen timings;
  headless Linux: `xvfb-run -a npm run bench:ui`), `npm run bench:golden` (writes every output and prints hashes).
  `npm run bench:screens` (headless: `xvfb-run -a npm run bench:screens`) opens every screen and tab in Electron at 1024×768
  and reports console errors and cut-off buttons. `SOAK_SEEDS=220 npx vitest run test/elegxos-2611-p8-soak.test.ts` = long 90-day soak.
- Never run `package:*`: releases are built by CI (`paketo.yml`) on every merge to main. Never build or attach
  zip/exe/deb packages.
- There is no linter or formatter on main.

## Hard rules
1. **Outputs and templates.** Never change on your own initiative the `templates/` files or what the app writes into
   Excel/Word: ΗΚΑΙ/ΗΚΑΛ, Ημερήσια Διαταγή (.docx), Υπηρεσίες/ΦΡΟΥΡΑ, Εξοδούχοι, Δυναμολόγιο; headings, columns, fonts,
   capitals, signatures, print layout, pagination. An output may change only as part of a feature Michael asked for;
   the PR says which outputs change. Never update a snapshot (`vitest -u`) or loosen an output test to make a PR pass.
2. Everything the app writes into Excel is in CAPITALS. Dates are shown dd/mm/yyyy. Seat codes are exact (e.g. `Θ1α`).
   One exception (Michael, 26/11): an ordinal keeps a lowercase ending: «1ο», «2η», «3ος», not «1Ο». The Excel and Word writers
   call `upperOrd` (`src/shared/text.ts`): a number stuck to ο/η/ος/ου/ης/οι/ες/ων, with no letter or digit around it.
   Michael, 3/12: the same everywhere in the app, also screens, previews and toasts. `upper` (= `upperOrd`) and `capsOrd`
   (keeps accents, like `toUpperCase`) do it; `Caps` (`src/renderer/ui.ts`) shows user text inside headings that have
   `text-transform: uppercase`; `upperKey` is plain capitals for keys and for reading other files: never use `upper` there.
   Text that comes from a form (e.g. «2Η ΕΠΧΙΑ») gets the same ending when an output copy is saved: `wb.save({ lowerOrd: true })`
   (`src/main/xlsx.ts`). Never use it for a file of the user that the app writes in place (sources, `placeSheets`).
3. **Frozen data contracts** (users upgrade in place; breaking one loses data or settings):
   - `data/ilh.db`: tables, `SCHEMA_VERSION`, `KV_KEYS`/`KV_ENTRIES` (`src/main/db.ts`) and the undo patch format
     (actions of the previous version must stay undoable). A new KV key is added, never renamed or removed.
   - Files `data/meta.json`, `sources.json`, `forms.json`, `flags.json`, folder `data/Πρότυπα εντύπων`,
     backups `data/backups/ilh_YYYY-MM-DD_*.db`, folders `GrafeioIlis`, `Έγγραφα\Γραφείο Ίλης`, USB backup copies.
   - localStorage keys `grafeio.prefs`, `grafeio.nav`, `grafeio.people`, `grafeio.recent`, `grafeio.quickAdd`.
   - Auto-update: release file names and the manifest format `src/main/update.ts` reads (old versions must update;
     breaking it once forced users to install by hand, #236).
   - Existing keyboard shortcuts and Ctrl+K commands. The worker entry `src/main/worker.ts` (`scripts/build.mjs`).
4. **Platform limits (Win7 / Electron 22).** Syntax can be modern (transpiled); built-in APIs are NOT transpiled:
   use only what exists in V8 10.8 / Node 16.
   - Forbidden in `src/main`, `src/shared`, `src/preload` (`test/node16.test.ts`): `toSorted`, `toReversed`,
     `toSpliced`, `findLast`/`findLastIndex`, `structuredClone`, `fetch`. Use `[...a].sort()` etc.
   - Avoid everywhere (no test checks these): `with`, `Object.groupBy`/`Map.groupBy`, Set methods (`union`...),
     `Promise.withResolvers`, `Array.fromAsync`.
   - No CSS nesting (needs Chromium 112).
   - No new heavy runtime dependency (2 GB RAM, Atom): measure the size and justify it. ExcelJS is heavy and is
     loaded only in `src/main/excel.ts`.
5. Never delete, skip or loosen a test, and never remove a feature or setting, unless Michael asked for it.

## Architecture
```
src/shared/     pure rules and types shared by main + renderer (domain.ts types, commands.ts = every user action
                with undo, rules, dates, ΗΚΑΙ, outs, duty); no fs, Electron, React or htm imports
                dutyGrid.ts + dutyUnit.ts = monthly duty grid of ANOTHER unit (detection, code vocabulary, profile → unitCodes/unitOut overlay)
                unitLists.ts + listMap.ts = lists of ANOTHER unit: services as a vertical list, outs/leaves side by side, room lists with VLOOKUP (detection, matching, write plans, screen model)
                rosterUnit.ts + rosterUnitWrite.ts = roster (Δυναμολόγιο) of ANOTHER unit: master list + derived lists, mixed cadre/soldiers, own words (reading, screen model, write plan; used only when the binding has own:true)
                monthFill.ts = «Συμπλήρωση μήνα…» (Θέσεις): οι μέρες κάθε επιλογής (υπόλοιπο μήνα / επόμενος μήνας / δικό μου ως 62) και το βήμα μίας μέρας· η οθόνη (renderer/screens/monthFill.ts) τρέχει τα βήματα μία μέρα τη φορά και στέλνει ΜΙΑ εντολή fillMonth (μία αναίρεση)· ματιά μπροστά = rules.ts monthPlan/planFor (σχέδιο του μήνα: ίσος στόχος για όλους ως όσες μπορεί ο καθένας) + planAdj στη σειρά δικαιοσύνης (fairMap), σε κάθε αυτόματη συμπλήρωση και στο «Επόμενος»
                dutyOnce.ts + dutyOnceAsk.ts = «Μετρά για 1»: a person with 2+ duties on one day counts 1 when the user says so (state.dutyOnce, kv «dutyOnce»): person keys, counting, whom the screen asks (renderer/dutyOnce.ts = dialog and 1/2 toggle)
                dayCell.ts + checkCols.ts = Έλεγχος υπηρεσιών: το κελί μιας μέρας (υπηρεσία, αλλιώς εκτός δύναμης/κωδικός λόγου κίνησης, αλλιώς λόγος απουσίας) για την οθόνη και το Excel, monthPeople = όσοι ήταν σε δύναμη τον μήνα, και οι στήλες υπηρεσιών (settings.checkCols: «Μόνο όσες έχουν υπηρεσίες», «Έντυπο»)
                monthCal.ts = Στρατιώτες › «Ημερολόγιο μήνα» (7a): μοντέλο πλέγματος (κελί = dayCell + Έξοδος/ΔΝ + εξαίρεση, «Υπ.» = monthStats του Ελέγχου), ουλαμοί, θέσεις διαστήματος (calSeats) και φύλλα του Excel «ΗΜΕΡΟΛΟΓΙΟ ΜΗΝΑ <ΜΗΝΑΣ>» (main/excel.ts monthCalBook)· command calMark = έξοδος/ΔΝ (εντολή outs ανά μέρα), εξαίρεση (setSkip) ή σβήσιμο, με free = βγάζει από τις θέσεις· renderer/screens/monthCal.ts = η οθόνη (κοινό MonthGrid)· «Υπηρεσία…» από το ημερολόγιο: seatGroups/seatEffect (θέσεις μιας μέρας με τους ελέγχους των Θέσεων), daysPlan/daysDefault (ίδια θέση πολλές μέρες), command assignDays (μία αναίρεση), calWarns (⚠ στα κελιά και στη στήλη «Υπ.», μόνο οθόνη)· renderer/calDuty.ts = τα παράθυρα (θέση, πολλές μέρες, άλλος στη θέση, «Βγάλ' τον»)· με «Αυτόματους εξοδούχους» (autoOut.ts) το ημερολόγιο και το Excel δείχνουν «ΕΞ» στα αυτόματα κελιά (CalCell.auto/stay/tip) και το μενού έχει «Μένει μέσα» (calMark STAY, «Σβήσε» σβήνει και τα «Μένει»)
                autoOut.ts = «Αυτόματοι εξοδούχοι» (μόνο μονάδα, settings.autoOut, state.outStay kv «outStay»): οι εξοδούχοι υπολογίζονται από τις υπηρεσίες της μέρας (autoOutsOn), δεν αποθηκεύονται· withAutoOuts δίνει αντίγραφο με εικονικές εξόδους (Status.auto) ΜΟΝΟ στις οθόνες/Excel που διαβάζουν (Εξοδούχοι, Δύναμη, Σήμερα, εξοδούχοι Excel, Έντυπα, preflight)· ΠΟΤΕ σε εντολές, κανόνες υπηρεσιών, ΗΚΑΙ/ΦΡΟΥΡΑ/Έλεγχο/ΗΔ/Δυναμολόγιο· command outs με auto:true = «Μένει»
                overlap.ts = επικάλυψη αδειών (Status.top, command setLeaveTop): ποια φαίνεται στα πλέγματα (rules.ts statusesOn) και οι επικαλύψεις που ισχύουν ακόμα, για το πλαίσιο της οθόνης Άδειες
                dutyHand: rules.ts handExtras/appMonth = «Υπηρεσίες με το χέρι»: το γραμμένο σύνολο του μήνα (state.dutyHand, kv «dutyHand», command setDutyHand) μείον όσες έχει η εφαρμογή ως τη μέρα αποθήκευσης· μετρά σε dutyStats/fairOf/monthStats/monthDuties, ΠΟΤΕ σε Excel/Word (renderer/screens/dutyHand.ts = το πλέγμα)
                personDelete.ts = «Διαγραφή…» στρατιώτη/στελέχους (commands deletePerson, deleteCadre): μένουν οι υπηρεσίες ως και σήμερα με το όνομα, φεύγουν οι υπόλοιπες αναφορές· η εγγραφή περνά στο state.gone (kv «gone») ώστε ο αριθμός να μη ξαναδοθεί (nextPersonId, nextCadrePid) και να υπάρχει το όνομα (seatMap)· ΟΧΙ «Εκτός δύναμης» (renderer/screens/personDelete.ts = το παράθυρο)
                stay: BlockDef.stay «Ίδια άτομα για X μέρες» (domain.ts) = rules.ts stayPos/stayTeam (περίοδος, ομάδα), fillDay (κρατά την ομάδα), ruleBlock (stayLink: ανάπαυση όχι μέσα στην περίοδο), command assign toEnd («Ως το τέλος της περιόδου»)· StayDef.at «Αλλαγή στις» = rules.ts stayAt (ώρα αλλαγής ΜΟΝΟ στα backBefore/leavesBefore, το postSpan μένει για Οπλισμό), stayFree/stayPick (ελεύθεροι όλες τις μέρες: πρώτοι στο candidates την 1η μέρα, ⚠ στο fillDay), command stayNext + fillDay `only` («Επόμενη ομάδα», renderer/screens/stayNext.ts)· ΠΟΤΕ αλλαγή σε Excel/Word
                only: BlockDef.only 'unarmed' «Αυστηρά άοπλη» υπηρεσία (domain.ts, Post.only) = rules.ts strictOnly (ένοπλος τελευταία επιλογή όπως η lastResort: candidates, repair, secondPass, balanceNums, Θέσεις, Ημερολόγιο μήνα, preflight), fillDay0 τη γεμίζει πρώτη και βάζει προειδοποίηση όταν μπει ένοπλος, rules.ts monthPlan μετρά τις θέσεις της χωριστά· ΠΟΤΕ αλλαγή σε Excel/Word
                swapDuties.ts = «Ανταλλαγή υπηρεσιών» (command swapDuties, 7b): δύο κελιά {pid,date,k?} ανταλλάσσουν υπηρεσίες (ή υπηρεσία + κενό κελί της ίδιας μέρας)· σχέδιο swapPlan (κανόνες της «Αλλαγής» μέσω guardUnavailable, αργίες, σύνολα μήνα, «Μετρά για 1»)
                cellMap.ts = «Χάρτης προτύπου» (Michael 4/12): for a form of ANOTHER unit the app keeps what goes into each cell (settings.cellMaps: count slots = hkRules.ts rules, seat slots = person of a service seat, text slots = a text with the day in it ({date} {dateLong} {weekday}), list slots = the i-th person of a state list (st:NOS… of unitLists.ts); commands setCellMap / dropCellMap; keyed by the sha1 of the template file; a map that is not `done` or has a broken slot is never used); mapValues = the value of every map cell for a day; `ops` = row changes of the form (RowOp: delete rows, copy rows below a row), done on the output copy before the cells are written, so the map cells are the places AFTER the changes and the unit's file never changes; a text slot with no text = the cell goes out empty; listRank = which person of a state list a cell takes (no gaps); step 4b: RowOp `row` / `col` = n new rows below rows r…r+n-1, or n new columns right of columns c…c+n-1, each like the line next to it (look, merges, formulas; no texts or numbers), `put` = the texts of the new line (its title); old versions cannot read a map with these and do not use it
                cellMapEdit.ts = the screen «Χάρτης…» of a services form (step 2 of the template map): what main sends to the screen (MapModel), the pure actions on the draft (putSlots, seatSlots, listSlots, mapCheck) and the PROPOSALS (proposeSvc: what the old list detection of unitLists.ts finds becomes yellow cells the user accepts or changes; textWithDay); CellMap.skip = seats the user said are not on this form; row changes on the draft (shiftSlots, backOp, copiedRows: the draft cells follow their rows, copied rows get no proposals); Shift = a RowOp or the undo of a new column (`delc`), refAfter = where a cell is after one; MapModel.spans (how many rows and columns a merged label takes) and MapModel.opNotes (cells with a formula the user must check)
                cellMapHk.ts = the ΗΚΑΙ in the template map (step 3): the user says what a HEADING of the form means (CellMap.heads: who = which ΗΚΑΙ rows, col = which state, skip = not counted) and crossCells gives the count cells where a «who» heading (left of the cell, or above it) meets a «what» heading; another label between a heading and the cell stops it; a cell with a formula, a label or inside a merge is never a count cell; proposeHeads / headGuesser = headings the app reads with certainty from their words (totals and «Διαθέσιμοι» are never proposed); askHeads = labels next to answered headings that want an answer; hkCover = ΗΚΑΙ rows and states with no cell (save gate, CellMap.skip keys `row:` / `col:`); hkUnshown = people of the day no cell counts (the export always says it); hkRules.ts liveCol = a saved total of a whole group also counts own columns added later; the draft of the screen (step 3b): HkDraft = answered headings + cells the user said one by one (`own`: a count in a «label: number» form, a text with the day) + cross cells he removed (`off`) + `skip` + `zero`; hkSlots = the map cells of a draft, hkDraftOf = the draft of a saved map, hkPropCells = yellow cells, hkCoverShown / hkPrune / hkWhyNot = what is missing and why «Αποθήκευση και χρήση» is closed, leftGuess = ready answer for an empty cell next to a label the app reads; hkShift / shiftHeads = the draft and the proposals follow a new row or column
                cellMapMove.ts = «Το αρχείο άλλαξε» (step 4a): the unit changed its form in Excel, so the file has another sha1 and no map. priorMaps = the done maps of the earlier forms of the same file (same kind, phase and file name); sameForm = every text with a letter outside the map cells, every formula and every merge is in the same cell (the same form saved again: the map of the earlier form applies as it is); movePlan = where every row and column of the old sheet is in the new sheet (lines with a word that only they have are matched first, in order; the lines between them only inside the same part; empty lines keep their distance) and the row changes of the map for the new rows; moveMap = the map on the new sheet + what stayed, what moved, what was not found (a cell is carried only when its place is certain: an ΗΚΑΙ heading only onto the same text, never onto a formula or into a merge); a `row` / `col` change of the map is done again on the new sheet only when its lines are still next to each other there (its `put` texts go to the new places), else it is lost
                weaponUnit.ts = weapons file of ANOTHER unit read into the registry (assets.ts): sheets, columns, type/place words, plan «Τι θα αλλάξει» (READ only, never writes their file; command importWeapons)
src/main/       main.ts (entry, IPC handlers), db.ts (sql.js database), xlsx.ts (own Excel engine), exports.ts
                (ΦΡΟΥΡΑ/ΗΚΑΙ/Εξοδούχοι forms), hdDocx.ts (Word ΗΔ), print.ts, sources.ts (unit Excel files),
                worker.ts + offload.ts (Excel work off the main thread), update.ts + updater.ts,
                formPreview.ts (on-screen preview = the produced file through the print layout; printSetup is shared with the print window),
                tplLists.ts (fill + screen model of those lists; fillFroura / fillOuts call it when a saved mapping matches the file)
                cellFill.ts (fill by a template map, shared/cellMap.ts: fillFroura / fillHkai call fillByMap first; it writes ONLY the map cells through safeWrite.ts. A file that is not a form of the app and has no map or saved mapping stops with UnknownFormError (exports.ts): the app writes nothing)
                cellEdit.ts (row changes of a template map, shared/cellMap.ts RowOp: applyRowOps deletes rows or copies rows (look, merges, texts) in the workbook in memory, in order; fillWithMap, the trial and the picture of the screen «Χάρτης…» all run it; a row with a formula is never deleted; an op that cannot be done stops the export with RowOpError and nothing is written)
                cellGrow.ts (step 4b, «Πρόσθεσε στο έντυπο…» of the ΗΚΑΙ: RowOp `row` / `col`, called by applyRowOps. growLines puts the new rows or columns next to the old ones with the look, the merges and the formulas of the old ones written for the new place (ownRefs); formulas outside that count the old line count the new one too (takeIn: a range that ends at the old line grows, a term of a sum gets a new term; anything else stays and its cell goes to the notes the screen shows); merges that end at the old line and the print area grow; shared formulas become plain first; only the own sheet; the unit's file never changes)
                cellMapModel.ts (main side of the screen «Χάρτης…»: mapModelOf reads the unit's file (never writes it) and gives texts, proposals and the saved map; mapTry fills a copy in memory for a real day with the export code, fillWithMap; IPC map:model / map:try / map:save in main.ts; an old .xls is refused; hkModelOf = the same for the ΗΚΑΙ form (step 3): texts, cells inside merges and the headings the app reads; IPC map:* accept the form `hkai`, the map then has kind 'hkai', no phase and no row changes)
                cellMapKeep.ts (step 4a: the copy of the unit's form the app keeps when a map is saved as done, `data/Πρότυπα εντύπων/map-<sha1>.xlsx`, never deleted; the USB copy takes it (eikones.ts TPL_FILE)) + in cellMapModel.ts: mapSource = which file and map the export fills when the unit's file has no done map but an earlier form of it had one ({} = as always, {map} = the same form saved again: the new file with the map it had, {copy, warn} = the form changed: the kept copy with its map, and the export says «Το αρχείο … άλλαξε», until the user saves a done map for the new file); carry = the earlier map moved onto the new file for the screen (MapModel.saved + MapModel.moved, MapScreen.pvWas = the picture «Όπως ήταν»); map:save keeps the copy and drops the maps of the earlier forms in the same command (setCellMap `drop`, one undo); map:model `moveTo` = «Μετάφερε τον χάρτη σε αυτό το φύλλο»; step 4b: hkModelOf takes the row and column changes of the draft (`ops`) and gives the form AFTER them; mapCopy + IPC map:copy = «Αποθήκευση αντιγράφου ως…» (the unit's form with the changes of the draft in a NEW file the user picks, never over the unit's file); opsInside = the unit's file is the old form with the map's changes inside (the saved copy became the unit's file): the map applies with no changes and no warning
                formEdit.ts (structure of ANOTHER unit's services list in the output copy: remove blocks, add an app service or a state list where asked with the look of an existing block, tidy separators/formulas; called by tplLists.ts when the mapping has show:'remove' or add)
src/preload/    preload.ts (IPC bridge), print.ts
src/renderer/   app.ts (shell, nav, shortcuts), screens/*.ts (one per screen; dutyMap.ts, listMap.ts, rosterMap.ts = «Αντιστοίχιση…» dialogs; cellMap.ts = «Χάρτης…» for a services form of another unit: the sheet as it prints (SheetPic, cells picked by click, Ctrl+click or drag), panel «what goes here» (seat of a service, person of a state list, text with the day, nothing), tab «Έλεγχος» = the form filled for a real day, save only when every seat has a cell or the answer «not on this form»; cellMapRows.ts = «Γραμμές του εντύπου» in that screen: copy rows for a new duty or a new state list, delete rows of a duty the unit does not have, undo of the last row change; cellMapHk.ts = «Χάρτης…» for the ΗΚΑΙ form of another unit (step 3b): the same picture of the sheet; the user clicks a HEADING and says what it means (who / what / not counted / text with the day), the cells where headings meet go into the map by themselves; blue = answered heading, green = map cell with the number of the day, yellow = proposal, red = label that wants an answer; a cell outside a table is answered one by one; save only when no label wants an answer and every ΗΚΑΙ row and state has a cell or the answer «not on this form»; opened by «Χάρτης…» on the ΗΚΑΙ row of Αρχεία Excel (sources.ts) and by «Άνοιξε τον χάρτη…»; cellMapMoved.ts = the box «Το αρχείο άλλαξε» of both map screens (step 4a): how many cells stayed, how many are in another place («Δείξε τα», «Σωστό»: «Αποθήκευση και χρήση» stays closed until the user pressed it), which were not found, new rows and columns, the picture «Όπως ήταν», «Μετάφερε τον χάρτη σε αυτό το φύλλο» when the sheet of the map is gone; cellMapGrow.ts = «Πρόσθεσε στο έντυπο» of the ΗΚΑΙ map screen (step 4b): under the panel of a label, a title and «Νέα γραμμή κάτω από…» / «Νέα στήλη δεξιά από…» (GrowBox); in the summary «Αλλαγές στο έντυπο» with the formulas the user must check, «Αναίρεση τελευταίας αλλαγής» and «Αποθήκευση αντιγράφου ως…» (GrowNote; CopyBtn is also in «Γραμμές του εντύπου» of the services screen); mapOpen.ts = «Άνοιξε τον χάρτη…» from anywhere (context; app.ts holds the dialog and picks the ΗΚΑΙ screen for form `hkai`): when the unit's services file or ΗΚΑΙ file does not fill (map not finished, unknown form), main sends `tplStop` with the error, and the export dialog (common.ts ExportProvider: «Το πρότυπο … δεν είναι έτοιμο», with «Βγάλ' το με το έντυπο της εφαρμογής» = ExportOpts.appTpl, this time only) and the preview (realPreview.ts) show the button; weaponMap.ts = the same for a weapons file, opened from Οπλισμός › Μητρώο όπλων › Ενέργειες; assets.ts = the Μητρώο όπλων and Υλικό tabs, RegistryView), swapDuties.ts (παράθυρο «Ανταλλαγή υπηρεσιών»: το ανοίγουν Ημερολόγιο μήνα και Θέσεις), store.ts, shown.ts (screens and tabs the user hides: `settings.hide`, table + isShown/shownTabs/pickTab; display only, main never reads it), realPreview.ts (RealPreview: pages of the real export file), fillWarn.ts + warnList.ts (splits the «Χωρίς άλλη επιλογή» text of the fill commands into head/lines/seat/person/reason; WarnList and FillText show it in toasts, Συμπλήρωση μήνα, Ιστορικό, Ημερολόγιο μήνα; display only, the text stays as shared/ writes it), mockApi.ts, styles.css
templates/      the official .xlsx templates (rule 1)
```
- The renderer never imports from `src/main`; it reaches main only through the preload API (`src/shared/api.ts`).
- Colours are tokens in `src/renderer/styles.css` (`test/contrast.test.ts` checks both themes).
- Branch `rewrite` (paused) restructures this code into another layout with its own CLAUDE.md. Never base main work
  on it and never merge it: the `rewrite` -> main merge is Michael's only.

## Workflow
- PRs target main, one concern each. Michael's standing rule (13/10): merge your own PR only when it is rebased on
  latest main and typecheck, test and build pass; then report it.
- WHEN a PR moves, renames or creates a file or folder this file names -> DO update this file in the same PR.

## Replies to Michael
Michael's rule (25/11), verbatim: "Before you write any direct response to me, ensure it is written in ASD-STE100
Simplified Technical English, do not use techno-babble of any kind, do not physicalize things, always use the
simplest turn of phrase, no need for synonymous phrases for variety, and use active voice."
- It applies to replies in Greek too (Michael writes Greek; reply in Greek): the same plain rules, outcome first.

## Subagent model selection
When spawning subagents (Agent tool), pick the cheapest model that can do the job. Default to Sonnet when unsure.
- **Haiku**: bulk mechanical work with no judgment: renames, format conversions, simple grep/glob lookups,
  mechanical refactors.
- **Sonnet**: scoped research and synthesis: code exploration, "where is X used", tests for a known function.
- **Opus**: only when the task needs planning, design tradeoffs or non-obvious judgment.
- This does not change the thread rule: Opus plans, Sonnet 5.5 implements after Michael approves.
- Guardrails: a Haiku subagent never spawns further subagents (if it needs to, it returns to its parent to re-scope);
  max spawn depth is 2; a subagent that needs a smarter model returns to its parent with a summary and never
  escalates itself.
- Brief a subagent like a colleague: goal, context, expected output shape, length cap.

## Behavioral Guidelines
Bias toward caution over speed; use judgment on trivial tasks.

1. **Think before coding.** State assumptions. If something is unclear or has several interpretations, name it and
   ask — don't pick silently. If a simpler approach exists, say so.
2. **Simplicity first.** Minimum code that solves the request. No speculative features, abstractions,
   configurability, or handling for impossible cases.
3. **Surgical changes.** Touch only what the request needs; match existing style. Don't refactor or reformat adjacent
   code. Mention unrelated dead code, don't delete it. Remove only what your change made unused.
4. **Goal-driven execution.** Turn tasks into verifiable goals (e.g. failing test first, then make it pass). For
   multi-step work give a short plan: `1. step -> verify: check`. If a fix fails twice, stop and explain the blocker
   before trying a third approach.
