# CLAUDE.md: rules for working in this repo (branch `main`, version 1 = the former `rewrite`)

"Γραφείο Λοχία" (grafeio-ilis): offline Electron desktop app for a Greek army squadron ("Ίλη") office:
personnel, duties, outs, medical, penalties, ΗΚΑΙ, and Excel/Word outputs filled from templates.
Target: Windows 7 x64, Intel Atom, 2 GB RAM, no internet. Runtime: Electron 22 = Chromium 108 / V8 10.8 / Node 16.17
(the last Electron for Win7). npm, TypeScript, React.
All user-facing texts (screens, Excel, Word, guide) are Greek. Code, identifiers and comments are English
(quote unit terms as they are, e.g. `«ΗΚΑΙ» back page`).

## Commands (repo root; CI `.github/workflows/elegxos.yml` runs typecheck, both test tiers (parallel jobs), build and Biome on every PR)
- `npm test`: fast tier, vitest over `test/**/*.test.ts` minus the slow and perf lists; includes the golden output hashes,
  screen HTML snapshots and the architecture ratchet. Must pass. `npm run test:slow`: slow tier (seeded fuzz/soak/property
  sweeps), then the perf tier in a second `vitest run`. `npm run test:all`: all of them (release packaging runs this).
  All must pass. The fast tier is two runs: projects `fast` + `screens` isolated, then `fast-shared` with
  `--poolOptions.threads.isolate=false` (one module graph per thread): the files with no mocks, stubs, fake timers, jsdom,
  env/global writes or module-state setters, by the rule `ISOLATE_IF` in `vitest.workspace.mjs` (new files too).
- Slow list = `SLOW` in `vitest.workspace.mjs`: add a file only when most of its time is loops over many seeds/random
  states or it takes > ~8 s alone; deterministic example tests stay fast.
- Perf list = `PERF` (project `perf`: one file at a time, run alone after the other tiers): every test that asserts a
  wall-clock limit, in `test/perf*.test.ts` or a `test/<feature>-perf.test.ts` next to its feature file.
- `npm run typecheck`: `tsc --noEmit` over src, test, bench. Must pass. `scripts/*.mjs` is not type-checked.
- `npm run build`: esbuild main/preload + vite renderer into `dist/`. Must pass.
- `npm run check`: Biome format + lint. CI lints changed files and runs `biome ci` on added files; reformat existing
  files only in their own PR. Import sorting is off on purpose: import order can carry side effects.
- One test file (either tier): `npx vitest run test/<name>.test.ts`
- `npm run gen:print-window`: run after editing `src/main/shared/print/previewWindow/` (a test fails on a stale bundle).
- UI/structure PRs also: `npm run bench:ui` (headless Linux: `xvfb-run -a npm run bench:ui`; no screen may get slower,
  compare with `npm run bench:compare -- new.json` on the same machine) and `npm run bench:styles` (0 differences
  vs `main`, or each one explained; report in `dist/styles-diff/`).
- Hot paths: `npm run bench`; main/db: `npm run bench:full`. Never run `package:*` (CI only).
- Office levels baseline: `npm run bench:levels` (Electron 22's Node 16 with `--expose-gc`; `--node` = plain node; env `N` `DAYS` `OFFICES="5,30"` `JSON=1`, `--out file.json`): sizes, times and heap of packages, copies and «Όλη η Μονάδα» (fake data).
- `npm run bench:screens` (headless: `xvfb-run -a npm run bench:screens`) opens every screen and tab in Electron at 1024×768 and
  reports console errors and cut-off buttons. `SOAK_SEEDS=220 npx vitest run elegxos-2611-p8-soak` = long 90-day soak
  (files `-a/-b/-c`, seeds split by (seed − 1) mod 3).
- Design system («Γραφείο Λοχία» Design System artifact, https://claude.ai/artifact/D6UzVYtf7F2rsbL4qR9hZ4; DS-1, Michael 8/12):
  `npm run ds:export` writes `dist/design-system/project/` (tokens.json + CONTRAST.md from `scripts/ds/tokens.mjs`, the renderer
  built for a plain browser in `screens/`, the page «Οθόνες» `components/Screens/`); Claude publishes it with the artifact tools
  after a merge. `npm run ds:local` = the app of this checkout or worktree in a browser (mockApi, hot reload). Workflow (Michael):
  try a design in the system, see it on «Οθόνες», then apply it in a PR. A new token needs its usage note in `scripts/ds/notes-*.json`
  (`test/ds-tokens.test.ts`). Stages 2 and 3 (Michael 9/12): the 28 component cards are `scripts/ds/components/<Comp>/` (preview + guide written by
  hand; `pairs.json` = the colour pairs whose contrast export adds to each guide; `cards.css` = the card frame); `components/bundle.js` is
  the REAL shared/ui built by `scripts/ds/bundle.mjs` from `bundle-entry.tsx` (React from the page; `DemoStore` for the fields that read
  the store), `bundle.css` = the renderer's built CSS. A change to a shared/ui component's look or props: update its card in the same PR.
- Golden baseline, only after an output change Michael asked for (rule 1):
  `GOLDEN_UPDATE=1 npx vitest run test/golden-outputs.test.ts`, then review `git diff test/golden/outputs.txt`.
- Architecture baseline, only after you REMOVED violations: `ARCH_UPDATE=1 npx vitest run test/architecture.test.ts`.
  Never grow a baseline entry or add one by hand; fix the code instead.

## Hard rules (tests cite these numbers)
1. **Outputs and templates.** Never change on your own initiative the `templates/` files or what the app writes into
   Excel/Word: ΗΚΑΙ/ΗΚΑΛ, Ημερήσια Διαταγή (.docx), Υπηρεσίες/ΦΡΟΥΡΑ, Εξοδούχοι, Δυναμολόγιο; headings, columns, fonts,
   capitals, signatures, print layout, pagination. An output may change only as part of a feature Michael asked for,
   in that feature's PR, which says which outputs change and updates the golden baseline. Refactor PRs keep every
   output byte-identical: the engines xlsx / forms / hdDocx / print are only moved. Never edit `test/golden/outputs.txt`
   by hand or to make a PR pass.
2. Everything the app writes into Excel is in CAPITALS. Dates are shown dd/mm/yyyy. Seat codes are exact (e.g. `Θ1α`).
   One exception (Michael, 26/11): an ordinal keeps a lowercase ending: «1ο», «2η», «3ος», not «1Ο». The Excel and Word writers
   call `upperOrd` (`src/core/lib/text.ts`): a number stuck to ο/η/ος/ου/ης/οι/ες/ων, with no letter or digit around it.
   The same on screens (Michael, 3/12): free text shown in capitals uses `upper` (= `upperOrd`) or `capsOrd` (keeps accents, like `toUpperCase`),
   never a bare `toUpperCase()`. `upperKey` is plain capitals for keys and for reading other files: never use `upper` there.
   Text that comes from a form (e.g. «2Η ΕΠΧΙΑ») gets the same ending when an output copy is saved: `wb.save({ lowerOrd: true })`
   (`src/main/shared/excel/xlsx/lowerOrdText.ts`). Never use it for a file of the user that the app writes in place (sources, `placeSheets`).
   Text that CSS shows in capitals (`text-transform: uppercase`) and may hold an ordinal is drawn with `<Caps text=…/>` (`renderer/shared/ui/Caps.tsx`).
3. **Frozen data contracts** (users upgrade in place; breaking one loses data or settings):
   - `data/ilh.db`: tables, `SCHEMA_VERSION`, `KV_KEYS`/`KV_ENTRIES` (`src/main/shared/db/schema.ts`, `kv.ts`) and the
     undo patch format (actions of the previous version must stay undoable).
   - Files `data/meta.json`, `sources.json`, `forms.json`, `flags.json`, folder `data/Πρότυπα εντύπων`,
     backups `data/backups/ilh_YYYY-MM-DD_*.db`, folders `GrafeioIlis`, `Έγγραφα\Γραφείο Ίλης`, USB backup copies.
   - localStorage keys `grafeio.prefs`, `grafeio.nav`, `grafeio.people`, `grafeio.recent`, `grafeio.quickAdd`.
   - Auto-update: release file names and the manifest format `src/main/update.ts` reads (old versions must update).
   - The 19 keyboard shortcuts (14 global; Up/Down and PageUp/PageDown in person/cadre sheets; N next empty seat;
     1-9 weapon move reason in 3 places) and all Ctrl+K commands.
   - The worker entry `src/main/worker.ts` (its path is fixed by `scripts/build.mjs`).
4. **Platform limits (Win7 / Electron 22).** Syntax can be modern (transpiled); built-in APIs are NOT transpiled:
   use only what exists in V8 10.8 / Node 16.
   - Forbidden in `src/main`, `src/shared`, `src/preload`, `src/core` (`test/node16.test.ts`): `toSorted`, `toReversed`,
     `toSpliced`, `findLast`/`findLastIndex`, `structuredClone`, `fetch`. Use `[...a].sort()` etc.
   - Avoid everywhere (no test checks these): `with`, `Object.groupBy`/`Map.groupBy`, Set methods (`union`...),
     `Promise.withResolvers`, `Array.fromAsync`.
   - No CSS nesting (needs Chromium 112). `@layer`, container queries, `:has()`, `clamp()` are fine.
   - No new heavy runtime dependency (2 GB RAM, Atom): measure the size and justify it. ExcelJS is heavy and is
     loaded lazily only in `src/main/excel.ts`.
5. **Refactor PRs move code, not logic.** Same behavior or a written behavior change, never both in one PR. Never
   delete, skip or loosen a test (a test that reads source text is first rewritten as a behavior test with the same
   purpose). Never remove a feature or setting. In tests only import paths change.
6. **Code style** (the size and `forEach`/`any` limits are ratchets in `test/architecture.test.ts`):
   - Declarative array methods; no `forEach`. `for...of` only for `break`/`continue`/ordered `await`; classic `for(;;)`
     only in measured hot paths with a `// hot path:` comment. No `.then` chains (async/await), no
     `JSON.parse(JSON.stringify())`. One pass (`flatMap`/`reduce`) instead of long chains on big arrays.
   - File <= 400 lines, function <= 80 (screen component <= 150). No `any` in new code. Typed props. Descriptive
     names (`seatMap`, not `pm`). Boundary results are `{ ok: true, ... } | { ok: false, error }`.
   - Comments in English: file header (purpose, what it does NOT do, owner layer, why, covering test), TSDoc on every
     export (units/formats, edge cases, `@decision Michael 18/10: ...`, `@see test/x.test.ts`), "why" comments at
     non-obvious lines (unit rule, Win7/Excel trap); no "what" comments. A PR that moves a file translates its
     comments; user-facing Greek texts are never touched.
   - CSS: plain CSS + BEM + `@layer` + 3-tier tokens, one CSS file next to its component. No CSS-in-JS, Tailwind or CSS
     Modules, no `!important`. Colours only as palette tokens (`test/contrast.test.ts`). `style=` only for dynamic
     values through CSS variables.

## Architecture (adapted Feature-Sliced Design; Phase 7 deletes the old re-export paths)
```
src/core/        pure rules shared by main + renderer (duty, outs, hkai, statuses, people, cadre, weapons, assets,
                 forms, reports, excel-in, model, lib, commands with undo); no fs, Electron, React or htm
src/shared/ipc/  the one IPC contract; preload and mockApi derive from it
src/main/        main.ts + app/ (boot, windows), features/<topic>/ (ipc.ts + service), ipc/handle.ts,
                 shared/ (db, worker, excel/xlsx, forms, print, images)
src/preload/     built from the IPC contract
src/renderer/    app/ (Root, Shell, routes, shortcuts, styles/index.css layer order) > pages/<screen>/ > widgets/
                 > features/ > entities/ > shared/ (ui, lib, model, api)
```
- Text fits in the cells of the papers (PR 2.12, Michael 8/12; P-204 P-060 P-089 P-085 a; paper change: only a «Κενός πίνακας», the Ημερήσια Διαταγή print header and Word header, the unit's exit form with a map): `main/layoutSpan.ts` (`spanHead`: the unit lines that `swapHeadDate` moved to the last column are merged to the left over free columns until the longest fits; called by `sign.ts` only when `SheetPart.spanHead`, set by `reportHead.ts` for `kind: 'blank'`); `core/forms/headLayout.ts` `zonesOf(…, need)` + `LayoutIn.fit` (`widenCuts`: each header part gets the px of its text; `HeadAt.fit` is on only for form `hd`, `sign.ts`); `main/hdDocxHead.ts` `needTw` (Word header widths by content, not 3 equal columns; the HTML page `hdHead.ts` is unchanged); `Workbook.keepSize` for `kind: 'outs'` in `cellFill.ts` `fillWithMap` and `tplLists.ts` (a long name wraps and the row grows, the letters stay 10 pt). P-059 (lists of the app's duty form cut) does not reproduce: the columns widen on save. Test: `test/pr212-text-fits.test.ts`.
- Month papers: a day in hospital or on τιμητική leave has the code «ΝΟΣ» (the user's own code of the row ΝΟΣ of «Κωδικοί…») or «Τ.Α»
  in the «Έλεγχος υπηρεσιών» and the «Ημερολόγιο μήνα» (`absTypeFallback` / `absShownCode` in `core/statuses/imer.ts`, used by `core/duty/dayCell.ts`
  and the legend of `core/cadre/monthCal.ts`); `TYPES.code` stays as it is (the guide reads it).
- ΗΚΑΙ leaves warning (P-124): when leaves start on the day and «Άδειες στο 3. Άδειες» is off, `hkaiLeavesClosed` (`core/hkai/hkaiText.ts`) counts them;
  `hkaiResultWarnings` (same file) adds it to the warnings of the ΗΚΑΙ export result (`main/features/exports/service.ts`; not a preflight check, so it never asks «Το ξέρω, συνέχισε»); `renderer/pages/hkai/ui/HkLeavesNotice.tsx` shows it with «Γράψε τις σήμερα»
  and «Γράφε τις πάντα» (`renderer/shared/model/useLeavesAlways.ts`); the «Χάρτης…» of the ΗΚΑΙ shows the same note in `BackNote` (`leavesOff`).
- Preview of a form on the screen (Υπηρεσίες › ΦΡΟΥΡΑ, the check, ΗΚΑΙ): it is the SAME file the export writes (`produce`), as pages as
  they will be printed (@decision Michael 24/11). Main: `main/features/print/formPreview.ts` (`printSetup` is shared with the print
  window, `previewOf`) and the handler `main/features/reports/formPreviewIpc.ts` (`formPreview`); renderer: `renderer/widgets/real-preview`.
- First proposal of the print window (PR 2.11, Michael 8/12; P-066 P-103 P-138 P-149 P-084 P-189 P-241 P-128 P-100b; print only, no Excel/Word change): `main/shared/print/proposal.ts`
  (`firstProposal`, `proposeFor`; pure on the measured sheets) = the page set-up of the file when its letters stay 7 pt or more, else the fewest pages per sheet with letters of 7 pt or more
  (a sheet too wide for 7 pt gets the biggest letters its width allows); called by `printSetup` (`features/print/formPreview.ts`) when nothing is saved for the form; a saved choice still wins,
  and a form with «Σταθερό μέγεθος γραμμάτων» keeps its own size. `shared/print/signatureGlue.ts` (`glueSignature`, used by `regroup` in `sheetGeo.ts`) keeps the closing rows with no border with the last 2 rows of the table.
  The window: `previewWindow/sent.ts` (`sentText` «Στάλθηκε στον εκτυπωτή: 3 σελίδες», `REST_MS` 3 s; `st.rest`), the box «Πρόσεξε πριν τυπώσεις» (`warnHtml` in `window.ts`; the warnings of the export go
  `printPreview(file, …, warnings)` → `previewHtml` `init.warnings`), and `print:close` destroys a window that does not close. The ΗΚΑΙ/ΦΡΟΥΡΑ list warning names who was left out (`listsOver().left`). Tests: `test/pr211-*.test.ts`.
- Own Excel forms: no left files, old signers, changed files (PR 2.25, Michael 15/12; P-161 P-187 P-188 P-092 P-140 P-141 a,b P-190 a; the one paper change: an old name under a signature goes out when the answer is «Άδειο κελί»): «Μόνο εκτύπωση» writes a temp file (`main/features/reports/printOnly.ts`, `printPreview` `onClosed` removes it), `dupName.ts` + `repRun` `opts.dup` / `exists` = «Αντικατάσταση» / «Νέο αρχείο (2)»; old names `core/reports/oldSigners.ts` (uses `otherName`; answer `Report.oldSig` by name text), `oldSigNames.ts`, main `reportOldSig.ts` (`saveClean`, `sigNamesOf` → `TplInspect.sigNames`), screen `pages/reports/ui/map/OldSigBox.tsx` + `model/oldSig.ts`; changed file `core/reports/tplCarry.ts` (columns by heading text) + `ui/SameFileDialog.tsx` (`answerSame` in `pageTpl.ts`); the cell `unitNom` («4η ΙΛΗ», `unitNom.ts`); «Τα χαρτιά της μέρας» window has the ΗΔ line and `startTicks`. Tests: `test/pr225-*.test.ts`.
- Document headers («Επικεφαλίδες εγγράφων»): pictures on disk `main/shared/images` (IPC in `main/features/images`); the
  picker every export uses is `renderer/entities/doc-head`; the settings section is `renderer/pages/settings/ui/heads/`;
  pictures inside Excel are `main/shared/excel/xlsx/{pictures,drawings}.ts`.
- Unit template mapping («Πρότυπο μονάδας»): the engine is pure in `core/excel-in/{tplMap,sheetEval,backForm,hkRules}.ts`;
  main reads and fills in `main/{tplAdapt,fillAdaptive,backFill,frontBoxes}.ts` and `main/features/forms/tplIpc.ts`; the dialog is
  `renderer/features/tpl-map`; its IPC part is `shared/ipc/tpl.ts`.
- Other-unit lists («Αντιστοίχιση…» of ΦΡΟΥΡΑ and Εξοδούχοι: a service list, outs and leaves side by side, rooms with VLOOKUP): the
  engine is pure in `core/excel-in/{unitLists,listCommon,listSvc,listOuts,listHeads,listSvcPosts,listSvcCont,listRooms,listMap}.ts` (`unitLists.ts` re-exports
  them); main fills in `main/tplLists.ts`, `main/tplFit.ts` (rows and hours follow the app) and `main/shared/forms/listFill.ts` (the `fillFroura` / `fillOuts` of the engine
  try the saved list mapping first; `main/formEdit.ts` (+ `formEditTypes.ts`) changes the structure of the service list in the output copy: takes blocks out,
  puts an app service or a state list in with the look of an existing block, when the mapping has `show:'remove'` or `add`); the dialog
  is `renderer/features/list-map`; its IPC part is in `shared/ipc/tpl.ts`.
- Seats that break a rule (sim findings P-160, P-167): `core/duty/ruleBreaks.ts` `ruleBreaks(s, days)` lists the filled soldier seats whose
  person fails `guardUnavailable` now (hard rules only; not the warnings `noWeaponWarn`, `strictOnly`, `lastResort`, `statusWarn`; cadre seats
  are not judged). The command `refillBroken` (`core/commands/handlers/refillBroken.ts`) empties only the sent seats and fills them with
  `fillDay(..., only)`, one undo, never a past day. Screen: `renderer/pages/guard/model/{breaksView,useRuleBreaks}.ts` (texts, hook),
  `ui/BreaksDialog.tsx` + `ruleBreaks.css` (the list), the banner in `ui/GuardNote.tsx`; a full day with such seats is not «πλήρης» in the
  banner, `DateBar` (`broken`), the closed block row, the bar, `FrouraPv` and «Σήμερα» (`pages/today/model/brokenTask.ts`). No output changes.
  P-218 (Michael 7/12): a seat of a «Ίδια άτομα» duty whose only reason is the limit of duties is not a break (`ruleBreaks`); the same fill keeps a team man over the limit with a warning (`placeStay` in `core/duty/autofill.ts`, P-196 b); `BreaksDialog` starts with today's seats not ticked (`BREAK_TODAY`), the link says `breaksLink` «Δες όλες από dd/mm (N)», and the text of `refillBroken` names who changed (up to 5, then «και N ακόμα»).
- The seat picker says who, and why (PR 2.19, Michael 9/12; P-156 P-108 P-033 P-201 P-122 P-205 P-117 P-234 P-267 d P-265 c P-100 a; M-06; no paper change except the one switch below): three boxes of a fixed size
  (`ui/SeatPickBox.tsx` `PickBox`: a title line with «Δείξε» at its right end, a list that scrolls inside; `SeatPickBar` = search + room filter; look in `ui/seatPick.css`; the window is full height at once). `model/useSeatPick.ts` makes the groups
  once: «Μπορούν», «Έχουν έξοδο» (`core/duty/pickExit.ts` `exitOnly`: his exit is the ONLY reason; `seatPickRows` `exit`; the order of the group = `orderFor` on `withoutAllExits`), «Δεν μπορούν» (duties of the month and room on each row).
  Choosing a man with an exit = ONE `assign` with the optional `dropOut` (`handleAssign` runs `outs` to cancel that day's exit first; one undo; `StayAsk.dropOut` keeps it through the «Ίδια άτομα» question). «Γιατί πρώτος»: `core/duty/orderWhy.ts`
  (one line from the fairness numbers + an absence that ended in the last 7 days; the ORDER is not changed, Q2). The month count is ONE function for the seat line and the picker: `core/duty/seatCount.ts` `monthCountOf` used by `model/seatMeta.ts`
  (`seatMeta` = «Σ.Ι. Ι3 · 3 υπηρεσίες τον μήνα», `PostRow` `meta`). Namesakes: the picker shows `fullName` (father's name), `model/seatNames.ts` `twinShorts` / `seatName` for the closed block line (screens only, never a paper); «χωρίς αρ. όπλου» = `noWeaponWarn`;
  `whyText` says «Λ/Υ – Δ/Υ», never `ly`. Q7: `blocked(k, p, why, both)` + the button «Βάλ' τον και στις δύο…» only when `twoMode` is 'never' (a training centre): by hand, with a written reason (`TWO_RULE_TXT`); the fill still never does it.
  Q9: optional `Settings.fixedNoWk` (`Partial<Record<postKey, true>>`, missing = on = as before; switch «Και ΣΚ / αργίες» in `FixedDialog`) read by `core/duty/fixedWeekend.ts` `fixedOnDay` (autofill and the ΗΚΑΙ Λ/Υ-Δ/Υ line: the paper changes only when the user turns the switch off);
  `fixedExitWarn` gives a warning only (never a block) on the Εξοδούχοι row (`OutRow` `perm`) and in `outsChecks`. Q1: optional `fromTime` on the commands `decideRequest` and `approveMany` (written into the leave only when the request has none and the type takes a time);
  `ApproveDialog` asks «Ώρα αναχώρησης» (default = `dayTimes().out`, `widgets/requests/model/hourAsk.ts`), «Έγκριση επιλεγμένων» has one hour field (`useManyApprove` `hourFor`). Tests: `test/pr219-*.test.ts`.
- Template map («Χάρτης προτύπου», Michael 4/12): for a form of another unit the app keeps what goes into each cell
  (`settings.cellMaps`, stored shape `core/model/cellMapStore.ts`; keyed by the sha1 of the template file). The checked map, its
  reading and the value of every cell for a day are pure in `core/excel-in/cellMap.ts` (count cells = the rules of `hkRules.ts`,
  seat cells = the person of a service seat, text cells = a text with the day in it, list cells = the i-th person of a state list);
  commands `setCellMap` / `dropCellMap` in `core/commands/handlers/cellMap.ts`. `main/shared/forms/cellFill.ts` (`fillByMap`) writes ONLY the cells of the map through
  `safeWrite`; `fillFroura`, `fillOuts` (`listFill.ts`) and `fillHkaiFor` try it first. A file that is not a form of the app and has no map and
  no saved mapping stops with `UnknownFormError` (`main/shared/forms/unknownForm.ts`): the app writes nothing.
  The screen «Χάρτης…» of a services form (step 2, opened from Ρυθμίσεις › Αρχεία Excel › Έντυπα): the model, the actions on the draft and the
  check are pure in `core/excel-in/cellMapEdit.ts`, the proposals from the old list detection in `core/excel-in/cellMapPropose.ts` (`proposeSvc`);
  main reads the file in `main/cellMapModel.ts` (`mapModelOf`; `mapTry` fills a copy in memory for a real day with `fillWithMap`, the code of the
  export; the unit's file is never written; an old .xls is refused) and answers in `main/features/forms/cellMapIpc.ts` (`mapModel`, `mapTry`,
  `mapSave`; IPC part `shared/ipc/cellMap.ts`); the dialog is `renderer/features/cell-map` (`SheetPic` = the sheet as it prints, cells picked
  by click, Ctrl+click or drag; panel «what goes here»; tab «Έλεγχος» = the form filled for a real day). `CellMap.skip` = seats the user said
  are not on this form; «Αποθήκευση και χρήση» opens only when every seat has a cell or that answer.
  Rows of the form (step 2c, main #588): `CellMap.ops` (`RowOp`: delete rows, copy rows below a row) are done again in memory on the
  unit's file at every export, trial and picture, BEFORE the cells are written (`main/shared/forms/cellEdit.ts` `applyRowOps`; a row with a
  formula is never deleted; an op that cannot be done stops the export with `RowOpError` and nothing is written). The cells of the map are
  the places AFTER the changes, the key stays the sha1 of the ORIGINAL file, and the unit's file never changes. The draft cells follow their
  rows (`shiftSlots`, `backOp`, `copiedRows` in `cellMapShift.ts`; copied rows get no proposals); on the screen «Γραμμές του εντύπου» is
  `ui/RowsBox.tsx` with `model/rows.ts` + `model/useRows.ts`. A text cell with no text = the cell goes out empty («Άδειο κελί»); `listRank` =
  which person of a state list a cell takes (no gaps).
  «Το πρότυπο δεν είναι έτοιμο» (step 2d, main #590): when the unit's services file does not fill (a map that is not finished, an unknown
  form), main adds `tplStop {form, file}` to the failed result of the export and of the preview (`main/features/exports/forms.ts`
  `tplStopOf`). The export window (`renderer/shared/model/ExportProvider.tsx`) then offers «Άνοιξε τον χάρτη…» and «Βγάλ' το με το έντυπο
  της εφαρμογής» (`ExportOpts.appTpl`, this time only; `OutRec.appTpl` keeps the same form for the automatic refresh); the preview
  (`widgets/real-preview`) shows the same button. `renderer/shared/model/mapOpen.ts` (`MapOpenCtx`, `useMapOpen`) lets them ask
  `app/MapOpenProvider.tsx`, which holds the `CellMapDialog` (loaded on demand, so the first file of the app does not grow). `liveSkip`
  (`cellMapEdit.ts`): a seat that gets a name cell leaves `CellMap.skip`.
  The ΗΚΑΙ by headings (step 3a, main #592): the user says what a HEADING of the form means (`CellMap.heads`, `MapHead`:
  `who` = which ΗΚΑΙ rows, `col` = which state, `skip` = not counted) and `core/excel-in/cellMapHk.ts` gives the count cells where a «who»
  heading (left of the cell, or above it) meets a «what» heading (`crossCells`; another label between a heading and the cell stops it; a cell
  with a formula, a label or inside a merge is never a count cell). `proposeHeads` / `headGuesser` = the headings the app reads with certainty
  (a total and «Διαθέσιμοι» are never proposed); `askHeads` = labels next to answered headings that want an answer; `hkCover` = ΗΚΑΙ rows and
  states with no cell (save gate; `CellMap.skip` keys `row:` / `col:`); `hkUnshown` = the people of the day no cell counts (the export always
  says it, `cellFill.ts` `hkWarnings`). `hkRules.ts` `liveCol`: a saved total of a whole group also counts own columns added later.
  Main: `hkModelOf` in `main/cellMapModel.ts`; `mapModel` / `mapTry` / `mapSave` accept the form `hkai` (map kind 'hkai', no phase; its only changes are the new rows and columns of step 4b).
  The ΗΚΑΙ screen «Χάρτης…» (step 3b, main #594; opened by «Χάρτης…» on the ΗΚΑΙ row of Ρυθμίσεις › Αρχεία Excel › Έντυπα and by «Άνοιξε
  τον χάρτη…», `MapOpenProvider` picks it for the form `hkai`; `tplStopOf` also answers for an ΗΚΑΙ file): the draft is pure in
  `core/excel-in/cellMapHkDraft.ts` (`HkDraft` = answered headings + cells said one by one (`own`: a count in a «label: number» form, a text with
  the day) + cross cells taken out (`off`) + `skip` + `zero`; `hkSlots` = the map cells of a draft, `hkDraftOf` = the draft of a saved map,
  `hkPropCells` = yellow cells, `hkCoverShown` / `hkPrune` / `hkWhyNot` = what is missing and why «Αποθήκευση και χρήση» is closed, `leftGuess` =
  a ready answer for an empty cell next to a label the app reads, and the words of the picks). The dialog is in `renderer/features/cell-map`:
  `model/hkView.ts` (what the body draws, the changes of the draft), `model/useHkMap.ts`, `model/useHkPanel.ts`, `ui/HkMapDialog.tsx`,
  `ui/HkMapBody.tsx` (blue = answered heading, green = map cell with the number of the day, yellow = proposal, red = label that wants an
  answer), `ui/HkSummary.tsx`, `ui/HkHeadPanel.tsx` (what a label is), `ui/HkCellPanel.tsx` (cells one by one), `ui/HkPicks.tsx`.
  «Το αρχείο άλλαξε» (step 4a, main #596): the unit changed its form in Excel, so the file has another sha1 and no map. When a map is saved
  as done the app keeps the file as `data/Πρότυπα εντύπων/map-<sha1>.xlsx` (`main/shared/forms/cellMapKeep.ts`; never deleted; the USB copy
  takes it, `TPL_FILE` in `main/shared/images/store.ts`). Pure: `core/excel-in/cellMapMove.ts` (`priorMaps` = the done maps of the earlier
  forms of the same file: same kind, phase and file name; `sameForm` = every text with a letter outside the map cells, every formula and every
  merge is in the same cell; `movePlan` + `moveMap` = the map on the new sheet and what stayed, what moved, what was not found: a cell is
  carried only when its place is certain) with `core/excel-in/cellMapAlign.ts` (`alignSheets`: where every row and column of the old sheet is
  in the new one; lines with a word that only they have are matched first, in order). Main: `main/cellMapCarry.ts` (`mapSource` = which file
  and map the export fills: `{}` = as always, `{map}` = the same form saved again: the new file with the map it had, `{copy, warn}` = the form
  changed: the kept copy with its map and the warning «Το αρχείο … άλλαξε», until the user saves a done map for the new file; `carryMap` +
  `withMoved` = the earlier map on the new file for the screen, `MapModel.moved`), `main/cellMapSheet.ts` (the sheets and texts both read),
  `produce` in `main/features/exports/build.ts` (asks `mapSource`), `cellMapIpc.ts` (`MapScreen.pvWas` = the picture «Όπως ήταν»; `mapModel`
  with `moveTo` = «Μετάφερε τον χάρτη σε αυτό το φύλλο»; `mapSave` keeps the copy and drops the maps of the earlier forms in the same command,
  `setCellMap` `drop`, one undo). Screen: `ui/MovedBox.tsx` (`MovedBox`, `WasSwitch`, `WasPic`) with `model/moved.ts` + `model/useMoved.ts`:
  how many cells stayed, how many are in another place («Δείξε τα», «Σωστό»: «Αποθήκευση και χρήση» stays closed until the user pressed it),
  which were not found, new rows and columns.
  «Πρόσθεσε στο έντυπο…» of the ΗΚΑΙ (step 4b, main #599): `RowOp` `row` / `col` (`GrowOp` in `cellMap.ts`) = n new rows below rows
  r…r+n-1, or n new columns right of columns c…c+n-1, each like the line next to it (look, merges, formulas; no texts or numbers), `put` = the
  texts of the new line (its title); an older version cannot read a map with these and does not use it. Pure: `core/excel-in/cellMapShift.ts`
  (`refRC`, `rcRef`, `Shift` = a `RowOp` or the way back of a new column `delc`, `refAfter`, `shiftSlots`, `backOp`, `copiedRows`;
  `cellMapEdit.ts` re-exports them), `hkShift` / `shiftHeads` in `cellMapHkDraft.ts` (the draft and the proposals follow a new line),
  `core/excel-in/cellMapPlan.ts` (`movePlan`, `dataCells`; `cellMapMove.ts` re-exports `movePlan`: with step 4a a `row` / `col` change is done
  again on the new sheet only when its lines are still next to each other there, else it is lost). Main: `main/shared/forms/cellGrow.ts`
  (`growLines`, called by `applyRowOps`: the new lines with the look, the merges and the formulas of the old ones; merges that end at the old
  line and the print area grow; shared formulas become plain first, `xlsx/reFormula.ts`; only the own sheet) with `cellGrowRefs.ts` (the text
  of a formula: `ownRefs` = for the new cell, `takeIn` = a range that ends at the old line grows and a term of a sum gets a new term;
  anything else stays and its cell goes to the notes, `MapModel.opNotes`); `hkModelOf` takes the `ops` of the draft and gives the form AFTER
  them (`MapModel.spans` = the rows and columns a merged label takes, `mergeSpans` in `cellMapSheet.ts`); `mapCopy` + IPC `mapCopy`
  (`map:copy`) = «Αποθήκευση αντιγράφου ως…» (ΗΚΑΙ and services: the unit's form with the changes in a NEW file, never over the unit's file);
  `opsInside` in `cellMapCarry.ts` = that copy became the unit's file: the map applies with no changes and no warning. Screen:
  `ui/GrowBox.tsx` (`GrowBox` = a title and «Νέα γραμμή κάτω από…» / «Νέα στήλη δεξιά από…» under the panel of a label; `GrowNote` = «Αλλαγές
  στο έντυπο» with the formulas the user must check and «Αναίρεση τελευταίας αλλαγής»; `CopyBtn`, also in «Γραμμές του εντύπου») with
  `model/grow.ts`, `model/useGrow.ts`, `model/useCopyOut.ts`.
  New sources (A2-A4, Michael 6/12; `core/excel-in/cellMapSources.ts`): a seat cell with key `cd:<serviceId>` = the cadre member on that cadre duty of the day
  (`cadreOn`; nobody = empty cell; never in the save gate); more seat parts `whoSpec` (name part), `wpn`, `spec`, `phone`, `asm`, `si`, `father` (empty value = empty cell);
  text words `{out}` `{back}` `{backDn}` (`mapText` now takes the state; `dayTimes`); lists `out:DN` / `out:EXIT` and the list column `ret`. Copies of a unit's form only; no output of the app changes.
  Old cells (P-074/P-080/P-095, Michael 6/12): text of the unit's form that the map does not write (a soldier, deleted soldier or cadre
  name, a date, an hour after ΕΞΟΔ/ΕΠΙΣΤΡ, a number of 5+ digits, a penalty or leave word beside a list or seat cell). Pure in
  `core/excel-in/cellMapOld.ts` (`oldCells`, `oldWarning`, `oldSay`) with `cellMapOldIndex.ts` (the names and words of the state) and
  `cellMapOldProp.ts` (the proposal of a cell, else «Άδειο κελί» = a text slot with text ''). `CellMap.keep` (additive; «ref» or «sheet!ref»)
  = cells the user said stay as they are; the reader drops junk keys only. Save gate: «Αποθήκευση και χρήση» stays closed while an old cell
  has no answer (`whyNotReady`, `hkWhyNot`, `footSay`: «N παλιά κείμενα χωρίς απάντηση»). Export: `main/shared/forms/cellOldRead.ts` +
  `fillWithMap` add ONE short warning «Το έντυπο έχει N παλιά κελιά.» (PR 2.15; no list; the toast has «Δες τα»); the paper is still made. Screen: `ui/OldBox.tsx` (`OldBox`, `OldPick`), orange
  `TINT.old`, `model/old.ts`, `model/useOld.ts`; the ΗΚΑΙ `HkCellPanel` and `HkSideBody` also have «Άδειο κελί».
  A new service on the unit's own form (sim P-151, P-152, P-153, Michael 6/12): `RowOp` `copy` has two optional fields,
  `times` (1…`MAX_GROW` copies one below the other, ONE change and ONE undo; `copyAdds` = `n * times` new rows, used by `rowAfter`,
  `backOp`, `copiedRows`, `opsCount`, `movePlan`) and `svc` (`SvcOpt.value`); a map without them reads as before. A copy with `times` or
  `svc` is a «new service» copy: `copyInfo` (`cellMapShift.ts`: row → source row, block, service, `ask`) tells `oldCells` that the texts it
  brought along are old cells (`OldWhy` `copy`: orange, proposal «Άδειο κελί», the save gate stays closed); a copy of an older map
  (no `times`, no `svc`) is not asked. `core/excel-in/cellMapCopy.ts` (`copyPlan`, `copyHours`) = the seat cells of the new rows
  (seats 1…n of the service, the parts of the source row) and the yellow proposals (label of the source service → label of the new one,
  hours «HH:MM - HH:MM» → the first shift of the seat, the number of the source seat → 1…n); the screen runs it in `model/useRows.ts` after
  main gave the new picture (`afterRowOp` takes the plan; the undo gives the seats back to `skip`); `ui/RowsBox.tsx` has «Πόσες φορές» and
  «Για την υπηρεσία» (not for the Εξοδούχοι file). Main: `main/shared/forms/cellCopyHide.ts` (`hideIdleRows`, called by `fillWithMap`: the rows of
  a copy with `svc` are hidden, not deleted, on a day the service has no seats; the print layout skips hidden rows) and
  `main/shared/forms/cellCopyTotals.ts` (`growTotals`, called by `runOp` after a copy: a formula range that ends at the row `to` grows
  with `takeRanges` of `cellGrowRefs.ts`; other formulas that read row `to` go to the notes, `MapModel.opNotes`). `core/excel-in/cellMapSkip.ts`
  (`skippedOnDay`, `skipWarning`, `skipCountOf`, `skippedAhead`): a seat in `CellMap.skip` that has a person on the day and is not in `CellMap.skipSeen` (optional, additive: seats of `skip` the user confirmed with «Σωστό, δεν μπαίνουν ποτέ», pruned to `skip` on read and on save; `Draft.skipSeen`, `seeSkip`) gives ONE warning
  of the export («N θέσεις της μέρας δεν είναι στο χαρτί: …», `cellFill.ts` `skipWarnings`); `mapOpenOf` (`main/features/exports/forms.ts`)
  adds `mapOpen` to the export result and to `FormPv` (with `offPaper`), so the toast and `RealPreview` offer «Άνοιξε τον χάρτη…» and
  `FrouraPv` (`pvLine`) does not say «✓ Πλήρης»; the map screen lists the skipped seats that have people from today on first, with
  «Βάλ' τες στο έντυπο» (`Summary.tsx` `SkipList`, `RowsProps.onWant`). Copies of a unit's form only; no output of the app changes.
  Name lists, Εξοδούχοι and the back page of the ΗΚΑΙ (step 5, main #601 #602 #603). The shapes of a map are `core/excel-in/cellMapTypes.ts`
  and their reading from the settings `cellMapRead.ts` (`cellMap.ts` re-exports both; an older version cannot read a map with anything
  of step 5 and does not use it). Lists: `core/excel-in/cellMapLists.ts` = the sources of a list cell (`st:*` a state list, `out:OUT` /
  `out:STAY` the Εξοδούχοι and the Παραμένοντες of the day as the app's own form gives them, with «Αυτόματοι εξοδούχοι»; `room:<n>` the
  soldiers of a room), the columns next to rank and name (`MORE_PARTS`; the remark of an exit is `core/outs/outsNote.ts`) and `listRows`;
  `CellMap.grow` = lists that get new rows in the output when the day has more people than rows (`main/shared/forms/cellListGrow.ts`
  `growLists`, run by `fillWithMap` after the row changes: `growLines` with `down`, at most 300 rows, lists side by side share the rows).
  A cell on another sheet of the same file has `sheet` (`core/excel-in/cellMapSide.ts`: `viewSlots` / `unviewSlots` = the cells as a
  sheet sees them, `sideCount`, `listSums`, `liveGrow`); main gives that sheet with `sideModelOf` (`mapModel` with `side`, worker job
  `sideModel`), the trial shows it with `view`, and in «Το αρχείο άλλαξε» its cells stay only when that sheet is the same form
  (`sidesGone` in `cellMapCarry.ts`). Εξοδούχοι: map kind `outs` (`mapModelOf` with `kind`; `main/cellMapOuts.ts` `outsSheet`,
  `proposeOuts` = proposals from the old detection); `fillOuts` tries the map first, and a file where the app finds no list on any sheet
  stops with `UnknownFormError` (`outsParts` in `main/shared/forms/outs.ts`); `tplStopOf` also answers for `outs`. Back page: cell kind
  `back` (`core/excel-in/cellMapBack.ts` with the item names in `cellMapBackItems.ts`: a section of the day's changes in ONE cell = all its
  lines, in SEVERAL cells = one text line each, wrapped to the cell width; single items = officers of the day, Λ/Υ, Δ/Υ, guards, vehicles,
  accidents; `CellMap.skip` keys `back:<item>`); the values are made in main (`main/shared/forms/cellBack.ts` `backWrites`, which also
  says every item of the day with no cell; a map with no back cell gives ONE line, only on a day with changes) and the proposals in
  `main/cellBackPropose.ts` (`proposeBack`). Screen: the services dialog is also the «Χάρτης…» of the Εξοδούχοι row (form `outs`: lists
  and texts only); `ui/ListForm.tsx` («Άτομο λίστας»), `ui/ListsNote.tsx` (`ListsNote`, `SideSelect` = «Άλλο φύλλο του αρχείου»,
  `SideNote`, `OutsHint`) with `model/lists.ts`, `model/side.ts` (the draft as the sheet on the screen sees it), `model/useSide.ts`;
  the ΗΚΑΙ dialog has `ui/BackForm.tsx` (`BackForm` = «Πίσω σελίδα» of a cell, `BackNote` = «Πίσω σελίδα» of the summary),
  `ui/HkSideBody.tsx` (another sheet of the file: back page cells and texts only) with `model/back.ts` and `model/useHkBack.ts`.
  Sim fixes round 3, unit forms (PR1): «Νέα έκδοση από…» on the unit's duty form (P-199): `core/excel-in/cellMapVersions.ts` (`foldVersions`, `svcCaption`) makes ONE
  entry of the services in `mapServices` (`SvcOpt.from`: the old keys for the first seats + the extra seats of the newest version); `seatAlias` (`core/duty/posts.ts`,
  remembered by `stateOn`) lets `cellMapsOf` read a saved seat with a new-version key as the seat at the same place of the first version (stored map unchanged);
  `unplacedWarning` / `unplacedCountOf` (`cellMapSkip.ts`) = ONE warning «N ονόματα δεν μπαίνουν στο έντυπο της μονάδας: …» (export, preview `offPaper`, «Άνοιξε τον χάρτη…»).
  Rows of a service that still has seats (P-200): `RowOp` `hide` (`HideOp`, `cellMapTypes.ts`: no row moves; an older version refuses the map) hides rows like a copy with `svc`
  (`copyInfo`, `main/shared/forms/cellCopyHide.ts`; `hideOps` keeps them in `flat`); the question is `ui/RowsAsk.tsx` with `aheadOnRows` (`core/excel-in/cellMapHide.ts`:
  only a service with dates). A copy of the unit's form (P-180): `CellMap.copies` (sha1 hex, additive) is noted by `noteCopy` in `cellMapIpc.ts` (`withCopy`, `cellMapMove.ts`);
  `priorMaps` matches it under any file name. Multi-day files keep the styles of every day: `main/shared/excel/xlsx/mergeStyles.ts` (`foldParts`, used by `merge.ts`).
  PR2 checks of the map (Michael 7/12, additive; no output of the app changes). P-215: `core/excel-in/cellMapHkDraft.ts` `hkWhyNot` also stops the save when `hkDouble`
  (`cellMapHkDouble.ts`) finds one ΗΚΑΙ row counted in two sheet rows of one column («Η ίδια κατηγορία μετριέται σε δύο γραμμές…»). P-211: in an ΗΚΑΙ map a
  1–4 digit number in a row or column with a count cell is an old text (`OldWhy` `num`, `cellMapOld.ts`); a label that is only «ΔΥΝΑΜΗ» is proposed as the
  strength column (`headGuesser`). P-178: `core/excel-in/cellMapDn.ts` (`dnTwice`, `dnToExit`, `dnWarnings`): a map with `out:OUT` and `out:DN` asks «Θες Εξοδούχοι χωρίς ΔΝ;»
  (`Summary.tsx` `DnNote`, `draft.ts` `dnFix` / `dnKeep`, answer `CellMap.dnBoth`; `ListForm` offers `out:EXIT` first); a saved map with both and no answer gives
  an export warning. P-213: the text words `{unit1}…{unit3}`, `{unitName}`, `{commander}`, `{sergeant}` (`MAP_WORDS`); `CellMap.seen` (`MapSeen`, written by
  `mapSave` in `main/features/forms/cellMapIpc.ts`) is the unit and signers at the save; `core/excel-in/cellMapSeen.ts` (`seenWarnings` in `fillWithMap`: ONE warning, and
  `mapOpenOf` gives «Άνοιξε τον χάρτη…» for it and for the ΔΝ one; `seenProposal` + `OldMap.seen` = old cells `unit`). A name under a signature title that is not a signer of
  the settings is an old text with the proposal `{commander}` / `{sergeant}` (`oldKeeps`, `signerWord` in `cellMapOldProp.ts`). Test: `test/pr2-*.test.ts`.
- Settings changes and the papers of today (sim-fixes-r3 PR3, Michael 7/12; P-200, P-191, P-177, P-195): a refresh of the made forms that only
  `settings` asked for (`formsChange` in `main/features/autowrite/formsChange.ts`; flags `formsDataChanged` / `formsHold` in `main/app/state.ts`) does NOT
  write a form of today or an earlier day (`holdsBack`, `staleText` in `main/features/exports/staleHold.ts`): `OutRec.stale` / `FormOut.stale` (additive in
  `forms.json`) holds the words; `renderer/pages/reports/ui/StaleBox.tsx` (tab «Τα χαρτιά της μέρας») and `FormsCard` show «παλιό» and «Ξαναγράψε το»
  (`exportFile` with `ExportOpts.again`: the sigs, header and form of the made file stay). `holdPastForms()` (`autowrite/schedule.ts`) makes the NEXT refresh
  settings-only (for a restore; no caller yet). Changing ΣΒΕΝ/ΣΠΕΝ asks first (`pages/guard/model/phaseAsk.ts`, `phaseDialog` in `GuardBar.tsx`).
  «Νέα υπηρεσία» asks «Από πότε;» (`features/duty-blocks/ui/FromField.tsx`, `WhenPick` in `model/steps.ts`; command `addBlock` has `from`, default tomorrow).
  `blockVersion` copies the Σ.Ι. and Καταστάσεις answers to the copy (`copyWhoAnswers`). No output of the app changes.
- Unit's forms: «Χάρτης…» opens first, the folder stays (PR 2.13, Michael 9/12; P-078 P-091 P-210 P-179 P-228 P-090 P-231 P-182 P-114 P-155a R3-1; no output change): the row of a form in Ρυθμίσεις › Αρχεία Excel
  has «Χάρτης…» as its main button (`FormsCard.tsx`); «Κελιά…» / «Φύλλα…», «Πού γράφει…» and «Προεπιλογή» are in its `MoreMenu`. «Το Excel της μονάδας…» (`useForms.pickTpl`) saves the file with the sheets
  main found (`pickedBinding`, `formsView.ts`) and says what the app knows (`FormInfo.map`, from `main/features/forms/mapKnown.ts` `knownMapOf`; pure in `core/excel-in/cellMapKnown.ts`: `mapKnown`, `knownSay` «Ο χάρτης
  κρατήθηκε (48 κελιά)» / «Το αρχείο άλλαξε…»); a new file opens the map; an old .xls keeps the old window. «Προεπιλογή» keeps `dir` and `monthly:false` (`defaultBinding`). «Αποθήκευση αντιγράφου ως…» opens in Έγγραφα;
  a copy made before the map is saved is noted in memory (`noteTo` / `copiesFor`) and `saveMap` writes it in `CellMap.copies`. The «no cell» warnings of the back page end with `ADVICE` and give «Άνοιξε τον χάρτη…»
  (`core/excel-in/cellMapAdvice.ts`, `mapOpenOf`). The check window offers «Μία φορά με το έντυπο της εφαρμογής» when the unit's file is in use (`ExportResult.ownForm`, `Gate.own`). The ΗΚΑΙ map screen says ΗΚΑΛ in a Λόχος (`HK()`).
  «Βγάλε όλους όσοι μπορούν» gives a man whose duty of yesterday ends after the exit start the remark «Βγαίνει ΩΩ:ΛΛ (τέλος υπηρεσίας)» (`dutyEndsAfterOut` in `core/outs/autoOut.ts`, `makeAllCan`). Test: `test/pr213-forms-first.test.ts`.
- One folder for the papers of a day (PR 2.27b, Michael 15/12; P-172; no output change): after «Φάκελος…» of one form (`useForms.pickDir` → `model/useFolderAsk.ts`), if other daily forms write elsewhere (`otherPapers` in `pages/settings/model/sameFolder.ts`; not `check`), `ui/sections/FolderAsk.tsx` asks «Να πάνε εκεί και τα άλλα χαρτιά της μέρας;»; «Ναι» = ONE `setSettings` of `forms` (`movedForms`, one undo), «Όχι» or close = only this form. «Προεπιλογή» and a one-time folder never ask. Test: `test/pr227b-same-folder.test.ts`.
- «Χάρτης…»: fewer presses for each cell (PR 2.14, Michael 10/12; P-075 P-079 P-184 P-168 P-154 P-181 P-220 P-085b). A new cell of the services
  map opens on the kind of the last cell put (`nextKind` in `model/usePanel.ts`: a list stays a list), on the next seat with no cell and on the
  part `who` (rank and name, also for a cadre seat; the one output change: a seat cell placed by hand writes what the proposed ones write).
  `core/excel-in/cellMapSeats.ts` (`seatHasCell`: any cell with a name is the cell of the seat; `seatChoices`: seats with a cell show «✓» and go
  last; `freeSeats` uses it). The button that puts an answer is in a `.cmap__put` row, sticky at the bottom of the panel. ΗΚΑΙ: single lines
  under the table are proposals: main gives `MapModel.boxes` (label → box with a cell look, `main/cellMapBoxes.ts`), `core/excel-in/cellMapHkLines.ts`
  `hkLines` = the yellow cells (same rule as `leftGuess`; none inside a table), counted with the other proposals and accepted by «Δέξου» or the
  «Σωστό» of the cell. «Δεν μετριέται» is a button on top of the label panel. «Οι άνδρες της υπηρεσίας …» (`SVC_PICK`,
  `core/excel-in/cellMapHkSvc.ts` `svcColumns` = the services whose «Στήλη ΗΚΑΙ» is an own column) is a choice of «Τι μετρά», with a `GoLink` to
  «Δικές μου στήλες». `OutsHint` counts the proposals. Test: `test/pr214-*.test.ts`.
- Old texts and old names on the unit's forms (PR 2.15, Michael 10/12; P-183 P-268 P-212 P-256 P-158; the one paper change: an old text beside a list cell goes out when the answer is «Άδειο κελί»):
  `core/excel-in/cellMapOther.ts` (`otherName`: rank + (specialty) + name of a person who is not in the app; `penaltyLine`: a penalty word with a number; `weekdays` / `weekdayText`: ONE weekday on a sheet is
  the day it was written, a row of weekday headings is not; `besideList`: a text right of a list cell in the row of the list, with no map cell to its right) feeds `oldCells` (`OldWhy` `beside`, `other`, `day`; proposal «Άδειο κελί»,
  `{weekday}`, or «Αξιωματικοί υπηρεσίας» of an ΗΚΑΙ for the box next to «ΑΞΚΟΣ ΥΠΗΡΕΣΙΑΣ ΛΟΧΟΥ:»). `core/excel-in/cellMapGone.ts` (`goneWarnings`, called by `fillWithMap`): a TEXT cell of the saved map that is the name of a man out of the strength
  or deleted gives «Το κελί C30 γράφει ΘΑΝΟΣ ΜΙΧΑΗΛ, που είναι εκτός δύναμης …» (`goneWarned` → «Άνοιξε τον χάρτη…»; the advice «Κάν' το «Μόνιμη θέση…»» only when `permsOf` has the text, i.e. when the button shows); `formsNaming` lists the forms that write a man by name in «Εκτός δύναμης…» (`impactRows` `forms`, `CadreLeaveDialog`).
  «Μόνιμη θέση…» (`OldIndex.perms` / `permsOf`: the permanent person of a post in `settings.fixed` as the texts `whoSpec` / `who` / `name`; `OldCell.perm`, `oldPerm`, `OldAnswer` `perm`; `TextForm`) makes a fixed name cell the seat cell of that post.
  `main/features/exports/oldOnce.ts`: the old-cells warning (`oldWarned`) shows once for each form and day in this run of the app (the preview always says it); `TplStop.see` = the only reason is old cells, the button says «Δες τα». Test: `test/pr215-*.test.ts`.
- Sets of services keep their map (PR 2.16, P-192 P-194 a P-198 a b; no paper change): `addPhase` also copies the services maps of the original set for the copy, in the same command (`core/commands/phaseMaps.ts` `mapsForCopy`; the copy keeps the seat keys; additive entries of the stored shape). The set list has the title «Σετ υπηρεσιών»; «Διαγραφή» of an own set asks first (`DelPhaseDialog` in `BlockExtras.tsx`); the screens say «σετ υπηρεσιών» where they said «έντυπο». Test: `test/pr216-set-map.test.ts`.
- «Ημερολόγιο κωλυομένων» month + father + room (P-150, Michael 10/12; paper change: this paper only): the choice «Όλος ο μήνας» is the route param `imMonth` (screen state, nothing saved; `useImer.tsx`, `ImerTab.tsx`), the range is `core/statuses/imerMonth.ts` (`monthRange`, `monthShift`); the Excel `imerBook` now lives in `main/excelImer.ts` (re-exported by `excel.ts`) with the columns ΠΑΤΡΩΝΥΜΟ and ΘΑΛ. after ΟΝΟΜΑ (7 fixed columns, pane `xSplit` 7; ΟΝΟΜΑ has no «του …»). Test: `test/prp150-imer-month.test.ts`.
- Duty check of another unit («Αντιστοίχιση…» of the monthly grid): `core/excel-in/{dutyGrid,dutyUnit}.ts`, dialog
  `renderer/features/duty-map`.
- Roster of another unit («Αντιστοίχιση…» of the Δυναμολόγιο: cadre inside the list, own ranks, ΙΛΗ, ΚΑΤΑΣΤΑΣΗ, lists of absent / present):
  read in `core/excel-in/{rosterUnit,rosterUnitModel}.ts`, written back in `core/excel-in/rosterUnitWrite.ts` (only when the binding
  has `own`); main passes the plan to `safeWrite` in `main/unitWrite.ts`; dialog `renderer/features/roster-map`.
- Weapons file of another unit («Αρχείο οπλισμού μονάδας…» in the Μητρώο; read only): `core/excel-in/weaponUnit*.ts` (read, resolve, plan),
  command `importWeapons` in `core/commands/handlers/assetsImport.ts`, the new categories / types / place words of a «Δημιουργία» in
  `handlers/adaptAssets.ts`; main reads the file in `main/features/sources/ipc.ts` (`wpn:pick`); dialog `renderer/features/weapon-map`.
- Leave overlap («Επικάλυψη αδειών», Michael 28/11): `Status.top` decides which absence the grids show (`core/duty/statuses.ts`
  `statusesOn`); `core/statuses/overlap.ts` (`overlapsOf`, `nextTop`, `isAbsence`), command `setLeaveTop` (`declare` and `decideRequest`
  take `top`); the question is `OverlapPick` in `renderer/entities/status`; the boxes above «Άδειες» are
  `renderer/widgets/status-lists/ui/OverlapBox.tsx` (CSS through `renderer/widgets/widgets.css`).
- «Νέα ΕΣΣΟ…» keeps the men who stay (PR 2.2, Michael 8/12, P-245 P-250 P-247 P-248 P-249 P-264): the wizard has 5 steps, the second is «Ποιοι μένουν;»
  (`renderer/pages/settings/ui/sections/NewEssoStay.tsx` + `essoStay.css`, rules in `model/essoStay.ts`; `EssoStart.stay`, additive). Pure: `core/esso/stayers.ts` (`stayData`: record, states, seats of every day, caps, baseline,
  notes, requests, «Μετρά για 1», exits, register items they hold; `freshState(…, stay)` puts it on the fresh state, the seats of the men who go are not kept) and
  `core/esso/stayPlan.ts` (`leavePlan` / `leaveText` = «Φεύγουν N στρατιώτες. Αδειάζουν N θέσεις από σήμερα (N σήμερα).» with `seatsOf` of `leaveSeats.ts`; `markArrivals` = men of the
  new file get `inOn` = first day and the ΕΣΣΟ of the wizard, so the ΗΚΑΙ/ΗΚΑΛ «ΕΓΓΡΑΦΕΣ» of that day names them; the men who stay keep their own data). Main: `main/features/esso/startParts.ts`
  (`stayOf`, `markNewMen`, `allowCadreFiles`, `startAudit`); with men who stay the import never puts the others out (`deactivateMissing` off). The cadre Excel bindings stay in `settings.sources`.
  A month that holds the first day of the series says it on the «Έλεγχος υπηρεσιών» list and under the «Ημερολόγιο μήνα» (`core/esso/seriesNote.ts`). «Επαναφορά ΕΣΣΟ» there and back:
  `main/features/esso/runMark.ts` (`keepRunning`, `markRunning`; `meta.json` key `essoRun`, additive) writes no new archive when the running series is the one just restored.
  Paper change: ΗΚΑΙ/ΗΚΑΛ «ΕΓΓΡΑΦΕΣ» of the first day, and «ΛΑΪΟΣ» keeps «Ϊ» in the roster import (`roster.ts`). Test: `test/pr22-esso-stay.test.ts`.
- The linked soldiers' Excel follows the app (PR 2.3, Michael 8/12; P-246 P-238 P-012 P-023; the paper change: the unit's linked Δυναμολόγιο): `core/excel-in/outsideMove.ts`
  (`outSheetOf`, `outRemark` = reason + day, `planOutSheet` = the cells of the men out of the strength on the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ», `outStayWarn` = «N άτομα εκτός δύναμης μένουν στο φύλλο …»);
  `planPeopleWrite` (`personnelBack.ts`, `opts.outSheet`: true = his row leaves the main sheet, false = he stays and the plan warns, undefined = nothing moves) writes a row for EVERY
  man in the strength who has none and was not written by the app before (`keys`), with the ΕΣΣΟ of the series when his card has none; `planSource` gets the other sheets (`others`) and
  puts the cells in `FullPlan.other`, which `putSets` (`main/unitWrite.ts`) writes through `safeWrite`; with the kind `outside` linked on that sheet, that writer does it. ΑΣΜ and phone are text
  (`outVal`, ΘΑΛΑΜΟΙ sheet, new roster). The second file: `core/commands/importFilter.ts` (`dropNewOut` = the box «Μόνο όσοι είναι σε δύναμη», ON at the start; `rowGaps` = no room / no ΑΣΜ), the
  third argument of `applyRoster`, `ImportPreview.outNew/noRoom/noAsm/cols`, `RosterPreview.tsx` `rosterGaps`. The duty check: `core/excel-in/noRow.ts` (`noRowText` in the write result,
  `noRowShort` on «Σήμερα» through `SourceStatus.noRow` / `SourceMeta.noRow`). Test: `test/pr23-linked-excel.test.ts`.
- «Χωρίς υπηρεσία ως…» for many soldiers, fair start, rooms in the month fill (PR 2.4, Michael 8/12; P-251 P-262 P-261 P-034 P-037 P-242 a P-259 c P-255 d, R3-2; no paper change): ONE command `skipMany`
  (`core/commands/handlers/skipMany.ts`, one undo) writes a group exception on each man from today to a date: `Skip` got three OPTIONAL fields (`core/model/person.ts`; no schema change, an older version
  reads them as a plain exception): `grp` (text «Χωρίς υπηρεσία ως dd/mm», `skipTxt`), `armed` (blocks only armed seats: `skipOn` / `offDayBlock` / `capBlock` in `core/duty/whoDoes.ts` take the post; the reason is
  «Χωρίς ένοπλη ως dd/mm»; a day off with no post ignores it; `monthCal` and `calMark` ignore it) and `fresh` (only for a man with no duty yet and not `armed`): `startOn` (`core/duty/fairness.ts`) = `inOn` or the day after
  the end of a `fresh` exception, used by `fairOf`, `newcomerAvg` and `fairMap`; the `fresh` part counts ONLY with `rules.newAvg` on (Q1). `setSkip` keeps the flags. Every fill, the month fill, «Επόμενος», the seat
  picker and swaps obey it through `capBlock`. Screen: `renderer/features/skip-many` (`SkipManyDialog`, model `skipManyView.ts` / `useSkipMany.ts`) opened by «Υπηρεσίες…» in `PickBar` and by «Χωρίς υπηρεσία ως…» next to the
  room choice of «Ποιος κάνει τι» (the men in the room NOW, Q2). «Συμπλήρωσε τον μήνα…» has «Μόνο από θαλάμους…» (`useMonthFill` holds `useFillRooms` and gives the rooms to `fillStep` for every day). The result of the day /
  weekend fill (toast, `guardTexts.ts` `fillWarnToast`) and of the month fill says «N από M θέσεις πήγαν σε άτομα χωρίς υπηρεσία ακόμα» (`core/duty/noDutyYet.ts`: `noDutyYet` = no seat on any day, no baseline, no
  hand count before the fill) with the link «Κανόνες» (`pages/guard/model/ruleLink.ts`, id `rule-newAvg`). P-034 (own PR, Michael 8/12): between two men who BOTH have no duty yet the last tie-break is `Fair.rr` (`roundRank` in `core/duty/fairness.ts`, once per `fairMap`): his place inside his room in `s.people` order x room number, so the first fill goes round the rooms from the top of the list; a man with no room comes after all rooms; men with history keep `seedRank`. P-255 d: `warnSplit` / `isWeaponWhy` (`entities/fill-warn`) count «Χωρίς αριθμό όπλου» apart; the toast list is taller.
  R3-2: `stayNext` got `replace?` and `stayClashes` (`core/commands/handlers/stayNext.ts`); `StayNextBox` asks before it replaces the days that hold another team. Tests: `test/pr24-no-duty-until.test.ts`, `test/pr24-no-duty-ui.test.ts`.
- One absence, one answer on every paper (PR 2.5, Michael 8/12; P-257 P-237 P-053 P-202 P-121 P-144 P-137 P-058 P-105 c; paper change: the state lists of the duty forms): `stateHits` (`core/excel-in/listSvc.ts`) follows
  `Status.top` through `statusesOn`: when a man's first status is an absence only that one counts, so he is in ONE list (like the ΗΚΑΙ). `declare` got two OPTIONAL fields on `StatusCmd` (no schema change): `closeIds`
  (`closeAt` in `core/commands/handlers/declare.ts` closes the OPEN hospital of the same man that started earlier, at the hour of the new absence, or the day before without an hour; one command = one undo) and `dropOuts`
  (the outs of the days leave with it, cut by `splitOut`); `StatusPlan.outs` lists the outs on the days of an absence (they are no longer the «overlap» when a real one exists) and `replaceStatus` got `word`
  («Παράταση» instead of «Διόρθωση» in the history). An ΕΥ over a leave or hospital asks like two absences (`clash` in `planChange.ts`, Q3). The window: `declare-status/model/derive.ts` (`closeOffered`, `closeOn`), `ui/whenStep.tsx`
  (`overlapAsk`, `outsAsk`), `ui/warning.tsx` (every day with an out, «από … χωρίς λήξη»); a wrong «Έως» stays red and closes «Συνέχεια» (`DateRangeField` `onBad` / `DateField` `onReject`, `badToText`); «Παράταση…» is a
  button of `fix-status/ui/StatusFixDialog.tsx` that opens the same window with `extend` (title «Παράταση: …», cursor in «Έως»). `TIMED` (`core/statuses/hours.ts`) now has AGN/LIP/ADK (the hour he came back; `endLeave`
  works for them and `HistTab` offers «Τελειώνει νωρίτερα» for every absence with times). «Σήμερα» does not call an open record «λήγει σήμερα» (`scanRecords`). `overlapsOf` skips two that only meet at an hour.
  «ΣΧΟΛΕΙΟ» (no new state): `SCHOOL_MOVE` in `core/people/ranks.ts` is a ready OWN move reason (col `allh`, code ΣΧΟΛ; not in `MOVE_WHYS`, so it never takes a man out of the strength) added by `listRows` and `userItem`
  while the user has no item of that name, so old units have it with no stored change; the user can hide it or change it (the first change stores his copy, `listsPlans.editItem`). `statusPicks` offers every staying reason as a
  secondment with that kind, so the search «σχολ» finds it; for cadre `<option data-search>` (`Select`) makes «σχολ» find «Απόσπαση σε άλλη μονάδα». «Παρόντες απόψε» ignores a man who is away (`pages/outs/model/outDelta.ts`).
  Tests: `test/pr25-absence-core.test.ts`, `test/pr25-absence-ui.test.ts`.
- «Δήλωση» and «Αιτήσεις» for many men (PR 2.6, Michael 9/12; P-120 P-056 P-221 P-111 P-255 a-c P-106 P-107 P-057 P-054 P-146; screen only, no paper change): `PersonPicker` has the opt-in `bulk` (used by the people step of the
  Δήλωση: room chips «+ Όλος ο Θ9 (18)» from `entities/person/model/rooms.ts` `roomChips`, the typed text stays after a pick, the list closes after a pick, Enter adds only when ONE name matches or after an arrow key; `pickerKeys` in `pickerView.ts`);
  namesakes show «του <πατρώνυμο>» on the chips. `DateRangeField`: a new «Από» moves «Έως» by the same days; `DateField` takes a typed valid day after a pause (`TYPED_PAUSE`); «Χωρίς λήξη» sits above the days;
  `timeOnly` (`declare-status/model/draft.ts`) keeps only a time in the hour fields; a hospital has its note right under the days. One penalty text: `punApplyNote` (`core/statuses/punish.ts`). Αιτήσεις: ONE command `approveMany`
  (`core/commands/handlers/approveMany.ts`, one undo; the ones that cannot be approved are named in the text) used by `widgets/requests/model/useManyApprove.ts` + `ui/RequestsMany.tsx` («Έγκριση επιλεγμένων», `LostSeats` = «Βρες αντικαταστάτη» per seat that is still empty,
  `ManyAsk` for overlaps); `model/duties.ts` (`seatLosses` from `approvalPlan`, `dutyNote` «Έχει υπηρεσία 24/12 Θ1α», `takenNote`: days of the same leave this year; there is no leave allowance for soldiers in the data). Answered rows stay in place (`answered` in `useRequestsCard`).
  «Βρες αντικαταστάτη» of the Δήλωση and of the approvals goes to `guard` with `{ guardDate, gseat }`; `pages/guard/model/useSeatRoute.ts` opens the picker of that seat (`SeatPickDialog`) and clears the param. Tests: `test/pr26-*.test.ts`.
- Restore, bringing in a copy and the forms on a new PC (sim fixes round 3, P-222, P-224, P-225, P-232; additive): `BackupInfo.time` ('HH:MM' from the name,
  `backupTime`), `lossAfter` (days and actions after a copy: `restorePlan` IPC), `dailyDue` (only `_ημερήσιο.db` of the day count; a new daily copy when the
  newest is older than `meta.restoredAt` or under half the live size) and `importName` (a copy brought in keeps its own day and hour, else the file's mtime)
  are pure in `main/shared/db/backups.ts`; the IPC part is `shared/ipc/backups.ts` (`restorePlan`, `restoreSeen`, `RestoredFrom`). `main/features/backups/ipc.ts`
  writes `meta.restoredFrom` / `restoredAt` before the relaunch (`restoreMark.ts`, `usbDayAfter`: a USB or imported copy sets `lastUsb`); `main/app/boot.ts` then calls
  `holdPastForms()` once (`heldAtStart`) instead of the plain forms-dirty marking, and «Σήμερα» shows `RestoredNote` with «Κλείσε». The question, the list words
  and «Φέρε τα δεδομένα από αντίγραφο…» (`pages/today/ui/BringData.tsx`) are `renderer/features/restore-backup`. A unit form file that is missing: `produce`
  fills the kept copy (`main/features/exports/keptTpl.ts` `keptForMissing`, warning `keptWarning`); with none, `formTpl` throws `MissingTplError` (a
  `TemplateError`; `TplStop.missing`: the window offers only «Βγάλ' το με το έντυπο της εφαρμογής»); `formDirChecked` writes to the default folder when a folder
  cannot be made; `lostPaths` (`exports/lostPaths.ts`, `statusAll.lost`) feeds the alert of «Σήμερα». No output changes. Tests: `test/backups-restore.test.ts`, `test/forms-missing-stop.test.ts`.
- The month fill says how fair the month is (PR 1.3, Michael 8/12; screen texts only, no Excel/Word change): «Ανάπαυση» (`rules.restDays`) holds ALWAYS in every fill, also in a small unit
  (no «one duty with no rest day»: the old `restBalance` is gone); a seat that only the rest days stop stays empty with the normal empty-seat warning (only the manual picker «παρά τον κανόνα» breaks it).
  The end of «Συμπλήρωση μήνα…» says «Από X ως Y υπηρεσίες ο καθένας · Ανάπαυση: τηρήθηκε παντού» (or who broke it) and names each man out of the range with the reason:
  `core/cadre/monthSpread.ts` (`monthSpread`, `spreadLines`), `FillSpread` in `pages/guard/model/useMonthFill.ts`, drawn in `MonthFillDialog.tsx`.
  Tests: `test/pr13-spread.test.ts`, `test/rest-holds.test.ts`.
- ΗΚΑΙ with the app's form (PR 2.23, Michael 11/12; P-051 P-065 P-055 P-043 P-044 P-045 P-063 P-064 P-081 P-216 P-219 P-242 d; paper changes: ΗΚΑΙ/ΗΚΑΛ back page and front page of the app's own form only): «ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ» has ONE line for each vehicle kind
  (`core/assets/vehicleLines.ts` `hkaiVehLines`, with «Από το μητρώο οχημάτων» ON; the typed «Είδος» is not used then; OFF = the one typed line as before); `main/shared/forms/hkaiBackVeh.ts` (`growVehicleRows`, `putVehicleLines`) copies the line of the form
  and the rows below go down (only when the back page is its own sheet). Q12: `core/cadre/dutyNcos.ts` (`dutyNcos`, the cadre NCOs of the day with column `yp`) is written in the cell under Δ/Υ of «Υπαξιωματικοί:» (`HkBack.nco` in `main/tplmap.ts`; the screen model of
  `renderer/shared/lib/sheets/hkai.ts` too). A civilian: `HkRowDef.grp` can be `'civ'` (additive; an older version reads it as `nco`): `hkRowsOf().civ` rows come after «ΣΥΝΟΛΟ ΟΠΛΙΤΩΝ», count only in «ΓΕΝΙΚΟ ΣΥΝΟΛΟ»
  (`main/shared/forms/hkaiCiv.ts` `addCivRows`; the total strength is the same); «Νέα γραμμή» (`features/hk-rows`) has the group «Πολιτικό προσωπικό» and shows each rank once (`eachOnce`).
  Screens: `features/hk-veh-switch` (`HkVehSwitch`: «Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ» + switch on Οχήματα and ΗΚΑΙ, `REG_NOTE`); the route parameter `hkset` opens the folded «Ρυθμίσεις της ΗΚΑΙ» (`HkaiSettingsCard`; the menu «Ρυθμίσεις ΗΚΑΙ…» and the settings search
  `ROUTES.hkai` use it, the entry also finds «Άδειες στο 3. Άδειες»); `TabWhere.form` / route `sform` opens Υπογραφές on a form (`useSigs`); `core/hkai/hkaiGap.ts` `hkaiGapText` = the line on «Δύναμη» and «Σήμερα» (made after the first paint by `renderer/shared/model/useHkaiGap.ts`: a full ΗΚΑΙ count) (the ΗΚΑΙ «Διαθέσιμοι» is already total − absent, like the form);
  «Είδος άδειας για αυτή τη στήλη…» in `HkColsCard`; the ΗΚΑΙ export result with the leaves warning has «Γράψε τις σήμερα» / «Γράφε τις πάντα» (`isLeavesClosedWarning`, `useLeavesToday` in `shared/model/useLeavesAlways.ts`, `useExportRunner.tsx`);
  `main/features/exports/renamedKind.ts` (`kindRenamed`, `retireFile`, `retireRenamed`): after ΗΚΑΙ ↔ ΗΚΑΛ the old file of the same day goes to «_προηγούμενα» (`rememberOut`, `regenFormsNow`). Tests: `test/pr223-*.test.ts`.
- The state of a paper of a day (PR 2.8, Michael 9/12; P-076 P-097 P-147 P-125 P-235 P-253 c P-068 P-249 j; no output changes): ONE pure function `core/forms/paperState.ts`
  (`paperState` = «Δεν βγήκε» / «Βγήκε 07:35» / «Τυπώθηκε 07:35» / «Άλλαξε μετά την εκτύπωση»; `paperOf` finds the made file of ONE kind and day, a ΠΣΚ file covers its 3 days,
  never the month paper; `changedLine`). Main remembers it additively in `forms.json` (`OutRec.madeDay`, `printedAt`, `printedDay`, `printedHash`; `markPrinted` in
  `main/features/exports/outs.ts`, called by the `print` handler of the print window; `FormOut.changed` = `printedHash !== hash`, made in `features/sources/status.ts`).
  A file is not written again when the bytes the writer made equal the file on disk (`sameOnDisk`, `service.ts`); the automatic rewrite keeps a copy in `_προηγούμενα`
  only every `PREV_EVERY`. Screens: `widgets/sources-alert` `usePaper`, `PaperNote` (Υπηρεσίες, ΗΚΑΙ; orange + «Τύπωσε ξανά»), `pages/reports/model/dayPapers.ts` (badge per row),
  `pages/today/model/paperTasks.ts` (task «Το χαρτί της ΦΡΟΥΡΑΣ που τύπωσες 07:35 άλλαξε»; the done line «Υπηρεσίες αύριο» reads `donePaper`, not `state.printed`).
  «Ιστορικό»: `groupAudit` (`pages/history/model/view.ts`) shows equal lines of one minute once with «×N». Tests: `test/pr28-*.test.ts`.
- Ημερήσια Διαταγή with your own Word (PR 2.26, Michael 15/12; P-087 P-061 P-088 P-115 P-070 b P-255 f; the one paper change: a free line, only when filled): `HdDoc.free` (optional, additive; `cleanHd` keeps the key only when filled) is written after the last numbered section of the
  soldiers' changes in the HTML page, the app's Excel (`hdBook`) and the app's own .docx (`builtinTemplate(designed, free)`), and as the word `{ΕΛΕΥΘΕΡΗ_ΓΡΑΜΜΗ}` (`FREE_TAG`; no space, the reader of `{…}` stops at spaces) of an own Word (`makeHdDocx` fills it empty when the order has none). «Εκτύπωση» writes the page
  through `writeTempPrint` (`features/reports/printOnly.ts`; `printPreview` hook got `onClosed`): no .xlsx in the papers folder. With an own Word `ui/OwnWordNote.tsx` says «Δείχνει το έντυπο της εφαρμογής» and «Άνοιξε το Word για εκτύπωση» (`go(false)`);
  the Word message names the folder (`folderTail`) with «Φάκελος». `ui/TemplateCard.tsx` («Πρότυπο Word», higher; the red words of a refused file are in the card and go after a good file; `noWordsText` / `hdWordsList` list the words) and `FreeLineCard`.
  `hdSources` (`core/forms/hd.ts`) tells where ΑΥΔΜ / ΙΛΧΟΣ really came from (`fromWords`: «Κανένα προηγούμενο»); `missingWord`, `focusFirstMissing` in `widgets/hd/model/view.ts`. Test: `test/pr226-hd-word.test.ts`.
- «Μετρά για 1» (a person with 2+ duties on one day counts 1 when the user says so; state.dutyOnce, kv «dutyOnce»): keys and
  counting `core/duty/dutyOnce.ts`, whom to ask `core/cadre/dutyOnceAsk.ts`, dialog and 1/2 switch `renderer/features/duty-once`.
  The «Έλεγχος υπηρεσιών» Excel is `main/excelCheck.ts`; its rows (and the screen grid's) come from `core/cadre/checkRoster.ts`.
  The cell of a day (duty, else «-» or the move reason out of the strength, else the reason of the absence) and the soldiers of
  the month (`monthPeople`) are `core/duty/dayCell.ts`; which duty columns show (settings.checkCols:
  «Μόνο όσες έχουν υπηρεσίες», «Έντυπο») is `core/duty/checkCols.ts`; both serve the screen and the Excel.
- Move reasons that keep the soldier in the strength («Λόγοι κίνησης», «Μετρά ως», main #428): how a reason counts and its code
  in `core/people/kinds.ts` (`moveChoice`, `moveCode`, `apsMove`: a status APS with kind = the reason); the move and its return in
  `core/commands/handlers/moveStay.ts` (`openStay` in `core/people/unitMode.ts`); the days out of the strength in
  `core/statuses/imer.ts` (`outCell`); the list row `renderer/pages/settings/ui/sections/MoveWhyLine.tsx`.
- «Καταστάσεις › Κινήσεις» (PR 2.32, Michael 15/12, M-15; screen only, no paper change): `medRecord` (`core/people/kinds.ts`) is false for EVERY APS status (the secondment and each own move reason, with or without `kind`, also old data), so «Ιατρικά», its counts and filters never list them. The new tab `kin` (after «Αιτήσεις»; `SCREEN_TABLE` row `records` in `shared/lib/shown.ts`, so it hides like the others; no new key) is `renderer/widgets/moves-list`: rows, phases «Τώρα / Μελλοντικές / Έληξαν» and counts are pure in `model/view.ts` (`moveItems`: APS statuses, planned moves, exits of the last 60 days; the route param `movePhase`); `ui/MovesTab.tsx` draws them; «Επιστροφή…» opens `MoveDialog` for a move that keeps him in the strength, else `EndMoveDialog` (the existing command `endStatus`); «+ Νέα κίνηση» (unit mode) picks the soldier, then opens the same `MoveDialog`. No «Μετακίνηση» status exists in the data. Test: `test/pr232-moves-tab.test.ts`.
- «Ίδια άτομα για X μέρες» (BlockDef.stay, main #435): the period and the team `core/duty/stay.ts` (`stayPos`, `stayTeam`, `stayLink`:
  no rest rule inside one period); the fill keeps the team (`placeStay` in `core/duty/autofill.ts`); command `assign` with `toEnd`
  («Ως το τέλος της περιόδου»); field `renderer/features/duty-blocks/ui/StayField.tsx`, question `pages/guard/ui/StayAskDialog.tsx`.
  «Ως το τέλος της περιόδου» / «Βάλ' τον για τις N μέρες» (P-196, Michael 7/12): the man goes on EVERY later day of the period, whoever was there; `stayPut`
  (`core/duty/stayPut.ts`) is the plan (days that change, days that stay with the reason: away, another seat, a hard rule other than the limit of duties; `daysTxt`, `putGroups`),
  used by `assign` with `toEnd` and by the question `renderer/features/stay-put` (`StayPutConfirm`: «22, 23, 24/01 αντί για ΝΙΚΑΣ Α.», «Άκυρο» / «Άλλαξε N μέρες»; `stayEndText` for the toast).
  `stayNext` ("Πρότεινε για τις κενές") still fills only empty days and now names the days that stayed. «Ίδια άτομα» turned on over days with names: `newStayNote` in `handlers/phases.ts` says so. Test: `test/stay-put.test.ts`.
  «Αλλαγή στις» (StayDef.at, main #526) = `stayAt`, ONLY in the leave checks (`core/duty/leaveHours.ts`); free days `core/duty/stayFree.ts`
  (first in `candidates` on the 1st day, ⚠ in the fill); «Επόμενη ομάδα» = command `stayNext` (`fillDay` with `only`), picker
  `core/duty/stayPick.ts`, `pages/guard/ui/StayNextBox.tsx` + `StayPickDialog.tsx`. Never a change to Excel/Word.
- «Αυστηρά άοπλη» (BlockDef.only 'unarmed', Post.only, main #527; only for an unarmed duty of soldiers): `strictOnly` in
  `core/duty/unarmed.ts` (with `isUnarmed`, re-exported by `strictUnarmed.ts`) = an armed person is the last choice, like `lastResort` (candidates, autofillRepair, Θέσεις, preflight,
  command `assign`); `fillDay` fills its posts first and warns when an armed person enters; `core/duty/monthPlan.ts` counts its seats
  apart (`strictShare`). The switch «Όπλο της υπηρεσίας» is `renderer/features/duty-blocks/ui/WeaponField.tsx`. Never a change to Excel/Word.
- «Διαγραφή…» of a soldier or a cadre member (main #429; commands `deletePerson`, `deleteCadre`): pure in `core/people/personDelete.ts`
  (duties up to today keep the name; the record moves to `state.gone`, kv «gone», so the number is never given again and
  `seatMap` still has the name; NOT «Εκτός δύναμης»); handlers `core/commands/handlers/personDelete.ts`; dialog `renderer/features/person-delete`.
- «Υπηρεσίες του μήνα με το χέρι» (the user writes the TOTAL of a month per duty; state.dutyHand, kv «dutyHand»; never in an Excel
  or Word): the extra over what the app has with a date is `core/duty/dutyHand.ts` (added in `dutyStats.withHand`, `fairness.addHand`,
  `dutyIndex.monthDuties`), the command `setDutyHand` in `core/commands/handlers/dutyHand.ts`, the grid `pages/guard/ui/DutyHandDialog.tsx`
  + `HandRow.tsx` with its rules in `pages/guard/model/handView.ts`.
- «Οθόνες και καρτέλες» (main #421; hide screens and tabs, only the view): the rules in `renderer/shared/lib/shown.ts` (`SCREEN_TABLE`; menus,
  tabs, Ctrl+K, «Σήμερα» and the settings search read `isShown` / `shownTabs` / `pickTab`); `settings.hide` keeps main's list working
  through `fromMain` and the rewrite saves it with the marker `@2`; section `renderer/pages/settings/ui/screens/`; the message on a hidden
  screen is `renderer/app/useHiddenScreen.ts`.
- Στρατιώτες › «Ημερολόγιο μήνα» (main #434: soldiers × days, the cell of the Έλεγχος + Έξοδος/ΔΝ + exception; no new storage):
  the grid and the Excel sheets `core/cadre/monthCal.ts`, the command `calMark` in `core/commands/handlers/calMark.ts` (outs per day,
  setSkip, delSkip; `free` empties his seats), the Excel `main/excelMonthCal.ts` (`monthCalBook`, IPC `exportMonthCal`), the tab
  `pages/people/ui/MonthCalView.tsx` with `model/useMonthCal.tsx`.
- «Ανταλλαγή υπηρεσιών» (main #436: two cells exchange duty, or a duty passes to an empty cell of the same day; one undo): the plan
  `core/duty/swapDuties.ts` (`swapPlan`: the rules of «Ανταλλαγή» through `guardUnavailable`, holidays, month totals; `swapOnce`), the
  command `swapDuties` in `core/commands/handlers/swapDuties.ts`, the dialog `renderer/widgets/swap-duties` (opened by the «Ημερολόγιο
  μήνα» switch, `pages/people/model/useCalSwap.tsx`, and by «Ανταλλαγή με άλλη μέρα…» of a seat in the Θέσεις); `MonthGrid` `onPick`.
- «Υπηρεσία…» from the «Ημερολόγιο μήνα» (main #438: the same command and checks as the Θέσεις) and its ⚠ (screen only): the seats of a
  day with the check, the many-days plan and the warnings `core/cadre/calDuty.ts` (`seatGroups`, `seatEffect`, `daysPlan`, `daysDefault`,
  `calWarns`), the command `assignDays` in `core/commands/handlers/assignDays.ts` (one undo), the dialogs `pages/people/ui/Cal{Seat,Days,Repl}Dialog.tsx`
  + `CalDutyAsks.tsx` with `model/useCalDuty.tsx`, the bar `ui/CalWarnBar.tsx` with `model/useCalWarns.tsx` (pref `calWarn`).
- Own move reason (main #463, Michael 2/12): its status (APS with `kind`, `moveStatus`) is not a medical record (`medRecord` in
  `core/people/kinds.ts`, used by the «Ιατρικά» lists) and has no «Διόρθωση»; it is set from the «Ημερολόγιο μήνα» with «Κίνηση δύναμης…»
  (unit mode): `calMoveInit` in `core/cadre/monthCal.ts` opens `features/unit-moves` `MoveDialog` with the days of the span.
- «Συμπλήρωση μήνα…» (Υπηρεσίες › Θέσεις: fill many days one at a time, «Σταμάτα», one command `fillMonth` = one undo): the days
  and the step `core/cadre/monthFill.ts` (it fills cadre seats too, so not in core/duty), the dialog `pages/guard/ui/MonthFillDialog.tsx`.
  The look-ahead (an equal target for the month, up to the days each one can serve) is `core/duty/monthPlan.ts` (`planFor`, `planAdj`
  in `fairMap`), in every auto-fill and in «Επόμενος».
- «Χωρίς άλλη επιλογή» as a list (main #561, Michael 4/12; display only): the parser `renderer/entities/fill-warn/model/fillWarn.ts` (`splitFill`, `warnParts`, `fillToast`),
  `WarnList` and `FillText` in the same slice; the toasts of the Θέσεις read the command text through `StoreValue.lastText`; the seat line `pages/guard/ui/PostRow.tsx`;
  the result of «Συμπλήρωση μήνα…»; the Ιστορικό and Σήμερα; the «Λίστα» panel `pages/people/ui/CalWarnList.tsx` with `model/useCalWarnJump.ts`.
- UX v2 shared parts (Michael 4/12, plan `designs/ux-rewrite-2026-12-04/sxedio.md` sections 8 and 14; step 1): the same three parts on every daily
  screen. The day strip is `DateBar` (`shared/ui/DateBar.tsx`; the state of a day in words from `note`, or from `count` with `emptyNote`; a
  holiday says «αργία»). The next-step banner is `NextStep` (`shared/ui/NextStep.tsx`; tone warn/bad/info/ok, one sentence, the main button in
  `actions`, a list in `details`). The dock «Το χαρτί» is `PaperDock` (`shared/ui/PaperDock.tsx`, sticky at the bottom) and `ExportDock`
  (`widgets/export/ui/ExportDock.tsx`: «Δες το χαρτί», «Εκτύπωση», «Αποθήκευση σε Excel», «Υπογραφές»). Screens adopt them in steps 2–3; the
  «Χάρτης…» screens already use `NextStep` («Το αρχείο άλλαξε», the proposals, «Ο χάρτης είναι πλήρης») and `DateBar` (`cell-map/ui/TrialDay.tsx`).
  Test: `test/ux-shared-parts.test.ts`.
  Step 2, Υπηρεσίες › Θέσεις (Michael 4/12): the rare controls are one menu `MoreMenu` (`shared/ui/MoreMenu.tsx`: sections, a switch row, a
  row with its value, a red row; test `test/ux-more-menu.test.ts`), built for this screen in `pages/guard/ui/GuardMore.tsx` («Συμπλήρωσε μόνο από
  θαλάμους…», «Αυστηρά Άοπλοι», «Άδειασε τη μέρα…», «Κανόνες υπηρεσιών…», «Νέα υπηρεσία…»); the row of the hours and «Συμπλήρωσε τον μήνα…» and the
  banner of the empty seats (`NextStep`) are `GuardNote.tsx`; the old Excel card is the dock `ExportDock` in `GuardScreen.tsx`. The commands are the old ones.
  Step 2, Σήμερα: the card «Οι δουλειές της μέρας» (`ui/TodayJobs.tsx`; the done ones from `pages/today/model/done.ts` `todayDone`), the tiles «Κάνε κάτι τώρα» (`ui/TodayTiles.tsx`, the old header buttons) and «Η Ίλη τώρα» (`ui/LochosNow.tsx`) side by side at the top (PR 2.9, below).
  «Σήμερα» layout (PR 2.9, Michael 8/12, M-01…M-05; P-096 P-207 P-263 P-174 P-259 a P-129 P-032 P-038 P-105 a b P-109; no paper change): the table «Από το προηγούμενο άνοιγμα» is gone.
  `ui/LochosNow.tsx` + `model/nowBoxes.ts`: Δύναμη (`--bar`), Παρόντες (`--ok`), Κωλυόμενοι (`--warn`, in place of Εξοδούχοι), Απόντες (`--bad`) with palette tokens only (`today.css`, block `lochos`); a press opens the list of Δύναμη
  (a hidden screen keeps the number); «Όπλα εκτός» is a fifth box only when a weapon is out; «Κενές αύριο» is only a job now. `ui/TodayJobs.tsx`: one row per open job with the hour it is needed (`model/jobOrder.ts`: `TodayTask.due`,
  `sortJobs` = needed now first, then by day and hour, `dueLabel`) and ONE button; the done lines fold into «Έγιναν N ▾» (`doneTitle`, a `<details>`). New jobs in `model/dayJobs.ts`: `guardGapToday` = empty seats of TODAY's guard that have not
  started («Φρουρά σήμερα (13:00): 8 κενές θέσεις»), the cadre services of today, on a Friday the papers of Saturday and Sunday (`paperOf`), «Χθες δεν βγήκε ΗΚΑΙ» / «…εξοδούχοι» and «Οι εξοδούχοι της αργίας δεν βγήκαν» (not with
  `settings.autoOut`). «Χθες»: `meta.json` has the optional key `madeDays` ({hkai, outs}: the days a paper was made for, last 14; `core/forms/madeDays.ts` `noteMade` is called by `rememberOut`, `missedDay` by `dayJobs`; `Boot.madeDays`);
  a unit that never made the paper is not told off. «Αντίγραφο σε USB» is always in the `MoreMenu` of «Κάνε κάτι τώρα» (`TileActs.usb`, `usbWhen`). `SourceStatus.monthSheet` (additive, `main/features/sources/status.ts` `dutyFacts`): the duty
  Excel already has the sheet of this month, so the alert says «Στήλες…» and not «Νέος μήνας» (P-038). The alert of the Excel files has «Κλείσε»: the words are kept in the optional pref `srcSeen` of `grafeio.prefs` (`alertSig`), a different
  alert shows again, and the mark is dropped when nothing is wrong (`SourcesState.loaded`). «Λήγουν» looks back to the last use (`model/endedSince.ts` `sinceDay`, `cameBack`; `model/endRecords.ts` `scanRecords(…, since)`, `endRows(…, today)`:
  «έληξε Παρ 18/12», «γύρισε Κυρ 20/12»); the history line of `expire` names up to 3 men. Notes: optional `Note.remAt` («HH:MM», additive; `addNote`/`editNote` `remAt`, `NotePatch` in `core/model/records.ts`; `RemPick` has the hour field;
  the job «Σημείωση με υπενθύμιση» is needed at that hour); the row of a note says «Γράφτηκε dd/mm» for the day it was written and the reminder badge has the reminder date as its tip (P-109 a). Tests: `test/pr29-*.test.ts`.
  Step 2, the seat picker «Ποιος μπαίνει στη θέση;» (`pages/guard/ui/SeatPickDialog.tsx` + `SeatPickRows.tsx`, `model/seatPick.ts` = who can and who cannot, `model/seatHint.ts`): an empty seat has «Βάλε άτομο», a filled one «Άλλαξε»; both open it. «Μπορούν» are in the order of `orderFor` (`core/duty/nextFor.ts`, the same order as «Επόμενος»: the first has the turn), «Δεν μπορούν» show the reason and ask again through `blocked` (swap, move or «παρά τον κανόνα»). The footer has «Γιατί αυτή η σειρά;» (opens «Κανόνες»), «Ανταλλαγή με άλλη μέρα…» and «Άδειασε τη θέση». The key Ν opens it for the next empty seat (`useGuardFocus`). The commands are the old ones.
  Step 2, Δήλωση κατάστασης: step 2 of the dialog starts with six large choices `features/declare-status/ui/StatusTiles.tsx` (one per group of the
  status list; a click sets the old `catF` filter; the search box and `#dsq` are as before); the month fill dialog asks one question and ends with three boxes and «Πάρ' το πίσω» (`useMonthFill` `back`).
  Step 3 (Michael 5/12): the same three parts on the other daily screens. Εξοδούχοι (`pages/outs/ui/OutsScreen.tsx`): `DateBar` with the day's counts, the hours as one sentence `OutsHours.tsx` («Άλλαξε ώρες» opens the old `OutsDayBar`), the banner `OutsNext.tsx` (unsaved changes, else «Βγάλε όλους όσοι μπορούν»), the dock `OutsDock.tsx` (`ExportDock kind="outs"` + the picture dialog `OutsPreview`; `OutsBar.tsx` is gone); search, room and sort are one row in `OutsFilters.tsx` (`findBar`); `OutRow.tsx` shows the remark input after «+ Παρατήρηση». Δύναμη: «+ Δήλωσε κατάσταση» is the main button of the header and the `DateBar` sits under it. ΗΚΑΙ (`pages/hkai/ui/HkaiScreen.tsx`): no tabs on a desktop; the sheets open from `ExportDock` («Δες το χαρτί») in a dialog; the check is a `NextStep`; `MoreMenu` holds «Ρυθμίσεις ΗΚΑΙ…». «Τα χαρτιά της μέρας» (`features/day-forms`): badges per form, «Πρέπει να δεις» and «Για ενημέρωση» (`Check.info` in `core/forms/preflight.ts`, `dayForms.css`). Ημερήσια Διαταγή (`widgets/hd/ui/HdTab.tsx`): the fields the user writes and are empty (ΑΥΔΜ, Δ/Ν, ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ) are listed in a `NextStep`, every value says where it came from, and the buttons are in a `PaperDock` (`hdMissing.css`). Never a change to Excel/Word.
  Step 4a, the setup of Υπηρεσίες (hub): Ρυθμίσεις › Υπηρεσίες opens on 7 rows (`pages/settings/ui/sections/DutyHub.tsx`, texts and «Τώρα: …» in `model/dutyHub.ts`); a row opens its page under the line «‹ Ρυθμίσεις › Υπηρεσίες › …» (`DutySection.tsx`; `dsub` missing = the hub) or a dialog of the screen «Υπηρεσίες» (`gopen`). New shared parts: `SettingRow` / `SettingList` / `BackLine` (`shared/ui/SettingRow.tsx`) and `Switch` (`shared/ui/Switch.tsx`). A service row has the switch «Ενεργή / Κλειστή» and ▲ ▼ (`BlocksCard.tsx`); the «⋯» menu keeps «Νέα έκδοση από…» and «Διαγραφή…». Tests: `test/ux-duty-hub.test.ts`, `test/ux-setting-row.test.ts`.
  Step 4b/4c: «Νέα υπηρεσία» is 4 steps with a review (`features/duty-blocks/ui/BlockSteps.tsx`, rules in `model/steps.ts`: `stepWhy`, `copyFrom` = «Όπως μια υπηρεσία που έχω ήδη», `reviewText`; the five-section `BlockForm` stays for «Άλλαξε» and exports the field parts the steps reuse); `EditBlockDialog` has the red «Διαγραφή της υπηρεσίας…» and «Φτιάξε άλλη μία σαν αυτή…» (the caller closes it and asks). «Αργίες» (`HolidaysCard.tsx`, `holidays.css`) has a `Switch` «Ισχύει / Δεν ισχύει για εμάς» per official holiday (the removed ones stay in the list). Tests: `test/ux-new-service-steps.test.ts`.
  Step 5a: Στρατιώτες (`pages/people/ui/PeopleList.tsx` `header`) and Στελέχη (`pages/cadre/ui/CadreScreen.tsx`) have one main button («+ Νέος στρατιώτης», «+ Νέο στέλεχος»), «Δήλωσε κατάσταση» as an outline button on Στρατιώτες, the quiet signatures button and one `MoreMenu` («Φέρε τους στρατιώτες από Excel…», «Αποθήκευση σε Excel», «Εκτύπωση», «Άδειες σε Excel»). A cadre row has ▲ ▼ next to the drag handle (`pages/cadre/ui/CadreRow.tsx`, `cadreOrder.css`; the first column of `GRID` is 84 px, also in the media rule of legacy.css). Καταστάσεις: «Νέο ιατρικό», «Νέα ποινή», «Νέα άδεια», tab «Αλλαγές της μέρας».
  Step 7a: Ρυθμίσεις opens on «Αρχή» (`pages/settings/ui/SettingsHome.tsx`; `model/startView.ts` `startSteps` = the first steps with ✓ / ⚠ (Μονάδα, Θάλαμοι, Δυναμολόγιο), `OFTEN` = the four settings that change often; a `NextStep` says how many steps are open). The guide text of the setup follows the new words (`guideText.ts` `set-duty`, `first`). Test: `test/ux-settings-start.test.ts`.
  «Ποιος μπαίνει πού» in words (UX v2 step 4 left-over): the cards Σ.Ι. and Καταστάσεις open on a sentence per row (`pages/settings/ui/sections/WhoWords.tsx`: `WhoWords`, `WhoViewSwitch` «Με λόγια / Πίνακας»; the dialog of a row has the choices of every duty and «Όλες «Ναι»», «Όλες οι ένοπλες «Όχι»», «Όπως τα έφερε η εφαρμογή»); the sentence and the many-cells change (ONE saved change) are pure in `model/whoWords.ts` (`whoSentence`, `bulkTargets`, `siSetMany`, `statSetMany`); the grid is the old one behind «Πίνακας». Test: `test/ux-who-words.test.ts`.
  «Υπηρεσίες στελεχών» as rows (UX v2 step 4 left-over): each service is a row with a sentence and «Άλλαξε» (`features/cadre-duty-set/ui/CadreService.tsx` `ServiceRow`: a `<details>`, the old form `ServiceBox` inside; `model/cadreDutyView.ts` `serviceSentence`); the groups, the limits and «Αποθήκευση» of `ui/CadreDutyCard.tsx` are as before (moved by PR 2.35, below). Test: `test/ux-cadre-duty-rows.test.ts`.
  «Κανόνες υπηρεσιών › Ώρες» (UX v2 step 4 left-over): the exit hours show as three sentences (`weekSentences` in `pages/guard/model/weekRules.ts`: Δευτέρα ως Παρασκευή, Σάββατο, Κυριακή); «Άλλαξε» (a `<details>` in `pages/guard/ui/HoursTab.tsx`) opens the table of the 7 days. The rules dialog stays a dialog: a page in Ρυθμίσεις cannot import `pages/guard`.
  Month grids, the range menu as a bar (UX v2 step 5 left-over): `MonthGrid` (`shared/ui/MonthGrid.tsx`) with `dock` draws the menu of a picked range as a bar `.mg-dock` stuck to the bottom of the screen (word buttons, «Κλείσε»; legacy.css) in place of the floating `.mg-menu`; used by `CadrePlanView`, `CadreDutyView`, `MonthCalView`. The leave plan shows `<span class="plan__show">` «Δείξε» with a `Select` (`planShow.css`) in place of the chips. `.plan` is `overflow:clip` so the sticky bar works.
- The day a daily screen shows (PR 2.10, Michael 9/12; P-127 P-113 P-193 P-070 P-230 P-239 d; M-08; no paper change): `core/duty/openDay.ts` (`openDayOf`: today before the change hour = `settings.dutyStart`, tomorrow from it) through `renderer/shared/model/useOpenDay.ts` (`useOpenDay`, `useShownDay`) is the day Υπηρεσίες › Θέσεις and Ημερήσια Διαταγή open on (ΗΚΑΙ keeps today; Εξοδούχοι ALWAYS open on today, Michael 9/12, the exits are in the evening after the change hour, P-239 d: `useOuts` has no open-day rule and no «Δείχνει αύριο» line; switch later with `useShownDay` in that one line); `shared/ui/OpenDayNote.tsx` says «Δείχνει αύριο (μετά τις 14:00)» with «Σήμερα» under the strip; `DateBar` starts with «‹» and the date field; `ExportDock` `printName` makes «Εκτύπωση ΦΡΟΥΡΑ Τετ 23/12»; the strip of Υπηρεσίες shows only on the tab «Θέσεις»; Εξοδούχοι do not remember their day when you come back from the menu (`useRouteMemory`); `bindingForPick` opens a duty-check file on the sheet of this month. Tests: `test/pr210-*.test.ts`.
- «Λ/Υ – Δ/Υ» and «Καμία υπηρεσία» (Michael 6/12): `capCols` (`core/duty/whoDoes.ts`) has the last column `ly`; `capBlock` checks it for 'ly'
  posts (the sergeant's cell, then Σ.Ι.; a post holder is never blocked there). In the Σ.Ι. table the column's default is computed, never stored
  (`siCellOf` with `Blk.others` = «Όχι» only when the Σ.Ι. has «Όχι» in every other duty; `lyBlk`, `lyColOf` in `pages/settings/model/dutyCols.ts`).
  The switch «Καμία υπηρεσία» is `caps[pid].none` (`NONE_KEY`, `noDutySet`), set by `setCap`: last column of «Ποιος κάνει τι» and a row of the
  soldier card (`widgets/person-sheet/ui/InfoTab.tsx`). The Excel «Δυνατότητα υπηρεσιών» gets no column for either (`capExtras` skips `ly`). Test: `test/ly-none.test.ts`.
- «Χωρίς αριθμό όπλου σε ένοπλη υπηρεσία» (Michael 6/12; warning only, never an Excel/Word change): `noWeaponWarn` in `core/duty/weaponWarn.ts`
  (an armed seat that is not marked unarmed, `Person.weapon` empty, and at least one soldier in strength has a number); shown in the result of
  the day and month fill (`autofill.ts` `emptyAndWarn`), in the seat line (`pages/guard/ui/GuardBlocks.tsx`) and in `calWarns`. Test: `test/weapon-warn.test.ts`.
- «Αυτόματοι εξοδούχοι» (main #569 + #571, Michael 4/12; unit mode only, off by default, `settings.autoOut`, `state.outStay`, kv «outStay»): the
  exit holders are CALCULATED from the duties of the day (`autoOutsOn` in `core/outs/autoOut.ts`), never saved; `withAutoOuts` gives a
  read-only copy of the state with virtual exits (`Status.auto`) ONLY to what reads: Εξοδούχοι (`pages/outs/model/useOuts.ts`,
  `useOutsDraft.ts`), `widgets/returns-list`, Σήμερα, Δύναμη, the Εξοδούχοι Excel (`main/shared/forms/listFill.ts`), the lists of another
  unit (`main/tplLists.ts`), the Έντυπα values (`core/reports/valueCtx.ts`), `outsChecks` and the «Ημερολόγιο μήνα»; NEVER to commands,
  duty rules, ΗΚΑΙ, ΦΡΟΥΡΑ, Έλεγχος, ΗΔ, Δυναμολόγιο. The command parts («Μένει» in `outs` with `auto`, `calMark` kind `STAY`, the saved exit
  before a `setBackFix`) are `core/commands/autoOutCmd.ts`; `deletePerson` drops his «Μένει» (`core/people/personDelete.ts`). The setting
  card is `renderer/pages/settings/ui/sections/AutoOutCard.tsx` (Ρυθμίσεις › Έξοδοι και ΗΚΑΙ, found by the search «αυτόματοι εξοδούχοι»).
- «Οχήματα» «Ανά τύπο» (PR 2.34, Michael Q13 = A, M-17; screen only, no paper change): the same frame `widgets/registry-kit` `TypeSplit` as the weapons (`SplitType.muted` = a kind with no vehicle).
  Kinds = the vehicle categories; groups of the shown kind, urgent first: «Προς επισκευή», «Ακινησία», «Συντήρηση σε ≤N μέρες» (`warnDays`, same rule as the strip), «Λοιπά οχήματα». Pure: `pages/vehicles/model/typeVehicles.ts`
  (`vehicleKinds`, `vehicleGroups`, `activeKind`, `drawnVehicles`), state `useTypeVehicles.ts` (`useVehicles().tv`; `cat` = the kind shown; first 25 rows of an open group). UI: `ui/VehicleRegister.tsx` + `VehicleLine.tsx`
  (`VehicleTable` / `VehicleRow` are gone; the category chips too); the strip `VehicleKpis` puts «Προς επισκευή» and «Συντήρηση» first and still filters; `VehicleCard` has `inPanel`. Test: `test/pr234-type-vehicles.test.ts`.
- Roster import (PR 1.2, sim P-244, P-240, P-002, P-162, P-252, P-254; no output changes): `importPeople` NEVER deletes a person. The plan (who is new, back,
  out, unmatched) is `core/commands/importPlan.ts` (`planImport`); a man who is not in the file goes out of the strength («Δεν είναι στο αρχείο …») only with the
  box, which starts OFF; seats are emptied by `core/commands/leaveSeats.ts` (also used by the card «Εκτός δύναμης»); rows of the sheet «ΕΚΤΟΣ ΔΥΝΑΜΗΣ» with no ΑΣΜ
  (`ImportRow.outRow`) are found by `core/people/matchOut.ts`, else «Δεν ταιριάζουν». The names in the window: `core/commands/importNames.ts`, words in
  `renderer/pages/settings/model/rosterView.ts`; IBAN/ΑΜΚΑ/ΑΦΜ warnings `core/excel-in/rosterPersonal.ts`; `columnKinds` in `core/people/quickAdd.ts`; `holdEsso` in `autowrite/schedule.ts`. Tests: `test/pr12-*.test.ts`.
- «Εκτός δύναμης…» of many soldiers (PR 2.1, Michael 8/12; sim P-236, P-175, P-170, P-260, P-239, P-242, P-265, P-209): ONE command `leaveStrength` (`core/commands/handlers/leaveStrength.ts`, one undo)
  gives each man an `out` `Move` with `at` (HH:MM; additive) and `Person.outAt` / `outWhy` / `outTo` (additive, written by `applyMove` only when the move has `at`); a later day = he stays in the strength
  until `applyMoves` (which now runs also outside unit mode; `leavingBlock` blocks outside unit mode only a move with `at`). Seats, exits and weapons: pure in `core/people/leaveGroup.ts`
  (`leaveImpact`, `leaveSeatsFrom`: on the day he leaves, a seat that starts before his hour stays; `leaveExits`; `hhmm`; `outLine` = the words of the card instead of «Παρών»); weapons are handed in only when the day has come
  and the box «Ξεχρέωσέ τα» is on. ΗΚΑΙ/ΗΚΑΛ (the one paper change): `hkOutDay` — a man who leaves after `rules.hkTime` counts in that day's count (`hkaiClassify`) and is written in the «2. ΔΙΑΓΡΑΦΕΣ» of the next day
  (`movesOn`); the line already carries the reason and the new unit from the note. Cadre (Q8): command `leaveCadre` (same file; `Cadre.outOn` / `outWhy` / `outTo` additive; a later day = planned, `applyMoves`).
  Screens: the window `renderer/features/leave-strength` (`ui/LeaveDialog.tsx`, `ui/CadreLeaveDialog.tsx`, words and checks `model/leaveView.ts`), «Επιλογή…» in the `MoreMenu` of Στρατιώτες
  (`pages/people/model/pick.ts` `usePick`, `ui/PickBar.tsx`, `ui/pickBar.css`), the button «Εκτός δύναμης…» in `widgets/person-sheet` and `widgets/cadre-sheet`. Tests: `test/pr21-*.test.ts`.
- One press never loses your changes (PR 2.7, Michael 9/12; P-258 P-197 P-131 P-077; no output change): `Dialog` with no `dirty` prop asks before a press outside once a field inside changed (`dirty={false}` = never asks); Εξοδούχοι registers its changes with `usePending` (`bar: false`, own words `Pending.words` from `pages/outs/model/leaveWords.ts`: «Αποθήκευση / Χωρίς αποθήκευση / Μένω εδώ») and keeps the room button in the changes banner (`OutsNext.tsx`); toasts with «Αναίρεση» stay 15 s and the stack is at the top (`Toast.css`); `core/model/formWords.ts` `formWord` names a form in a settings line. Test: `test/pr27-leave-guard.test.ts`.
- Ίλη → Λόχος in one step (PR 2.24, Michael 10/12; P-208 P-217 P-239 c; paper change ONLY through «Άλλαξέ τα όλα»): choosing the other unit kind in Ρυθμίσεις › Μονάδα και έντυπα asks first when a stored text still says the old unit
  (`renderer/features/unit-kind`: `UnitKindDialog` lists «old → new», `swapList` runs only when it opens; «Άλλαξέ τα όλα» = ONE command `switchUnitKind`, `core/commands/handlers/unitKind.ts`, one undo; «Μόνο ο τύπος» = the old form change). Pure:
  `core/model/unitWords.ts` (`kindText` = `unitText` + officer titles ΙΛΑΡΧΟΣ ↔ ΛΟΧΑΓΟΣ…, whole words) and `core/model/unitSwap.ts` (`unitSwap`: header lines, ΗΚΑΙ head, `sigs` titles of every form, `outsSigs2`, `heads` texts, own Έντυπα title and sigs, cadre `role`).
  Screen words: `groupLabel` / `sectionLabel` (`pages/settings/model/screenView.ts`) say ΗΚΑΛ, «Όλο…» buttons use `UNIT().all`, the «Διαγραφή…» text uses `HK()`. Not done: the fixed «ΙΛΧΟΣ ΕΒΔΟΜΑΔΟΣ» of the Ημερήσια Διαταγή writers (paper). Test: `test/pr224-unit-kind.test.ts`.
- Οπλισμός: no move without a question, numbers agree (PR 2.22, P-110 P-112 P-047 P-048 P-049 P-050 P-253 a b P-242 c P-249 i; no paper change): «Από υπηρεσία ▾» ticks the people and opens the exit window (`WeaponOutDialog` `hint`: who, reason, hour) before anything is written (`dutyOut` in `pages/weapons/model/useWeaponPick.ts`). `weaponsOut` / `weaponOutOf` (`core/weapons/weaponInfo.ts`) count WEAPONS (an armed duty with no number is not a weapon out; `outPeople` stays as the Excel and the report values read it); `openMoveList` skips such rows; `dayMoveList` (`weaponView.ts`) = tab «Σήμερα» of Κινήσεις, each weapon once (no shift that did not start, no automatic line next to a hand move). «Νέα όπλα…» = `renderer/features/weapon-entry` (table, one type, one `setWeapons` = one undo; pure `core/weapons/weaponEntry.ts` `entryPlan`; `NewWeaponButton` in the soldier sheet); `pages/weapons/ui/WeaponTools.tsx` puts it and «Αρχείο οπλισμού μονάδας…» in the pick bar. The weapons file of another unit has the roles `pos` (seat inside the rack) and `room` (tells namesakes apart) in `core/excel-in/weaponUnit.ts`. Test: `test/pr222-weapons.test.ts`.
- A folder that is not there, the USB stick and the folder in messages (PR 2.27, Michael; P-173 P-010 P-093 P-172 a P-176 a P-223 P-226 P-163 i; no paper change): `main/features/exports/dirProblem.ts` (`isRemovable`, `dirErrorOf` = a raw mkdir/write error as «Το USB δεν είναι στη θέση του» or a sentence with the folder + `DirStop`,
  `folderWarn` = the warning of `formDirChecked` when the paper went to the default folder, `tempPrintWarn`, `DirWriteError`) and `paperWrite.ts` (`writePaper`: a paper that cannot be written stops with `DirStop`; a print uses a temp file that `onClosed` removes, never remembered). `Fail.dirStop` / `ExportResult.dirStop`,
  `ExportOpts.dir` («this time only», saved folder unchanged) and the channel `dirPick` (a picker that saves nothing); the toast offers «Ξαναδοκίμασε» / «Γράψε σε άλλο φάκελο…» (`dirActions` in `renderer/shared/model/useExportRunner.tsx`).
  `core/lib/folderTail.ts` (`folderTail`, `dirTail`; the renderer reaches it through `renderer/shared/lib/folderTail.ts` `fileWhere`) puts the folder in the «Βγήκε …» toasts and in the «Ιστορικό» text of `printed` (`dir`, optional). USB copy: `usbDoneText` (`renderer/shared/model/usbText.ts`), `UsbResult.dir/kept`, `features/diag/usbKeep.ts`
  (`usbToDelete`: only the app's `_usb.db`, newest 10 stay). Temp files of a power cut: `main/shared/tmpSweep.ts` (`isOwnTmp` = the pattern of `tmpOf`, older than 10 min) called by `main/app/tmpStart.ts` at start (data, backups, papers folders and their `YYYY-MM`, the stick folder).
  «Διόρθωση ώρας»: steps ±1′ ±10′ ±60′ ±6 ώρες, no toast per press, the sentence `DATE_FIX` (`pages/settings/model/clockView.ts`); the limit stays ±12 hours (`test/clock.test.ts`). Tests: `test/pr227-*.test.ts`.
- Width of the side windows (PE.6, Michael 15/12, mockup C21; screen only, no paper change): Ρυθμίσεις › Εμφάνιση row «Πλάτος πλαϊνών παραθύρων» (`DockRow` in `pages/settings/ui/sections/SizeRows.tsx`); optional pref `dock` ('narrow' | 'wide', missing = wide; `shared/lib/dockPrefs.ts` `dockOf`), set as the root attribute `data-dock` by `applyPrefs` and `public/boot-prefs.js`; the token `--dock-w` is 560px (tokens.css), 420px for `[data-dock="narrow"]` (base.css). Readers: `.ui-sheet` (soldier and cadre cards, `Sheet.css`; at least 480px as before, cadre `.ui-sheet--wide` = max(580px, dock + 80px)), `.op__grid` and `.tsplit--panel` (the docked weapon cards). With «Φαρδύ» the `dl.kv` of «Στοιχεία» has two columns (`kv__full` = a long row takes the line; legacy.css). Test: `test/pe6-dock.test.ts`.
- «Γράφε μόνο κεφαλαία» (PE.4, Michael 15/12, Q21, mockup C19; screen only, NO paper change, golden unchanged): the optional field `Settings.capsOnly` (additive, missing = off; saved WITH THE DATA, one `setSettings`, one undo), the switch `CapsRow` in `pages/settings/ui/sections/SizeRows.tsx` (Ρυθμίσεις › Εμφάνιση, below the PC-only rows). A form opts in field by field with `useCapsInput` (`renderer/shared/model/useCapsInput.ts`: `on`, `text(e)` = `upper` of the typed text with the caret kept; rule in `shared/lib/capsInput.ts`) and `<CapsBadge on>` («ΑΒΓ» by the label; `shared/ui/CapsBadge.tsx`); `ChoiceField` has the prop `caps` for its hand-typed value. Used by the name fields, rank / origin / Ο/Σ / post / role lists and «Ήρθε από» of the soldier form (`features/person-edit`) and the names, rank / origin / Ο/Σ and «Θέση» of `CadreDialog`. NOT used for notes, search, codes, numbers, dates, file names, ΕΣΣΟ. Test: `test/pe4-caps.test.ts`.
- Rooms: 0 rooms or own names (PR 2.29, Michael M-24; additive `RoomSettings.names?: string[]` = name of room i + 1 at index i, '' = «Θ4»; `n: 0` = no rooms; an older version ignores `names` and reads `n: 0` as no platoons; `Person.room` stays a number): ONE pure file `core/model/roomNames.ts`
  (`roomName`, `roomWord`, `roomLong`, `roomSearch` = «Θ4» AND the own name, `roomList`, `roomNums`, `roomsOn`, `roomCell` / `roomPaperWord` for the papers: the number as today, the own name through `upper`, nothing with 0 rooms) is the only place that writes «Θ» + number;
  screens and papers (Εξοδούχοι, Δυναμολόγιο, Έλεγχος, Ημερολόγιο μήνα, Έντυπα room field and room groups; the user's linked Excel files, the ΘΑΛΑΜΟΙ sheet and the cell maps keep the room NUMBER) call it with `settings`. With 0 rooms the room field, filters, chips, «μόνο από θαλάμους», the weekend rooms and the room condition of Έντυπα do not show. The card: `renderer/pages/settings/ui/sections/RoomNames.tsx` (names + «Η μονάδα δεν έχει θαλάμους (0)»), `RoomsBeyond.tsx`
  («N άτομα σε θάλαμο που δεν υπάρχει» + «Βάλ' τους σε θάλαμο…» = command `moveRoom`, `core/commands/handlers/moveRoom.ts`, one undo), rules in `model/roomsView.ts` (`numRooms`, `fitNames`, `namesProblem`). Seat codes «Θ1α» (`defaultBlocks.ts`) are NOT room names. Tests: `test/pr229-*.test.ts`.
- A tip on every field (PE.5, Michael 15/12, mockup C20; screen only, NO paper change, golden unchanged): optional field `tips` of `grafeio.prefs` ('q' | 'hover' | 'off'; missing = 'q'; additive, no new key) in `shared/lib/tipsPrefs.ts` (`tipsOf`), set by `applyPrefs` and `public/boot-prefs.js` as `<html data-tips>`; row `TipsRow` in `SizeRows.tsx` (Ρυθμίσεις › Εμφάνιση, per PC, before «Γράφε μόνο κεφαλαία»). ALL texts are in ONE file, `shared/lib/fieldTips.ts` (`FIELD_TIPS` by id `form.field`, `tipProps(id)` = the `data-ftip` attribute of a `<label className="field__label">`; `ChoiceField`, `TimeField`, `SubField` take `tip`, `DateRangeField` `fromTip` / `toTip`); the «?» is CSS (`shared/ui/FieldTip.css`, only for `data-tips="q"`), so a mode change re-renders nothing. `shared/ui/tips.ts` (the one tooltip element) shows `data-ftip` on hover (modes q and hover; off = nothing) and handles F1 / Esc with ONE capture listener: F1 with focus in a field whose label has a tip shows the tip next to it; F1 again while it is open, F1 in a field with no tip, F1 with the help off = the guide as before (`shortcuts.ts` unchanged); Shift+F1 = legend; Esc closes only an open field tip (the dialog stays). A new `.field__label` in the soldier form, cadre card, Δήλωση κατάστασης, Νέα υπηρεσία or Ρυθμίσεις › Μονάδα needs a tip or an entry in `NO_TIP` of the test. Tests: `test/pe5-*.test.ts`.
- Office levels (company < unit < brigade; Phase 1 PR 1.1, pure core, nothing calls it yet): `src/core/org/` = `types.ts` (`Office`, `OrgFile`, `Invite`, `PackMeta`), `orgFile.ts` (`readOrg` never throws, `addChild`, `freshness`, `readInvite`, `readPackMeta`), `nameRule.ts` (`nameProblem`, `NAME_FIRST`, `MAX_NAME`: the own office name is 1 to 60 characters; main refuses an empty one), `merge.ts` (`mergeStates`: ONE read-only state of the offices below, soldier ids `(index+1)*1_000_000+id`, cadre/status/request ids prefixed `<officeId>:`), `sums.ts` (`officeRow` from `hkaiCounts`, `sumRows`), `daySums.ts` (`daySums` = `officeRow` for every day of a range; L2.1). Tests: `test/levels-core.test.ts`, `test/levels-daysums.test.ts`. Facts copy (PR L2.2): the day numbers of a child office are made once per copy, `core/facts/` (`daySeries`, `seriesRow`, `seriesCells`, `factsWindow`: today −366…+14, every number from `hkaiCounts`) and `main/shared/facts/` (`makeFacts`, `readFacts` = `data/cache/facts/<id>.days.json.gz`, stale when the copy file's size or time changed; `staleFacts`), read first by `officeRowsOf`; `main/features/org/facts.ts` `refreshFacts` (one office at a time in the worker; after a new package, at start and after `orgRows`); worker jobs `makeFacts` / `staleFacts`. Tests: `test/levels-facts.test.ts`, `test/levels-perf.test.ts`.
- Office levels, main side (PR 1.2): `src/main/features/org/` (`orgDisk.ts` = `data/org.json`, missing = company and never written until the user changes something; `invite.ts` (`self.id` never changes: an opened invitation sets `parent` and `inviteId`; packages then carry `meta.invite` and the higher office rebinds its child to the real id); `packs.ts` + `service.ts` = packages `.gil` (gzip JSON `{meta, db}`) written to a file, the USB folder `Γραφείο Λοχία - Ανταλλαγή` or the shared folder, and read into `data/orgs/<id>/ilh.db`; `poll.ts` = shared folder every 5 minutes; `ipc.ts`; `makeInvite` / `send` / `writePack` refuse an empty own name with `NAME_FIRST`, so the screen asks it first: `OwnNameDialog` of `features/org-send`, and the card shows the field only when `needsName`; a package file name is `<from> προς <to> dd-mm-yyyy HHMMSS.gil` and `freeName` adds « (2)» instead of overwriting), IPC part `shared/ipc/org.ts` (`orgRead`… `orgMerged`), browser fake `renderer/shared/api/orgMock.ts`. A copy is opened only through `shared/db/mirror.ts` (temp copy, never written) in the worker jobs `mirrorState` / `officeRows` / `mergedState`. `org.json` goes to the USB copy, `data/orgs/` does not. Tests: `test/levels-*.test.ts`.
- Office levels (PR 1.3; the tree `data/org.json`, packages and invitations are `core/org/`, `main/features/org/`, `shared/ipc/org.ts`; the context is `renderer/shared/model/org.ts` `useOrg`, read once by `app/OrgProvider.tsx`; with no tree the app looks as before):
  the card «Επίπεδο γραφείου» in Ρυθμίσεις › Μονάδα και έντυπα is `pages/settings/ui/sections/OfficeLevelCard.tsx` + `officeLevel.css`, rules in `model/levelView.ts` (not the «Λειτουργία» `settings.mode`;
  an office with offices below cannot become «Λόχος / Ίλη»); the screen «Ανταλλαγή» is `pages/exchange` (`model/view.ts` rows and words, `useExchange.ts`, `ui/ExchangeScreen.tsx`, `FolderCard.tsx`; in the side menu only when `hasTree`, in `shown.ts`
  as `exchange`); sending (`SendDialog`, `useSendPack`, words `toParentTitle` / `sendButton`) is `features/org-send`, used by «Ανταλλαγή» and by the card «Προς τη Μονάδα» + the job `orgSend` of «Σήμερα»
  (`pages/today/model/orgTask.ts`, `ui/ToParentCard.tsx`); the last package sent is `OrgFile.sent` (`{at, to}`, saved in `org.json` by main's `send` in `main/features/org/ipc.ts`; `useOrg().sentAt`); main's `org:set` refuses a level that would hide children (`core/org/tree.ts` `levelRefusal`); the shared folder is chosen with `org:pickFolder`; `pages/exchange` is a lazy page (`app/loaders.ts`), `app/useMenuShown.ts` + `hasTree` decide its menu entry. Guide topic `set-level` (`guideLevel.ts`). Test: `test/levels-screens.test.ts`.
- Office levels L2.5 (schema step 3, the change list «journal», Michael 15/12; no paper change; nothing is sent yet): `SCHEMA_VERSION` 3 = `MIGRATIONS[2]` `journal (n, office, desk, area, tbl, key, data)`, one row per changed record (`data` NULL = deleted), written inside `Store.commit` only when `store.setJournal(ctx)` is on (`main/shared/db/journal.ts`: `Changes`, `journalRows`, `journalCheck` / `journalRenew` = the base in `meta` keys `jbase` `jbaseAt` `jnext` `jaudit` `jswap`; a restore of a copy or of an older ΕΣΣΟ writes a new `dbSwap` in `meta.json` (`markDbSwap`, `app/meta.ts`), so a restored file starts a new base with no clock compared, `journalHead`, `journalSince`, `journalPrune`, `JOURNAL_MAX`; `loadState.ts` = `Store.load` moved out; `READ_SCHEMA` 2 in `schema.ts` = what a full package says in `PackMeta.schema`, so a unit with the older app still takes it, old card 8); areas in `core/org/journalAreas.ts` (`AREA_OF_KV` is checked against `KV_KEYS`); on only with a parent or children (`features/org/journalCtx.ts`, `journalOn.ts` `syncJournal`: boot and every save of `org.json`). Tests: `test/levels-journal*.test.ts`.
- Office levels L2.4 («Δυναμολόγιο ανά λόχο»): «Σήμερα · Όλη η Μονάδα» has the button `RosterEachButton` (`pages/unit-today`, `model/rosterEachView.ts`, `useRosterEach.ts`); IPC `exportRosterEach` (`main/features/org/listsIpc.ts`, loop `listsEach.ts`) makes `made('lists')` from each copy with the copy's own settings (same bytes as the office makes) and names the file `rosterEachName` (`core/org/rosterEach.ts`). Test: `test/levels-lists.test.ts`.
- «Αναλύσεις» query engine (L25.2, Michael 15/12; pure core, nothing calls it yet, no output change): `src/core/analytics/` = `types.ts` (`Query` = source + range + filters (8 ops) + 0–2 `by` + `Measure`; `Result` = table with `ids` / `who` per cell for the drill), `query.ts` (`runQuery`, `MAX_DAYS`), `filters.ts`, `measures.ts`, `group.ts` (order: time, Δευ..Κυρ, numbers, Greek, «—» last), `sources.ts` (`SOURCES`, `fieldIn` = the allowed list) with the builders `src*.ts` and `personFields.ts` (the person fields every source joins; no ΑΜΚΑ/IBAN/ΑΦΜ/phone/e-mail/ΑΣΜ/name as a group or measure), `registry.ts` (`STATE_USE`, `PERSON_USE`, `TABLE_USE`: `Record<keyof …>`, so a new field of the state or the soldier does not compile until someone decides its use). Tests: `test/analytics-{query,registry,property,perf}.test.ts`.
- «Αναλύσεις» kept analyses (L25.3, Michael 15/12; core + storage only, no screen, no output change): `core/analytics/saved.ts` (`SavedAnalysis`, `ChartKind`, `readSaved` = the reader that never throws, `chartAuto`, `nameProblem`); `AppState.analyses?` = kv `analyses` (added at the END of `KV_KEYS`, `KV_ENTRIES` 'ids'; `kvState.ts` reads it through `readSaved`; an old database has none); commands `saveAnalysis` / `deleteAnalysis` / `renameAnalysis` / `copyAnalysis` (`core/commands/handlers/analyses.ts`, one undo each; `checkQuery` in `core/analytics/query.ts` = the checks of `runQuery` with no rows). `share` and `pin` are stored, nothing reads them yet. Test: `test/analytics-saved.test.ts`.
- «Αναλύσεις» screen, part 1 (L25.4a, Michael 15/12; screen only, no output change): page `renderer/pages/analyses/` (`model/{words,edit,view,useAnalysis,useKept,useValues}.ts`, `ui/AnalysesScreen.tsx` with `Sentence`, `FilterDialog`, `ChartPick`, `Charts`, `ResultTable`, `Result`, `WhoList` = «Ποιοι είναι» behind a mark, `KeptList`, `NameDialog`; look `ui/analyses.css`, block `an`). The question is a sentence with choices (`edit.ts` pure); the answer comes from IPC `analysisRun(scope, query)` (`shared/ipc/analysis.ts`, GUARD `pass`: it only reads) → worker job `runQuery` → `main/shared/db/analysis.ts` (`runAnalysis`, `cachedBy` keeps at most 3 loaded states; scope `own`, `ALL` = merged copies, or an office id); a newer request drops an older answer (`seq`). `ChartKind` got `'stacked'` (additive; `readSaved` knows it); «Πίτα» is always disabled (the chart kit has no pie). Saving, rename, copy and delete are the L25.3 commands inside `<Writable>`. Screen id `analyses` (menu «ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ», `SCOPE_SCREENS`, `allScreen` = merged, Ctrl+K). Part 2 (L25.4b, Michael 15/12: «all three as one screen»; screen only): the screen opens on the GALLERY of ready questions when no analysis is open (first visit, «+ Νέα ανάλυση», «‹ Ερωτήσεις»): the catalogue is pure in `core/analytics/questions.ts` (`READY` ~35 questions as plain data, `QGROUPS`, `spanRange`, `questionQuery(q, today)`; only sources and field keys that exist: the test runs each through `checkQuery` and `runQuery`); `model/gallery.ts` (chips «Όλες (N)», `cardsOf`, `cardLine`, `miniOf` = the SMALL picture of the user's own data: one number, the top 4 bars or a line, `runQueue` = the pictures are asked ONE AT A TIME through `analysisRun` in the order of the cards and the queue stops when the gallery closes or the chip changes), `model/useGallery.ts` (the pictures are kept in a `Map` of a ref for the visit, key = scope + question id; the main thread does no engine work), `ui/Gallery.tsx` + `MiniPic.tsx` (plain small SVG, `--chart-*` tokens), look `ui/gallery.css`. A press on a card opens it in the sentence (`useStarts.ts`: `startFrom`, `blank` = «Από την αρχή…», `fresh`, `open`; `page`, `how`). The switch «Με λόγια / Λίστα δεδομένων» (`ui/EditBar.tsx`) shows the LIST OF DATA (`ui/DataList.tsx` in place of the kept list, `ui/Shelves.tsx` for the question as chips; pure `model/dataList.ts`: «ΤΙ ΜΕΤΡΑΣ» = sources, «ΑΝΑ…» = groups (2 at most), «ΜΟΝΟ…» opens `FilterDialog` on that field, `pressSource` says what the new source took away, search by `normGreek`); both edit the SAME question of `useAnalysis`. Tests: `test/analyses-view.test.ts`, `test/analyses-screen.test.ts`, `test/analysis-ipc.test.ts`, `test/analytics-questions.test.ts`, `test/analyses-gallery.test.ts`, `test/analyses-datalist.test.ts`. L25.5 (Michael 15/12; six ready analyses, screen + ONE NEW Excel, no existing paper changes): `core/analytics/ready.ts` (`READY_SETS` = «Δύναμη και στελέχωση», «Δικαιοσύνη υπηρεσιών», «Χάρτης φόρτου και ετοιμότητας», «Ένοπλοι, άοπλοι και ειδικότητες», «Απουσίες, άδειες και ποινές», «Έλεγχος στοιχείων» as plain data; a part is a question (`span`, optional `byOffice` = in «Όλη η Μονάδα» the office is the first group, only for a source that has the field `office`) or a special table (`strength`, `freshness` = only in «Όλη η Μονάδα»); `partQuery`, `partsOf`, `readySet`). Screen: six cards above the chips (`ui/ReadyCards.tsx`, no extra query), page `ui/ReadyPage.tsx` + `ReadyPart.tsx` (page `'ready'` of `useStarts`; `model/useReady.ts` asks the parts ONE at a time with `runQueue`; `PartResult.tsx` = the answer look shared with `Result.tsx`; `PlainView.tsx` + `model/readyView.ts` = the tables of offices from `officeRow` / `orgRows`; «Άνοιξε στην επεξεργασία» = `startQuery`; a ready analysis is never saved), look `ui/ready.css`. «Αποθήκευση σε Excel»: IPC `exportAnalysis(title, sheets, date)` (`shared/ipc/analysis.ts`, channel `export:analysis`, GUARD `pass`: writes only a NEW file from the tables the screen sends), handler `main/features/analysis/exportIpc.ts`, book `main/excelAnalysis.ts` (`analysisBook`: a sheet per part, CAPITALS, the PNG of the chart under the table); the screen makes the table (`model/sheetOf.ts`) and the PNG from the SVG (`model/svgPng.ts`: computed styles copied onto a clone, canvas; a failure = no picture). Tests: `test/analytics-ready.test.ts`, `test/analyses-ready.test.ts`, `test/excel-analysis.test.ts`.
  «Όλη η Μονάδα» from every office's full copy (L25.5b, Michael 15/12; no output change): `core/analytics/queryEach.ts` (`runQueryEach`, `officeBuilt`, `joinBuilt`) runs each source on the office's OWN state (a shallow copy with `sub` = the office name; duties, caps, registers, ΗΚΑΙ all there) and joins the rows: ids get `<officeId>:`, `who` / `members` keys follow `mergeStates` (`remapPid`, `c:<officeId>:<cid>`); `hkai` and `metrics` add the offices' numbers into ONE row per day, `papers` join as events. `main/shared/db/analysisAll.ts` is the cache: up to `KEEP_ALL` = 6 offices the loaded states stay in their own map (sig = size + time of the copy; the 3-place LRU of `cachedBy` cannot evict them); with more, each copy is loaded, its rows built and the state dropped, and the built rows of the last 2 questions stay (key = source + range + sigs). Test: `test/analytics-each.test.ts`, `test/analysis-ipc.test.ts`.
- Office levels PR 1.4 (the office switch; a child office shown READ ONLY, Phase 1): `renderer/app/ScopeProvider.tsx` keeps the scope (`own` or an office id; never remembered, no localStorage key; context `renderer/shared/model/scope.ts` `useScope`), asks `orgMirror` for the copy, and gives the screens `readOnlyStore` (`app/scopeStore.ts`: `state` = the copy with `settings.hide` = `scopeHide()`, empty audit, `run`/`undo` only show `READ_ONLY`). ONE guard in the PRELOAD (the object `contextBridge` exposes is frozen): the table `GUARD` and `guardApi` in `shared/ipc/guard.ts` (a `Record<keyof Api, …>`: a new api method does not compile until someone decides it; unknown = blocked), a private flag set by the local method `window.api.guard(on)` (not a channel; the mock api has the same); the renderer calls `guard(true/false)` from `ScopeProvider`; a blocked call answers `{ ok:false, error: READ_ONLY }` or the empty shape of its type. The child scope shows only Σήμερα, Δύναμη, Στρατιώτες, Στελέχη, Καταστάσεις, ΗΚΑΙ (`SCOPE_SCREENS`; `shown.ts` `SCOPE_HIDE` `!view` ids also hide always-shown screens, never saved). Switch `app/ScopeSwitch.tsx` (a `MoreMenu` in the top bar, only with children), banner and notices `app/ScopeBanner.tsx`; fake copies of the browser mode `orgMock.ts` `mockMirror`. Guide topic `set-level` (`guideLevel.ts`). Tests: `test/levels-scope.test.ts`.
- Office levels PR 1.5 («Όλη η Μονάδα», collective, READ ONLY): scope id `ALL` (`app/scopeModel.ts`, first row of `ScopeSwitch`); `ScopeProvider` asks `orgMerged` (the joined people / statuses / cadre of the offices with a copy, `person.sub` = the office; `GUARD.orgMerged` is `pass`: it reads only copies) and `ScopeValue.all` = those offices (`useReadOnly` / `<Writable>` are true for `office` or `all`). `allScreen(view)` (`scopeModel.ts`) decides per screen, drawn by `app/ScreenSlot.tsx`: `home` = the collective page `pages/unit-today` (`ui/UnitToday.tsx`, rows from `orgRows` = each office's own ΗΚΑΙ counts, late offices in a `NextStep`, «Σύνολο» = `sumRows`; words pure in `model/view.ts`), `people` / `cadre` / `records` = the normal screens on the joined state (settings `mode:'unit'` shows the «Λόχος / Ίλη» column), every other listed screen (Δύναμη, ΗΚΑΙ) = the panel `ui/PickOffice.tsx` «Διάλεξε γραφείο». Banner `allBannerText`; `RequestsCard` hides approve / reject / many / add through `<Writable>`. Mock `orgMock.ts` `mockMerged`. Tests: `test/levels-all.test.ts`.
- Office levels L2.3 («Συγκεντρωτική δύναμη», Michael 15/12; ONE NEW Excel paper, no existing output changes): the table is pure in `core/org/unitSum.ts` (`unitSumTable`, `unitSumWord` = ΛΟΧΟΣ / ΜΟΝΑΔΑ / ΓΡΑΦΕΙΟ by the level of the offices below, `unitSumStale` = «Για τον 3ο Λόχο τα νούμερα είναι της 05/12.»), the book is `main/excelUnitSum.ts` (`unitSumBook`; `MadeKind` / `SigForm` / `FileId` `unitSum`), the IPC `exportUnitSum` is `main/features/org/unitSumIpc.ts` (rows from the worker job `officeRows`; the stale sentences are warnings of the export); `GUARD.exportUnitSum` is `pass` (it writes only a new file from the copies). The button `pages/unit-today/ui/UnitSumButton.tsx` is on «Σήμερα · Όλη η Μονάδα» and on the panel «Διάλεξε γραφείο» of «Δύναμη». Test: `test/levels-paper.test.ts`.
- A new service: the right hours, code and words (PR 2.17, Michael 11/12; P-015 P-016 P-018 P-026 P-027 P-028 P-029 P-031 P-143 P-104 a b P-159 a; no paper change): «Ώρες» of «Νέα υπηρεσία» has «24ωρη από την ώρα αλλαγής (13:00–13:00)»
  (`h24Range`, `isH24`, `h24Label` in `duty-blocks/model/steps.ts`; stored as the fixed hours «HH:MM-HH:MM», no new field; `HoursField` `h24`). The code: `core/duty/newCode.ts` (`proposeCode`, `codesFor`, `codeProblem`),
  `AddBlockCmd.codes` (optional; `withNewCodes` in `handlers/phases.ts`), `ui/CodeRow.tsx`. `pages/guard/model/savedText.ts` names the part of the rules that changed. `shownCols` / `colWord` (`pages/guard/model/whoView.ts`): «Ποιος κάνει τι» shows
  the columns of the form in force and writes a service as typed; `siCells` / `statCells` skip duties of other forms, `bulkTargets` `allNo`, `whoSentence` names the duty. A limit 0 in `updatePerson` sets `caps[pid].none`.
  `Settings.holidaysYearly` (optional 'MM-DD' list; `holidaysOf` repeats the own holiday from its year on; `holidaysView.ts` `pastWarning`, `nextYearly`). `editBlock` text names who left the seats (`leftNames`; `dropFutureGuards` `who`).
  Month fill: `pages/guard/model/fillHolidays.ts`; `dutyCheck.ts` says «Θα κάνει αργία» for a later day. Tests: `test/pr217-*.test.ts`.
- Search and filters of the month calendars (PE.2, Michael 15/12; screen only, NO paper change, golden unchanged): ONE bar for Στρατιώτες › «Ημερολόγιο μήνα», Στελέχη › «Πρόγραμμα αδειών» and Υπηρεσίες στελεχών › «Μήνας»: `shared/ui/FindBar.tsx` (+ `FindBar.css`: search, labelled selects, a chip with «×» per active filter). `MonthGrid` (`shared/ui/MonthGrid.tsx`) now has its own box of fixed height (`.mg--fit`, `legacy.css`: window height minus the bars; the day row `.mg-h` and the name column stay, only the table scrolls), the dock `.mg-dock` inside the box, and `todayN` / `todayNOf` for the frame of today (`is-today`). Soldiers: pure `pages/people/model/calFind.ts` (`calFindOf`, `filterCalRows`, `stateCounts`, `dayFacts`, `refDay`: «Κατάσταση» is judged today, or the 1st in another month), hook `useCalFind.ts` (route params `calq`, `calroom`, `calrank`, `calst`; the old platoon chips are the select «Ουλαμός» of the bar), bar `ui/CalFindBar.tsx` (`calTitle`). Cadre: `pages/cadre/model/cadreFind.ts` (`cadreFindOf`, `filterCadre`, `filterSections`; membership only through `inGroup` of `core/cadre/groupsOf.ts`), `useCadreFind.ts` (params `cq`, `crank`, `cgrp`, `csex`; «Υπηρεσίες › Μήνας» keeps its group in `cdg`), `ui/CadreFindBar.tsx` (`cadreTitle`); «Δείξε» (`cpf`) stays in the bar of the leave plan. The filters cut only the rows DRAWN: menus, swap, ⚠ and every Excel / print use all rows. Tests: `test/pe2-*.test.ts`.
- Στελέχη: Φύλο, ranks in the ΗΚΑΙ, and the tab «Υπηρεσίες» with groups (PR 2.35, Michael 12/12; M-18 M-22 M-23; screen only, NO paper change, golden unchanged). New optional fields (additive; an older version ignores them):
  `Cadre.sex` ('Α' | 'Θ', `CadreSex`; never guessed; `saveCadre` keeps it when the command does not send it, '' clears it; soldiers have no such field), `CadreDutyPerson.more` (the other groups of a member in many groups; `group` stays his FIRST
  group), `UserLists.cadreRow` (rank key → ΗΚΑΙ row of a BUILT-IN cadre rank). Φύλο: card `CadreDialog` (`sexField`) + `widgets/cadre-sheet` `InfoTab`, filters «Άνδρες» / «Γυναίκες» (`CADRE_FILTERS`, `cadreMatch`), a small mark in `CadreRow`, the Έντυπα column `csex`
  (`core/reports/fields.ts`, `extraFields.ts`). Many groups: `core/cadre/groupsOf.ts` (`groupsOf`, `inGroup`, `withGroups`; dutyCfg.ts re-exports them) is the ONLY way to read membership (fill `groupMembers` in `dutyFill.ts`, `dutySections`, `availShare`, `inPlan`,
  eligibility, `planFilters`, cards); one month total and one limit count every duty ONCE (`memberOf`/`monthLimit` are per member); the grid shows him in each section (row id `id@section`, `rowCid` in `dutyRows.tsx`). Commands: `setCadreMember` (one member, one group, on/off;
  `core/commands/handlers/cadreGroup.ts`), `setCadreGroup` still MOVES a ticked member (his other groups go), `setCadreRankRow` (`handlers/cadreRankRow.ts`; the row set for a rank is stored only when it differs from `guessHk` without it, and the members who followed the rule move);
  `rankRowOf` in `core/people/hkRows.ts` is read by `guessHk` after the user's own row claims. Ρυθμίσεις › Λίστες › Βαθμοί στελεχών: a built-in rank has the select «Γραμμή στην ΗΚΑΙ» (`ListRow.tsx`, `useLists` `setRankRow`).
  The cadre duty settings moved to `renderer/features/cadre-duty-set` (index exports `CadreDutyCard` = the part «Όρια», `GroupsBoard` = «Ομάδες»; `model/{useCadreDuty,cadreDutyView,groupMembers,boardView,useBoard}.ts`, css `ui/groupsBoard.css` block `cdboard`, `cadreService.css` block `cdset`
  still imported by pages.css); Στελέχη › tab «Υπηρεσίες στελεχών» has a switch Μήνας / Ομάδες / Όρια (nav param `cpart`, `CadreAltView.tsx` `DUTY_PARTS`, `dutyPartOf`). «Ομάδες»: a drag from «Όλα τα στελέχη» (HTML5 drop), the menu «Βάλ' τον στην ομάδα…»
  of each row (no mouse), «×», «+ Νέα ομάδα» (one `setSettings`). Ρυθμίσεις › Υπηρεσίες στελεχών is the one line `pages/settings/ui/sections/CadreDutyMoved.tsx`; the settings search (`ROUTES.cadreDuty`), Ctrl+K and the links of the cadre screens open the new place.
  Tests: `test/pr235-*.test.ts`.
- «Ποιος κάνει τι» and «Υπηρεσίες στελεχών» at 1024 px (PR 2.18, Michael 10/12; P-025 P-169 P-030 P-123 P-119 P-020 P-069 P-259 e P-265 f P-255 h; screen only, no paper change): limit BY DUTY = the optional field `CadreService.limit`
  (additive; an older version ignores it; `svcLimitOf` in `core/cadre/dutyCfg.ts` cleans it); pure `core/cadre/svcLimit.ts` (`svcMonthCount`, `svcOver`, `overText`): a service with its own limit is judged ONLY by it
  (`eligibility` in `dutyEligible.ts`, `takePlace` in `dutyFill.ts`; the group limit stays for every other service, `monthLimit` and `monthCheck` still count all duties); the reason says «8 υπηρεσίες, όριο 6» (`overText`).
  Groups from a list: command `setCadreGroup` (`core/commands/handlers/cadreGroup.ts`, shape in `commands/cadreDutyCmds.ts`, one undo), dialog `features/cadre-duty-set/ui/GroupMembers.tsx` + `model/groupMembers.ts`;
  the delete hint of a service or group shows only when `useCadreDuty().planned` finds duties in the schedule. Cadre grid: `MonthGrid` `focus` (opens on the Monday of the week of today, `weekStartIndex` in `CadreDutyView.tsx`),
  Shift+click from the last pick (`lastRef`), cells 44 px (`.duty` in legacy.css), the reasons of a ⚠ in `DutyMenus.tsx`. «Ποιος κάνει τι»: `lyFirst` + «Καμία υπηρεσία» right after the name, `noneTrick` (`model/whoView.ts`),
  `.whod__body` fits the window; Θέσεις: `.guard--docked` (`guardLayout.css`); seat picker: `strictHit`, `STRICT_ROW_TXT`, `StrictAsk` (`SeatPickRows.tsx`). Menus draw above the toasts (z-index 82; toasts stay top left; while a menu is open the root has `data-menu` (`useOpenMark` in `shared/ui/MoreMenu.tsx`), which lifts the top bar; no `:has` and no bare `td` rule: both slowed the screens in bench:ui).
  Tests: `test/pr218-*.test.ts`.
- Duty check and the old duty grid (PR 2.20, Michael; P-142 P-145 P-052 P-036 P-118 P-021 P-024; the one paper change is Q10): `emptyOn(state, day)` (`pages/guard/model/guardView.ts`) counts the seats of THAT day (`postsOn`), so the strip of days is right when a service starts or ends; `limitDay` (`pages/guard/model/limit.ts`) gives the day the «Όριο» column counts from, so it follows the month on the screen. «Γράψε με το χέρι» was already one grid for all soldiers in ONE `setDutyHand`; it now explains «Σύνολο μήνα» (note + header tip) and keeps the total in view (sticky). Old duties from Excel: `SeatlessDuty.t` (optional, additive: the own service `b:<id>`) is set when the saved answer of an unknown code is `svc:b:<id>` (`settings.dutyCodeAliases`, read by `readDuty` in `core/duty/dutyCodes.ts`; `CellDuty.t`, `DutyCell.t`, `mergeDuties` in `core/excel-in/dutyCheckIn.ts`); `dutyStats` and `appMonth` count it in the column of that service, `checkKinds` gives every other seatless kind a column so the columns add up to «ΣΥΝ.»; the person card names the service (`view.ts` `svc`). Screen: `pages/settings/model/aliasChoices.ts` (`serviceChoices`, `savedAliases`, `aliasWords`) with `ui/sections/DutyAliases.tsx` (own services in the choice, «Κωδικοί που έχεις ήδη διαλέξει» with «Ρώτα ξανά»). Q10 (the only output change): `applyKind` in `main/sources.ts` writes a duty-check seat code into the user's linked file exactly («Θ1β», `ws.set(…, true)`); golden keys `writeback/n=*/duties.edit-month` and its print changed. Tests: `test/pr220-*.test.ts`.
- Size of the window and of the letters (PE.3, Michael 15/12; Ρυθμίσεις › Εμφάνιση; screen only, NO paper change, golden unchanged): optional fields of `grafeio.prefs` (additive; no new key): `zoom` (90/100/110/125, missing = 100), `letters` ('n' | 'l' | 'xl'; missing = 'l' = «Μεγάλα», the new default) and `sizeSeen`.
  Pure rules in `renderer/shared/lib/sizePrefs.ts` (`ZOOM_STEPS`, `zoomOf`, `lettersOf`, `stepZoom`, `zoomKey`, `zoomWarning`, `needsLettersNote`). Zoom = the REAL page zoom of the main window: the local preload method `api.setZoom` (`webFrame.setZoomFactor`, like `guard`; the mock sets CSS `zoom`;
  `applyPrefs` calls it); the keys Ctrl + / Ctrl = / Ctrl − / Ctrl 0 are `app/useZoomKeys.ts` (not one of the 19 shortcuts; the shipped app has no Electron menu, so nothing else zooms); the print window is never zoomed.
  Letters: `<html data-letters>` (`applyPrefs`, `public/boot-prefs.js` before the first paint) sets `--ls` (1 / 1.08 / 1.16, `app/styles/base.css`); the build step `scripts/postcss-letters.mjs` (in `vite.config.mjs` and the bench configs) writes every `font-size: Npx` and `--t-*` token as `calc(Npx * var(--ls, 1))`, so only text grows
  (boxes, rows, cells do not; the paper previews and the print window have their own CSS). Settings: `pages/settings/ui/sections/SizeRows.tsx` (rows, 125% warning on 1024×768, sample) + `sizeRows.css`. One-time toast «Τα γράμματα μεγάλωσαν…» for a PC that had saved prefs (`useLettersNote`). `ZOOM=1.1 xvfb-run -a npm run bench:screens` runs the screens at 110%. Test: `test/pe3-size.test.ts`.
- «Δύναμη στελεχών» (PA.3, Michael 15/12; screen only, NO paper change, golden unchanged, no new stored data): the page «Δύναμη» has the switch «Στρατιώτες / Στελέχη / Όλοι» (`ui/WhoSwitch.tsx`; route param `svWho` = `cadre` | `all`, missing = soldiers = the page as before; nothing is computed for the cadre in that view). The cadre numbers are the ΗΚΑΙ's: `cadreClassify` (`core/duty/hkaiCount.ts`, the cadre half of `hkaiClassify`) gives each member his row and column, `pages/strength/model/cadreStrength.ts` only sorts them (no column = present, `ey` = present shown apart, other prevented column = Κωλυόμενοι, absent column = Απόντες; total and absent equal `hkaiCounts`, `sameAsHkai`); `groupRows` = the cadre rows of the ΗΚΑΙ, `reasonsOf`, `sexCounts` (`Cadre.sex`), `dutyChips` (cadre schedule), `filterMembers`. The 30-day chart `cadreSeries` (30 days of cadre-only counts, no soldiers) and the check against the full `hkaiCounts` run after the first paint (`model/useCadreStrength.ts`); the chart kit loads lazily (`ui/CadreTrend.tsx`). `model/allView.ts` = «Όλοι» (`allLine`, first 3 names), views `ui/CadreView.tsx` / `AllView.tsx`, bar `StrengthBar.tsx`, look `ui/strengthCadre.css`. Tests: `test/pa3-cadre-strength.test.ts`, `test/screens-strength-who.test.ts`.
- «Ευεργετικά Μέτρα» (PA.4, Michael 15/12, version B of the mockup; NO paper change, golden unchanged; all new data optional and additive, an older version ignores it): Στελέχη has the tab «Ευεργετικά Μέτρα (n)» (route param `cview=measures`, `mid` = the open measure, `mcid` = a member whose window opens once; `pages/cadre/ui/MeasuresTab.tsx` with `MeasureList` / `MeasureDetail` / `MeasureDialog` (B14) / `MemberMeasureDialog` / `MeasureStopsFields`, state `model/useMeasures.ts`, count `useMeasuresCount.ts`, words `measuresView.ts`, drafts `measureDraft.ts` / `memberDraft.ts`, look `measures.css`; every writing button is in `<Writable>`). Data: `Settings.measures?: Measure[]` (own list: name, what it stops `MeasureStops` = all / except / h24 / endsAfter / dows / holidays, length none / until / months, `warn` default 14, `ask`, `hidden`) and `CadreDutyPerson.measures?: MemberMeasure[]` (`mid`, `from`, `to?`, `why?`; types `core/model/measures.ts`, readers that never throw `core/cadre/measureRead.ts`; `cleanPerson` keeps them). The FOUR built-in measures stay in `none` / `only` / `no24` / `noDow` of `CadreDutyPerson` and keep their own rules; `core/cadre/measureList.ts` (`measureItems`, `BUILTIN_MEASURES`, `activeMembers`) only SHOWS them as the first four items, so no data moves. Rule: ONE pure function `core/cadre/measures.ts` `measureBlocks(s, cid, svc, day)` (reason «Ευεργετικό μέτρο «Όνομα» (αιτία) ως dd/mm/yyyy», `ReasonCode` `measure`, also a restriction of the month check) is called by `eligibility` (`dutyEligible.ts`), `takePlace` (`dutyFill.ts`) and `availShare` (`dutyAvail.ts`); a measure holds from `from` to its end (`memberEnd`: `to`, else `from` + N months − 1 day, `monthsEnd`) and ends by itself the next day; «ends after HH:MM» uses `svcEndMin` (a 24-hour service ends at `dutyStart` of the next day, a service tied to a «Μόνο στελέχη» post ends when the post ends, any other service has no known end so the part never stops it). Commands (one undo each, existing kv keys only): `saveMeasure` (add / change / hide; `core/commands/handlers/measures.ts`, shapes `measureCmds.ts`) and `setMemberMeasure` (give / change / end; a built-in id `b:none` / `b:only` / `b:no24` / `b:noDow` writes the existing fields like the card «Στοιχεία υπηρεσιών»). «Λήξεις»: kind `measure` (`measureEnds` in `core/ends/endsSources.ts`, ref `{t:'measure', cid, mid}`, own `warn` wins over the number of the kind but not over the user's number for the item; «Μέρες ειδοποίησης…» now lists the kind); «Παράταση…» of such a row opens the tab (`rowAction`). Not done (PA.5): the measures column of «Ποιος κάνει τι». Tests: `test/pa4-*.test.ts`.
- Στελέχη › Υπηρεσίες στελεχών › «Ποιος κάνει τι» (PA.5, Michael 15/12, mockup B12; NO paper change, golden unchanged): the part `who` of `cpart` (`DUTY_PARTS` in `pages/cadre/ui/CadreAltView.tsx`) = members × services + the PA.4 measures: `ui/CadreWhoView.tsx` + `CadreWhoRow.tsx` + `cadreWho.css` (block `cwho`), `model/cadreWho.ts` (pure: `whoTable`, filters = route params `cwq` `cwg` `cwm`) + `useCadreWho.ts`; the cell rules are `core/cadre/whoCadre.ts` (`serviceCell`: «—» / «μέτρο» = `personReasons` none/only/no24 + `measureBlocks(…, serviceOnly)`, a weekday-only measure never; «Όχι»; `memberChips`, `limitShort`). New optional field `CadreDutyPerson.skip` (service ids he never does; an older version ignores it; kept by `cleanPerson` and the card «Στοιχεία υπηρεσιών»), reason code `skip` (a restriction) in `dutyEligible.ts`, also read by `takePlace` (`restricted`) and `availShare`; command `setCadreSkip` (`core/commands/measureCmds.ts`, handler in `handlers/measures.ts`, one undo). Tests: `test/pa5-*.test.ts`.
- First set-up and names (PR 2.28, Michael 9/12; P-003 P-004 P-005 P-006 P-007 P-008 P-013 P-014 P-019 P-163 a P-229 P-265 a, M-19; no paper change): «Αρχή» (`pages/settings/model/startView.ts` `startSteps`) shows ✓ only for a saved step: `Settings.unitSaved` (optional, written by `unitSavePlan`) or texts that differ from the example, `settings.rooms` present; an example shows grey «Παράδειγμα» (`.settings__example`). Στελέχη: «Φέρε τα στελέχη από Excel…» (`MoreMenu` and, on an empty page, `ui/CadreEmpty.tsx` with «+ Νέο στέλεχος») goes to `templates` `tab: 'files'` with the route param `srcGo: 'cadres'`; `useSrcGo` in `useSources.ts` then reads the bound cadre file or picks one, with the SAME dialogs as before (no second importer); `srcGo: 'month'` opens «Νέος μήνας» (from the alert of «Σήμερα», Ctrl+K, the settings search). The cadre file is listed second (`orderedKinds`). The list goes by rank then name (`core/cadre/rankOrder.ts` `screenCadre`, screen only; `orderedCadre` of the papers is unchanged). An unknown rank in the cadre import asks its ΗΚΑΙ row (`guessHkKnown`, `CadresRead.adds[].ask`, `ui/sections/RankAsk.tsx`, `importCadres.rankRows`, one undo). Latin look-alike letters in names become Greek (`core/lib/latinNames.ts` `greekLook`: only in a word with Greek letters; `roster.ts` `fixedNames` → the window says «Διορθώθηκαν N ονόματα»; `shapePerson`, `updatePerson`). «✕» of a source row asks (`ui/sections/UnlinkDialog.tsx`); the window of «Νέος μήνας» says «Νέο φύλλο» (`newSheetFile`, `NewNameDialog` `sheetIn`). Screens say «Άοπλος» (`siShort`, `siSubShown`; the Excel keeps the table words); `RoomField` lists every room of the unit (`roomsShown`); «Προσθήκη και επόμενος» starts an empty form; names in messages use `upper`. Tests: `test/pr228-*.test.ts`.
- «Λήξεις» (PE.1, Michael 15/12, B19–B22, Q13 = leaves, medical, penalties, moves, cadre states, planned ΕΣΣΟ discharge; Q14 = ONE orange family, the strength says how close; screen only, NO paper change, golden unchanged): pure core `src/core/ends/` (`ends.ts` `endsOf(state, today, days)` = grouped rows sorted late first then by day, `endsSources.ts` = statuses, late secondments (APS ended, no «in» move), cadre absences and planned leave of the strength, `endDays.ts` = defaults, `readEndDays` that never throws, `warnDaysFor`, `step.ts` `endStep` 0..5, `types.ts`); the ΕΣΣΟ row is a PLANNED move «ΑΠΟΛΥΣΗ» (the approximate discharge month of a series is not a day, so it makes no row); benefit measures are a kind slot with no data; the exceptions «Χωρίς υπηρεσία ως…» are off until the user turns them on. Optional additive `Settings.endDays` (`core/model/endDays.ts`: `kinds`, `items` by `itemKey`, `today`; saved with ONE `setSettings`; missing = the defaults of B21). Lazy page `renderer/pages/ends/` (route `ends`, no menu row until PA.1; opens from the card «Λήγουν» «Όλες οι λήξεις (n) ›», the jobs of «Σήμερα» and Ctrl+K; not in `SCOPE_SCREENS`): `model/view.ts` (words, filters, `rowAction`: «Παράταση…» = the declaration window with `extend` for ONE record, else «Άνοιξε»), `model/daysDraft.ts`, `ui/RemindDialog.tsx` (`addNote` with `rem` + `remAt` through `RemPick` `extra`), `ui/DaysDialog.tsx`, `ends.css`. «Σήμερα»: `pages/today/model/endJobs.ts` + `useEndRows.ts` (jobs by the days of «Στο Σήμερα», default 2), `TodayTask.step`; `scanRecords` and its look-back lines are unchanged. Tokens `--end-1…5` and `--end-line-1…5` (primitives `--p-ember-*`, notes in `scripts/ds/notes-color.json`, pairs in `test/contrast.test.ts`). Tests: `test/pe1-*.test.ts`.
- The soldier card (PR 2.31, Michael 15/12, M-12 M-13 M-14; Q5 / P-139; no paper change): tabs `Στοιχεία` (daily items), `Διοικητικά` (`renderer/widgets/person-sheet/ui/AdminTab.tsx`: ΑΣΜ, ΕΣΣΟ, ήρθε, months of service, αποσπασμένος + `PersonalTab part="admin"` = IBAN, ΑΜΚΑ, ΑΦΜ, specialty, ΕΚΕ),
  `Προσωπικά` (`PersonalTab part="personal"`: e-mails, blood group, family fields, religion; the cadre card keeps `part="all"`). Only the place on the screen changed. Size: the card takes the window up to the side menu (`:root[data-card] .ui-sheet` in
  `person-sheet/ui/cardGrip.css`; `model/useCardSize.ts` sets the mark while it is open); the grip `ui/CardGrip.tsx` saves the dragged width in the OPTIONAL pref `cardW` of `grafeio.prefs` (`shared/lib/cardPrefs.ts`; double press = reset). New OPTIONAL fields of `Person`
  (`FKEYS`/`FFIELDS`/`normFamily` in `core/people/personal.ts`: `matro` Μητρώνυμο, `resid` Κατοικία διαμονής, `momPhone`, `dadPhone`; stored by `setPersonal`, in the people search, the quick table (`QA_COLS`), as Έντυπα columns (`core/reports/fields.ts` `FAMILY`), read from a roster Excel by heading (`FAM_HEADS`, `famCols` in `core/excel-in/rosterColumns.ts`; placed before `phone`, so «ΤΗΛΕΦΩΝΟ ΜΗΤΕΡΑΣ» is not the soldier's phone). They are NOT in
  `KINDS` (a new table would get their columns), NOT in `PKEYS`/`XKEYS` and NOT written into the linked Δυναμολόγιο or any paper. Tests: `test/pr231-*.test.ts`.
- Enforced by `test/architecture.test.ts`: imports only go downwards in that renderer order; no slice-to-slice
  import within a layer; import a slice only through its `index.ts`; renderer never imports main; core and shared
  stay free of Node, Electron, React and htm; no new import cycle.
- `src/shared/*.ts` and `src/renderer/screens/*.ts` are deprecated re-exports: add no code there.
  «Έντυπα» is `pages/reports/` (`screens/reports.ts` only re-exports `ReportsScreen`, `RunDialog`, `HistDialog`). The list
  (Έντυπα redesign step B, Michael 5/12, plan `designs/entypa-ux-2026-12-05/sxedio.md` section 5) is `ui/ReportsScreen.tsx` with
  three tabs: `ui/ListDay.tsx` («Τα χαρτιά της μέρας», the first tab; the state of each paper is `model/dayPapers.ts`, from the
  checks of `preflight` and of `features/day-forms`), `ui/ListMine.tsx` («Τα έντυπά μου»: a row per form, one main button,
  «Περισσότερα ▾» = `MoreMenu`) and `ui/ListExcel.tsx` («Τα Excel που έφερα»); the words of a row are `model/listView.ts`
  (`tabOf`: route param `repTab` missing = the first tab, `ready`, `tpls`), the small dialogs `ui/ListDialogs.tsx` (the header of
  the next output, the question before a delete), the look `ui/reportsList.css`, the state `model/useReportsList.ts` and
  `useRunReport.tsx`. Tests: `test/reports-list.test.ts`, `test/reports-list-view.test.ts`. The form page («Νέο έντυπο» /
  «Άλλαξε», step C of the same plan, sections 4 and 4.7) takes the whole window (the rule `.shell:has(.rep-page)` in legacy.css hides
  the side menu) and is `ui/ReportPage.tsx` with the frame `ui/FlowFrame.tsx` (title line, the line of steps, the bar at the bottom;
  look `ui/reportPage.css`) and the paper pane `ui/PagePreview.tsx` («Το χαρτί σου», its `MoreMenu`, «Μεγάλωσε το χαρτί»). The steps
  and all their words are pure in `model/flow.ts` (`STEP`: «Αρχή» 0, «Ποιους αφορά» 1, «Ποιοι μπαίνουν» 2, «Στήλες» 3, «Η σελίδα» 4,
  «Πού βγαίνει» 5, «Έλεγχος» 6; `stepNames`, `stepQuestion`, `stepMark`, `needOf`, `checkRows`, `footText`, `headWords`); the state
  is `model/useReportPage.ts` (state `pageState.ts`: `step`, `top` = the last step reached; template actions `pageTpl.ts`, `nameFor`
  = the name a start gives; save `pageSave.ts`, who is in `usePick.ts`, the picture `usePreview.ts`). The user moves freely between
  the steps; the name is asked only on «Πού βγαίνει» and is never required; a ready example and a saved form open on «Έλεγχος». The
  steps are `ui/steps/` (`StepStart` = «Αρχή», `StepKind`, `StepPick`, `StepBlank`, `StepOut`, `StepCheck` = «Έλεγχος»), `ui/build/` (a form the app makes: `Builder` with `part` 'cols' or 'page', `BuilderTables`, `ColsEditor`,
  `ColFmt`, `BlankGrid`, with `model/builder.ts`, `useBlankGrid.ts`) and `ui/map/` (a file of the user: `Mapping` with `part`,
  `ColMap`); shared parts `ui/{BandsPanel,EidChips,ReligionChips,RepHeadRow,RepSigs,TableParts,PickList,Preview,RunDialog,
  HistDialog}.tsx` and `ui/values/` (the editor of a «Πίνακας με αριθμούς»). Tests: `test/reports-flow-words.test.ts`, `test/reports-flow-frame.test.ts`,
  `test/rep-page.test.ts`. «Ποιους αφορά» and «Ποιοι μπαίνουν» (step D, plan sections 4.2 and 4.3): `StepKind` = the kinds as large
  choices with the rows of the day (`kindCounts`); `StepPick` shows a sentence of who goes in and ONLY the conditions in use, as rows
  with their two answers and «Βγάλε» (`ui/steps/PickConds.tsx`: `condRows`, `extraRows` for rooms, Σ.Ι., specialty, ΕΚΕ, religion,
  and `addView` = the list «+ Πρόσθεσε όρο», which takes the place of the step), the rows only one kind has (`PickKind.tsx`), and
  the groups (Ή), «Πόσοι», the choices of a draw and «Περισσότερες επιλογές» (`PickParts.tsx`); the rules of the rows are pure in
  `model/pickRows.ts`, the state in `model/stepPick.ts`. The open table (the first, a table 2, 3…, a «Κενός πίνακας» with rows
  from a list) is one shape, `model/openPick.ts` (`openTable`, `useOpenPick`), drawn by `PickTable` in `StepBlank.tsx`. The people
  who go in are the tab «Ποιοι μπαίνουν (Ν)» of the paper pane (`PagePreview.tsx` `whoPane`, state `pvTab`): `ui/PickList.tsx`,
  also the list of «Βγάλε…». Look: `ui/reportPick.css` (blocks `repkind`, `repick`, `repwho`). Tests:
  `test/reports-pick-rows.test.ts`, `test/reports-pick-step.test.ts`. «Στήλες» of a form the app makes (step E, plan section
  4.4): a column is one row and ONE row is open (`ui/build/ColsEditor.tsx`: `ColsEditor`, and `ColAdd` = the list «+ Πρόσθεσε
  στήλη», the fields in groups with a search, which takes the place of the step; look `ui/reportCols.css`, block `repcols`).
  The words of a row, the groups and where a column is on the paper are pure in `model/colRows.ts` (`paperQuery`, `paperCol`,
  `paperColAt`: the picture has only cell addresses, so the open column is found by the HEADINGS of its table); which row is
  open is `model/useColsView.ts` (`cv` of the page model), and `ui/Preview.tsx` (`col`, `onCol`) marks the open column and
  opens the column the user presses on the paper. Tests: `test/reports-col-rows.test.ts`, `test/reports-cols-step.test.ts`.
  «Κενός πίνακας» (`ui/build/BlankGrid.tsx`; the grid stays in the left pane, because a table with no headings cannot be found
  on the picture): «− n +» of the rows, the panel «Το κελί που διάλεξες» for the cell the user is in (`useCurCell` in
  `model/useBlankGrid.ts`; the ready values and «Άλλη τιμή…» are `ui/build/ValuePick.tsx`) and «Επικόλληση από Excel» (it leads
  to Ctrl+V: the app may not read the clipboard). Test: `test/reports-blank-step.test.ts`. «Πίνακας με αριθμούς» (the value
  table, `Report.vals`; the old name «Πίνακας τιμών» is gone from every screen text): `ui/values/ValueTableEditor.tsx` = a list
  of rows with ONE open row (the same `cv`), `ValueRow.tsx` (a row says how its number is made and shows the number of the
  day; «Περισσότερα» holds the look of the number, its own day and hour and the tag), `ValueTerms.tsx` («+ Πρόσθεσε»,
  «− Αφαίρεσε», «Μόνο κάποιοι…»), `AtPick.tsx`; the words and the numbers of the rows are pure in `model/valRows.ts`
  (`tableNums` = one `evalTables` call, the code of the export); look `ui/reportVals.css` (block `repvals`). Tests:
  `test/reports-val-rows.test.ts`, `test/reports-val-step.test.ts`.
  The line «Πίνακες της σελίδας», «Η σελίδα» and «Πού βγαίνει» (step F, plan sections 4.5 and 4.6): on a form with two or
  more tables `ui/TablesLine.tsx` shows under the steps (a button per table, «+ Πίνακας», «+ Πίνακας με αριθμούς», «Όλοι με
  μια ματιά») and the steps «Ποιους αφορά», «Ποιοι μπαίνουν» and «Στήλες» speak about the table the user chose there; its
  words and the actions on a table are `model/pageTables.ts` (`lineShown`, `tableChips`, `glanceRows`, `tablesNow`,
  `openTab`, `tableActions`: a new table opens on «Ποιους αφορά», where its kind is chosen). «Η σελίδα» of a form the app
  makes is a list of rows that each say their value and ONE is open (`ui/build/PageRows.tsx`: «Τίτλος της σελίδας», «Πάνω
  στη σελίδα», «Υπογραφές», «Χαρτί», «Κι άλλος πίνακας στην ίδια σελίδα», «Πού κάθεται κάθε πίνακας» = the `BandsPanel`,
  and «Περισσότερες επιλογές»); the choices of ONE table (its title, own day, size and place, no headings, «Σβήσε τον
  πίνακα») stay under its columns in «Στήλες» (`tableFoot` in `ui/build/BuilderTables.tsx`). «Πού βγαίνει»
  (`ui/steps/StepOut.tsx`): the name, the four places as large choices, «Ένα χαρτί ή πολλά» and «Περισσότερες επιλογές».
  The words of both steps are pure in `model/pageRows.ts`; look `ui/reportRows.css` (blocks `reptabs`, `reprows`,
  `repout`). Tests: `test/reports-tables-line.test.ts`, `test/reports-page-step.test.ts`, `test/reports-out-step.test.ts`.
  A form on a file of the user (step G, plan section 4.8): «Πού γράφει» (`ui/map/Mapping.tsx` with `part` 'cols') says how
  many columns the app read and shows a column of the file as one row with ONE open row (`ui/map/ColMap.tsx`, the same `cv`
  and the block `repcols`); a column the app could not read says «Θέλει απάντηση» until the user picks an item or «Μένει
  κενή» (a hint of this visit only, `useMapAsks`: it is never saved and never closes the save). The words of the rows, of the
  sentence above them and of the bottom bar are pure in `model/mapRows.ts` (`mapRows`, `readSay`, `mapFoot`, `cellsSay`,
  `openHeads`, `mapSay`, `sheetLetter`, `colAt`). `ui/map/MapCells.tsx` = «Στοιχεία σε κελιά έξω από τον πίνακα»; a form with
  one table has «Κι άλλος πίνακας στο ίδιο φύλλο», and the kind of a table 2, 3… is chosen on «Ποιους αφορά». The paper pane
  (`ui/PagePreview.tsx`) has the two tabs «Το χαρτί με στοιχεία» / «Το άδειο πρότυπο», marks the heading of the open column
  and opens the column of the cell the user presses (`mapOn`, `mapMarks`, `paperPick`). «Υπογραφές» (`part` 'page') shows
  the signatures, with the header and «Θέσεις στο χαρτί…» in «Περισσότερες επιλογές». Look `ui/reportMap.css` (block
  `repmap`). Tests: `test/reports-map-rows.test.ts`, `test/reports-map-step.test.ts`.
  The «Χάρτης…» screens (step H, plan section 6; Michael 6/12: whole window and small fits): both dialogs take the whole
  window (`Dialog` `size="full"`, class `ui-dialog--full` in `shared/ui/Dialog.css`; the height of the picture is one rule
  in legacy.css next to `.rep-pv`, which wins over the features layer), their bar at the bottom is
  `features/cell-map/ui/MapFoot.tsx` (`MapFoot`, `footSay`: one sentence that says what is missing before «Αποθήκευση
  και χρήση», else that the map is complete; the two saves) and the open items of the summaries have the mark «Θέλει
  απάντηση». Test: `test/cell-map-foot.test.ts`.
  «Υπηρεσίες» is `pages/guard/` (seats, check,
  «Ποιος κάνει τι», exceptions, «Κανόνες», permanent person, limit column, real previews); `screens/guard.ts`,
  `whodoes.ts`, `skips.ts`, `outsPlan.ts` only re-export it.
- Sim fixes round 3, PR6 (Michael 7/12; no output change except P-227 and P-186): «Να αναιρεθεί;» (P-203) = `renderer/app/undoAsk.ts` (`undoQuestion`: an action older than 10 minutes or of another day asks; pure) + `useUndoAsk.tsx` (the dialog; the top bar button and Ctrl+Z call it, the «Αναίρεση» of a toast has an id and never asks). Old signatures and headers of own Έντυπα (P-214): a new form gets `hdId` = `FOLLOW_DEFAULT` («follow the ★ header of Έντυπα», `core/forms/docHead.ts`; `headFor`, `headPickOf`, `staleOf`, `resetStale` and `cleanHeadSettings` know it; a missing `hdId` stays «Όπως σήμερα» so old forms keep their output; an older version reads it as an unknown id = the ★ of the document, or «Όπως σήμερα» after a settings save) (`firstReport` in `pages/reports/model/pageState.ts`); `pages/reports/model/staleOwn.ts` (`staleOf`, `staleForms`, `resetStale`, `staleAskText`) gives the marks «παλιά υπογραφή» / «παλιά επικεφαλίδα» in `ui/ListMine.tsx` and the button «Βάλε σε όλα τα τωρινά (N)» (`staleReset` in `useReportsList.ts` = ONE `setSettings`, one undo; question `staleDialog` in `ui/ListDialogs.tsx`). Tests: `test/undo-ask.test.ts`, `test/reports-stale-own.test.ts`.
- Εξοδούχοι: other rooms this weekend, clear warnings (PR 2.21, Michael 15/12; P-098 P-233 P-067 P-099 P-126 P-155 P-253 d P-259 b P-265 g; no paper change): «Άλλοι θάλαμοι αυτό το ΣΚ…» (`pages/outs/ui/OutRoomsDialog.tsx`, `model/roomsDraft.ts`) runs ONE command `setOutRooms` (`core/commands/handlers/outRooms.ts`, one undo) that writes the optional field `DayPlan.rooms` of `state.dayPlan` (kv «dayPlan»; no new key; `setDayPlan` keeps it; an older version ignores it); `core/outs/dayRooms.ts` `outRoomsDay` (the day's rooms, else the rule; an empty rule = no rule) is read by the screen, `outsChecks` (`core/forms/preflight.ts`) and `autoOut.ts`. The room filter is a chip per room (`OutsFilters.tsx`); the open «Ποιοι γυρίζουν» list scrolls inside 220 px (`outs.css`). Words and rules, pure in `model/outsPress.ts`: `buttonWarn` (each ⚠ has `data-tip` + `aria-label`), `pressNotes` (ΔΝ without the right / with a duty tomorrow shows on the row at the press; `useOutsChoice.ts` `dnDuty`), `canLeft` (the banner of `OutsNext.tsx` counts again after a save), `leftOutText` (a past day names who a seat left out). Q6 (P-155 a): `set`, `makeAllCan` and `makeByRooms` put the remark «Βγαίνει ΩΩ:ΛΛ (τέλος υπηρεσίας)» (`endRemark`, `withEndNotes`; the paper prints his remark as before). The toast names «οι Εξοδούχοι» (`OutsDock.tsx`). Tests: `test/pr221-*.test.ts`.
- ΕΣΣΟ, Πόστα, Ρόλοι and Θέσεις στελεχών as lists (PF.2, Michael 15/12; no paper change): `ListId` `essos` / `posts` / `roles` / `cadreRoles` (additive keys of `Settings.lists`; an older version ignores them; no base items). `core/people/fieldLists.ts` (`heldValues`, `derivedRows`, `fieldOptions`, `essoOptions`, `withCurrent`): the values the people already have are offered as list items AT READ TIME (one per `itemKey`, never written into people or settings); «Απόκρυψη» of one only adds its key to `lists[id].hide`. Forms (`PersonFields`, `UnitFields`, quick add, `CadreDialog`) use `ChoiceField` with these options; the «Νέα ΕΣΣΟ…» wizard keeps its season + year pickers. Test: `test/pf2-lists.test.ts`.
- «Μητρώο όπλων» «Ανά τύπο» (PR 2.33, Michael Q13 = A, M-16; screen only, no paper change): the tab is a two-pane view in `renderer/pages/weapons/ui/registry/WeaponRegister.tsx` (the search, filters, bulk bar, print and Excel of `RegistryTop` / `RegistryTools`
  stay). The frame is the reusable `TypeSplit<R>` (`renderer/widgets/registry-kit/ui/TypeSplit.tsx` + `typeSplit.css`: list of types at the left, folding groups at the right, side `panel` node; draws only the rows of OPEN groups, `limit` each, then «Δείξε κι άλλα»;
  panel = 3rd column from 1360 px, a drawer below); PR 2.34 (Οχήματα) uses it. Pure numbers and rack groups: `pages/weapons/model/typeRegister.ts` (`typeStats`, `typeNote`, `rackGroups`, `drawnRows`), state `useTypeRegister.ts` (`CHUNK` 60), row `ui/registry/WeaponLine.tsx`.
  The side panel is the old `AssetCard` (`inPanel`) with the buttons «Χρέωσε σε…», «Ξεχρέωσε» (`AssignDialog` `free`: opens on «Κανείς (αχρέωτο)»), «Για επισκευή…»; the same commands, one undo. Tests: `test/pr233-*.test.ts`.
- Module-level state is set only through `src/core/ambient.ts` (enforced by the architecture test).
- A page keeps markup in `ui/`, state, view logic (`model/view.ts`, with a test) and actions in `model/`, public API
  in `index.ts`. A lazy page's chunk is named after its folder (`vite.config.mjs`).
- Golden outputs are generated by `bench/golden-*.ts`; screen snapshots live in `test/__snapshots__/screens/`.

## Workflow
- Version 1 (Michael 8/12): the `rewrite` branch was merged into `main`; `rewrite` is retired. All PRs target `main`:
  small, one concern each, rebased on latest `main`, from a work branch (never push to `main` directly).
- A PR may be merged into `main` automatically only when every net passes: `npm test` (golden hashes and screen
  snapshots identical, unless the approved feature changes them), typecheck, build, and for UI/structure PRs `bench:ui` not slower.
- Releases are built by CI (`paketo.yml`) from main. Never build or attach zip/exe/deb packages.
- Ownership: CSS, tokens, themes, look and markup of a screen = UI work, and only AFTER that screen's structural PR.
  `core/`, `main/`, `preload/`, store, IPC, build config = architecture. Shared UI primitives: architecture splits
  them with the same API, then their look is UI work. Print window: markup = UI, pagination = architecture.

## Working with Claude Code on Michael's PC (Michael 8/12, moved from the cloud project)
- Start of a session: if `docs/handover/START-HERE.md` exists, read it first. `docs/handover/` is local only (in
  `.gitignore`: the repo is public). The plan of the work that is left is `docs/handover/REMAINING-PLAN.md`.
- Memory: the project memory of the cloud project is in `docs/handover/memory/` (`MEMORY.md` = the index; read it, then
  the topic file before work on that topic). Write each new decision of Michael, PR number and open question to
  `docs/handover/decisions.md` in the same session (date, his words, what it changes). Never commit `docs/handover/`,
  and never put real data of the unit (names, ΑΣΜ, phones, files from `data/` or `samples-private/`) in a commit or a PR.
- Models: a plan, a design, a review and any work on the duty calculator, ΗΚΑΙ, Έντυπα, print, multi-file features or
  proposals = Opus; building an approved plan or a small clear-cut fix = Sonnet 5.5 (`/model`). Never Fable.
  A new feature: plan (+ mockup) first, build only after Michael approves it.
- Merge your own PR into `main` when typecheck, test and build pass on CI (`elegxos`), then tell Michael in one line.
  Never merge with a red check. An output (Excel, Word, print) changes only in a feature Michael asked for (rule 1).
- Almost nothing is tested on real Win7, real Excel or a real printer: say so in a report; never claim "works on Win7".
- Permissions: `.claude/settings.json` allows the checks and git work, asks before a push, a PR, a merge or a golden or
  architecture baseline update, and denies `package:*`, force pushes, a push to `main` and reading `data/`.

## Repository rules
- WHEN a PR changes what a screen shows first, its tabs or which dialogs open -> DO update `bench/ui/run.mjs` and
  `bench/ui/styles-walk.mjs` in the same PR and check every state is still reached (else it silently stops being
  measured).
- WHEN a PR moves, renames or creates a file or folder this file names -> DO update this file in the same PR.

## Replies to Michael
Michael's rule (25/11), verbatim: "Before you write any direct response to me, ensure it is written in ASD-STE100
Simplified Technical English, do not use techno-babble of any kind, do not physicalize things, always use the
simplest turn of phrase, no need for synonymous phrases for variety, and use active voice."
- Reply in English, even when Michael writes Greek (Michael 25/11): plain words, outcome first. Everything the app,
  Excel and Word show stays Greek.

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
