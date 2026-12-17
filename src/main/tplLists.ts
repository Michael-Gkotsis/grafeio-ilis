// biome-ignore-all format: dense table-style code, kept line for line as in main (reformatted it breaks the size limits of rule 6; a later PR splits it)
// The main side of the lists of ANOTHER unit (phase 3b): a service list, the outs and leaves side by side, people in rooms with VLOOKUP.
// Purpose: `listsFill` fills the unit's file (ΦΡΟΥΡΑ or Εξοδούχοι) when a mapping is saved for it (null = the old way, `fillFroura` /
//   `fillOuts`); `listModelOf` and `draftState` / `listTry` feed the dialog «Αντιστοίχιση…» (read only).
// Does NOT: decide what a list means (core/excel-in/unitLists.ts does). Every write goes through `safeWrite` (a formula, a label
//   or the child of a merge is never touched), comes out in capitals, and no sheet or explanation text is added.
// Owner layer: main (architecture).
// Why: ported from main (src/main/tplLists.ts, #371).
// Covering test: test/unit-lists.test.ts.
import { Workbook } from './xlsx';
import { modelOfBuffer } from './bookModel';
import { safeWrite, type PlannedWrite, type WriteReport } from './safeWrite';
import { listsLexicon, type Lexicon } from '../core/excel-in/lexicon';
import { postsOf } from '../core/duty/posts';
import { seatMap, activePeople } from '../core/duty/indexes';
import { outsAndStay } from '../core/outs/outsStay';
import { withAutoOuts } from '../core/outs/autoOut';
import { formatOf, frontTexts } from '../core/excel-in/backForm';
import { sigsCustom, sigsFor, sigsSaved, type Sig } from '../core/forms/sigs';
import { profilesOf, type ListProfile, type ProfileKind, type TplProfile } from '../core/model/tplStore';
import { readMultiBlock } from '../core/excel-in/listMultiValue';
import { blockRows } from '../core/excel-in/listMultiRows';
import { STATE_FILE_WORD, STATE_TARGETS, fixCols, headRowsOf, headTexts, hiddenBlockKeys, stateWho, detectOuts, detectRooms, detectSvc, matchSvc, oursKey, outsRowsOf, planOuts, planRooms, planSvc, planTitle, svcKeyOf, svcTargets, type OutsSheet, type RoomPlan, type SvcMatch, type SvcPlan, type SvcSheet, type SvcTarget } from '../core/excel-in/unitLists';
import type { SheetModel } from '../core/excel-in/sheetModel';
import type { AppState } from '../core/model/state';
import type { Post } from '../core/model/duty';
import type { ISODate } from '../core/lib/dates';
import { fullName } from '../core/model/person';
import { rankTxt } from '../core/people/ranks';
import { apply } from '../core/commands';
import { listProfileFrom, outsView, svcView, type ListForm, type ListModel, type ListReq, type ListTryRes } from '../core/excel-in/listMap';
import { xlsxBuffer } from './tplAdapt';
import { restructureSvc, type AddSvc } from './formEdit';
import { fitBlocks } from './tplFit';

export interface ListsOut { data: Buffer; warnings: string[]; sheet: string; report: ListsReport }
export interface ListsReport { written: number; refused: { ref: string; reason: string }[]; unplaced: string[]; cleared: number; rooms: RoomPlan[]; placed: number; lines: { label: string; text: string }[] }
const lexFor = (s: AppState) => listsLexicon(s.settings.lists);   // one per lists object: an export asks 2-3 times

const svcDetect = (sh: SheetModel, lst: ListProfile, lex: Lexicon): SvcSheet | null => {
  const fc = fixCols(sh, 'services', lst).cols;                // a column the user chose that moved: found again from its heading
  const svcCols = fc ? Object.fromEntries(Object.entries(fc).filter(([k]) => !k.includes('.'))) : undefined;
  return detectSvc(sh, { lex, ...(svcCols && Object.keys(svcCols).length ? { cols: svcCols } : {}) });
};
/** The sheet of the mapping inside this file: the one with the same name, else the one that has at least half of the post words of the mapping. */
export function profileSheet(sheets: SheetModel[], p: TplProfile, kind: 'services' | 'outs', s: AppState): { sheet: SheetModel; det: SvcSheet | OutsSheet; warnings: string[] } | null {
  const lex = lexFor(s); const lst = p.lst; if (!lst) return null;
  const det = (sh: SheetModel) => {
    if (kind === 'services') return svcDetect(sh, lst, lex);
    const fc = fixCols(sh, 'outs', lst).cols; const outsCols = fc ? Object.fromEntries(Object.entries(fc).filter(([k]) => k.includes('.'))) : undefined;
    return detectOuts(sh, outsCols && Object.keys(outsCols).length ? { cols: outsCols } : {});
  };
  const warnOf = (sh: SheetModel) => fixCols(sh, kind, lst).warnings;
  const same = sheets.find(x => x.name === lst.sheet); const d0 = same ? det(same) : null;
  if (same && d0) return { sheet: same, det: d0, warnings: warnOf(same) };
  const saved = new Set(Object.keys(lst.posts || {}).map(k => k.slice(0, k.lastIndexOf('#'))));
  for (const sh of sheets) {
    const d = det(sh); if (!d) continue;
    if (kind === 'outs') return { sheet: sh, det: d, warnings: warnOf(sh) };
    const have = new Set((d as SvcSheet).blocks.map(b => b.key)); const hit = [...saved].filter(k => have.has(k)).length;
    if (saved.size && hit / saved.size >= 0.5) return { sheet: sh, det: d, warnings: warnOf(sh) };
  }
  // the sheet was renamed and there are no user choices to compare: the first sheet that has a service list
  if (kind === 'services') for (const sh of sheets) { const d = det(sh); if (d) return { sheet: sh, det: d, warnings: warnOf(sh) }; }
  return null;
}
/** The saved profiles of a kind that have a list mapping. */
export function pickProfile(s: AppState, kind: ProfileKind): TplProfile[] { return profilesOf(s.settings).filter(p => p.kind === kind && p.lst); }

function sigPlan(sh: SheetModel, s: AppState, d: ISODate, form: 'froura' | 'outs', given: Sig[] | null | undefined, warnings: string[]): PlannedWrite[] {
  const sigsIn = given ?? (sigsCustom(s.settings, form) ? sigsSaved(s.settings, form) : null);
  const sigs = sigsIn ? sigsFor(s.settings, sigsIn) : [];
  if (!sigs.some(x => x.name)) return [];
  const fp = frontTexts(sh, { unit: '', place: '', d, fmt: formatOf(undefined).date, sigs });
  for (const x of sigs) if (x.name && x.title && !fp.sigsDone.includes(x.title)) warnings.push('Η υπογραφή «' + [x.art, x.title].filter(Boolean).join(' ') + '» δεν βρέθηκε στη λίστα (ή δεν έχει γραμμή για το όνομα): το όνομα δεν γράφτηκε');
  // only the signature name lines (not the title or the place: the list handles those itself)
  return fp.writes.filter(w => typeof w.value === 'string' && sigs.some(x => x.name && w.value === (x.name || '').toUpperCase())).map(w => ({ sheet: w.sheet, r: w.r, c: w.c, value: w.value, exact: true, over: w.over }));
}
const reportOf = (rep: WriteReport) => rep.refused.map(x => ({ ref: x.sheet + '!' + x.ref, reason: x.reason }));

// ------------------------------------------------------------------ the structure of the form: blocks that go out, duties that come in (formEdit.ts)
/** A duty of the app as it goes into the form: its numbers, people per number and hours, after the block `a.after`, with the look of `a.like`. */
export const addOf = (t: SvcTarget, a: { after: string; like: string }): AddSvc => ({ value: t.value, label: t.label, nums: t.groups.length, per: Math.max(1, ...t.groups.map(gp => gp.length)), hours: t.groups.map(gp => (gp[0]?.hours || '').trim()), after: a.after, like: a.like });
interface Shaped { tpl: Buffer; sheets: SheetModel[]; sh: SheetModel; det: SvcSheet; lst: ListProfile; ours: Record<string, string> }
/** The duties to add (a request for something that is no longer there, or already on the form, is dropped, with a warning when it is the app's fault). */
function addsOf(lst: ListProfile, det: SvcSheet, targets: SvcTarget[], warnings: string[], s: AppState, d: ISODate): AddSvc[] {
  const placed = new Set(matchSvc(det, targets, lst).filter(m => (m.sure === 'sure' || m.sure === 'mine') && m.value).flatMap(m => readMultiBlock(m.value)?.states ?? [m.value]));
  const add: AddSvc[] = [];
  for (const a of lst.add || []) {
    if (a.value.startsWith('st:')) {                          // a list of people in a state: one row for each person on that day (at least 2)
      const st = STATE_TARGETS.find(x => x.value === a.value); const word = STATE_FILE_WORD[a.value];
      if (!st || !word) { warnings.push('Η κατάσταση που ζητήθηκε να μπει στο έντυπο δεν υπάρχει: δεν μπήκε.'); continue; }
      if (placed.has(a.value)) continue;
      add.push({ value: a.value, label: word, nums: Math.max(2, stateWho(s, d, a.value).length), per: 1, hours: [], after: a.after, like: a.like, state: true }); continue;
    }
    const t = targets.find(x => x.value === a.value);
    if (!t || t.kept || !t.groups.length) { warnings.push('Η υπηρεσία που ζητήθηκε να μπει στο έντυπο δεν είναι ενεργή στην εφαρμογή: δεν μπήκε.'); continue; }
    if (placed.has(a.value)) continue;                     // it is already in the file (e.g. the form already came out of here)
    add.push(addOf(t, a));
  }
  return add;
}
/** Restructures the copy: the saved keys and the `ours` marks follow the new rows. null = nothing to do, or it was not safe (a warning says why). */
async function shapeSvc(tpl: Buffer, sh: SheetModel, det: SvcSheet, lst: ListProfile, targets: SvcTarget[], ours: Record<string, string>, lex: Lexicon, warnings: string[], s: AppState, d: ISODate, hidden: string[] = []): Promise<Shaped | null> {
  const remove = [...new Set([...Object.entries(lst.show || {}).filter(([, v]) => v === 'remove').map(([k]) => k), ...hidden])].filter(k => det.blocks.some(b => svcKeyOf(b) === k));
  const add = addsOf(lst, det, targets, warnings, s, d);
  // the rows follow the app (only when the user turned it on in «Αντιστοίχιση»): a block with other Numbers × People than the duty is replaced by a block with the shape of the duty
  if (lst.fit === true) fitBlocks(sh, det, lst, targets, s, remove, add, warnings);
  if (!remove.length && !add.length) return null;
  const r = await restructureSvc(tpl, sh, det, { remove, add }, x => svcDetect(x, lst, lex));
  if (!r.ok) { warnings.push(...r.warnings); return null; }
  warnings.push(...r.warnings);
  const posts: Record<string, string> = {}; for (const [k, v] of Object.entries(lst.posts || {})) if (r.keys[k]) posts[r.keys[k]] = v;
  for (const [v, k] of Object.entries(r.added)) posts[k] = v;
  const show: Record<string, 'keep' | 'remove'> = {}; for (const [k, v] of Object.entries(lst.show || {})) if (v === 'keep' && r.keys[k]) show[r.keys[k]] = v;
  const o2: Record<string, string> = {};
  for (const [k, v] of Object.entries(ours)) { const m = /^(.*)\|(\d+):(\d+)$/.exec(k); if (!m || m[1] !== sh.name) { o2[k] = v; continue; } const nr = r.rowMap(Number(m[2])); if (nr != null) o2[oursKey(m[1], nr, Number(m[3]))] = v; }
  return { tpl: r.data, sheets: r.sheets, sh: r.sheet, det: r.det, lst: { ...lst, posts, show }, ours: o2 };
}

// ------------------------------------------------------------------ the fill
/** What to fill: `kind`; `profile` / `sheets` / `dryRun` are for the trial (nothing is saved). */
export interface FillIn { kind: 'services' | 'outs'; sheets?: SheetModel[]; sigs?: Sig[] | null; sheet?: string; profile?: TplProfile | null; dryRun?: boolean }
/** Fills the unit's file with the saved mapping. `null` = no mapping fits this file (the caller uses the old way). */
export async function listsFill(tpl: Buffer, s: AppState, d: ISODate, o: FillIn): Promise<ListsOut | null> {
  const profiles = o.profile ? [o.profile] : pickProfile(s, o.kind);
  if (!profiles.length) return null;
  let sheets = o.sheets ?? await modelOfBuffer(tpl);
  const warnings: string[] = []; const lex = lexFor(s);
  let hit: { p: TplProfile; sh: SheetModel; det: SvcSheet | OutsSheet } | null = null;
  for (const p of profiles) { const f = profileSheet(sheets, p, o.kind, s); if (f) { hit = { p, sh: f.sheet, det: f.det }; warnings.push(...f.warnings); break; } }
  if (!hit) return null;
  const plan: PlannedWrite[] = []; let placed = 0; let cleared = 0; const unplaced: string[] = []; const lines: { label: string; text: string }[] = [];
  let ours = hit.p.ours || {}; let lstE = hit.p.lst; let tplE = tpl;
  if (o.kind === 'services') {
    let det = hit.det as SvcSheet; const posts: Post[] = postsOf(s.settings);
    const targets: SvcTarget[] = svcTargets(s, posts);
    // structure: blocks that are no longer on the form go out, duties that are missing come in (in the copy that comes out); the rows after that are other rows
    // an inactive service without «Να μένει στο έντυπο»: its block leaves here too (computed each time, not written in the profile)
    const hidden = lstE ? hiddenBlockKeys(s, det, lstE, targets) : [];
    if (lstE && (lstE.fit === true || lstE.add?.length || hidden.length || Object.values(lstE.show || {}).includes('remove'))) {
      const sp = await shapeSvc(tpl, hit.sh, det, lstE, targets, ours, lex, warnings, s, d, hidden);
      if (sp) { tplE = sp.tpl; sheets = sp.sheets; hit = { p: hit.p, sh: sp.sh, det: sp.det }; det = sp.det; lstE = sp.lst; ours = sp.ours; }
    }
    // what each block is: the choices of the user, else only what is sure (a Πρόταση or unknown block is not written); «shows but is not filled» = off
    const ms: SvcMatch[] = matchSvc(det, targets, lstE).map(m => (lstE?.show?.[m.labelKey] ? { ...m, value: '', sure: 'ignored' as const } : m.sure === 'sure' || m.sure === 'mine' ? m : { ...m, value: '' }));
    const sp: SvcPlan = planSvc(hit.sh, det, ms, targets, s, d, posts, ours, lex, lstE?.name, lstE?.fit === true, blockRows);
    plan.push(...sp.writes); placed = sp.placed.length; cleared = sp.cleared; unplaced.push(...sp.unplaced.map(x => x.label + ': ' + x.who));
    warnings.push(...sp.warnings);
    for (const x of sp.placed) { const p = seatMap(s).get(x.pid); const b = det.blocks.find(bl => bl.rows.some(rw => rw.r === x.r)); if (p) lines.push({ label: x.block || b?.label || '', text: [rankTxt(p), fullName(p)].join(' ') }); }
    const left = ms.filter(m => !m.value && m.sure !== 'ignored').length;
    if (left) warnings.push(left + ' μπλοκ της λίστας δεν έχουν αντιστοιχιστεί σε υπηρεσία της εφαρμογής (Αντιστοίχιση…) και δεν γράφτηκαν');
    const t = planTitle(hit.sh, det.title, d); if (t.write) plan.push(t.write); if (t.warning) warnings.push(t.warning);
    plan.push(...sigPlan(hit.sh, s, d, 'froura', o.sigs, warnings));
  } else {
    const det = hit.det as OutsSheet; const sa = withAutoOuts(s, d); const { outs } = outsAndStay(sa, d);   // Αυτόματοι εξοδούχοι (core/outs/autoOut.ts)
    const rows = outsRowsOf(sa, d, outs);
    const op = planOuts(hit.sh, det, rows, ours, hit.p.lst?.name);
    plan.push(...op.writes); placed = op.counts.o + op.counts.l; lines.push({ label: 'Εξοδούχοι', text: op.counts.o + ' άτομα' }, { label: 'Αδειούχοι', text: op.counts.l + ' άτομα' }); cleared = op.cleared; unplaced.push(...op.unplaced.map(x => x.who)); warnings.push(...op.warnings);
    const t = planTitle(hit.sh, det.titleRow, d, /^ΚΑΤΑΣΤΑΣΗ ΕΞΟΔΟΥΧΩΝ/, 'ΚΑΤΑΣΤΑΣΗ ΕΞΟΔΟΥΧΩΝ'); if (t.write) plan.push(t.write); if (t.warning) warnings.push(t.warning);
    plan.push(...sigPlan(hit.sh, s, d, 'outs', o.sigs, warnings));
  }
  // the people in rooms of the same file (keys for the formulas of the unit)
  const rooms: RoomPlan[] = [];
  if (o.kind === 'services') for (const rp of pickProfile(s, 'rooms')) {
    for (const det of detectRooms(sheets)) {
      if (rp.lst?.sheets && !rp.lst.sheets.includes(det.sheet)) continue;
      const pl = planRooms(sheets, det, s, { who: rp.lst?.who?.[det.sheet] ?? '', ours: rp.ours }); rooms.push(pl); plan.push(...pl.writes); warnings.push(...pl.warnings);
    }
  }
  const wb = await Workbook.open(tplE); wb.widen = false;
  wb.keepSize = o.kind === 'outs'; // the unit's exit form keeps its letter size: long names wrap, the row grows (P-085 a)
  const rep = await safeWrite(wb, plan, { ours, dryRun: o.dryRun, margin: 0 });
  for (const x of rep.refused) if (x.reason !== 'conflict') warnings.push('Δεν γράφτηκε το ' + x.ref + ' (' + (x.reason === 'label' ? 'έχει δικό σου κείμενο' : x.reason === 'formula' ? 'έχει τύπο' : x.reason === 'merge-child' ? 'είναι μέσα σε ενωμένο κελί' : 'είναι εκτός πίνακα') + ')');
  const data = o.dryRun ? tpl : await wb.save({ lowerOrd: true });
  return { data, warnings: [...new Set(warnings)], sheet: hit.sh.name, report: { written: rep.written.length, refused: reportOf(rep), unplaced, cleared, rooms, placed, lines } };
}

// ------------------------------------------------------------------ the screen «Αντιστοίχιση…»
/** The model of the dialog «Αντιστοίχιση…» for a file (`want` = the sheet the user picked). */
export async function listModelOf(file: string, s: AppState, form: ListForm, want?: string): Promise<{ model: ListModel; sheets: SheetModel[]; buf: Buffer }> {
  const buf = await xlsxBuffer(file); const sheets = await modelOfBuffer(buf);
  const kind = form === 'outs' ? 'outs' as const : 'services' as const; const lex = lexFor(s);
  const prof = pickProfile(s, kind)[0] ?? null;
  const hit = prof ? profileSheet(sheets, prof, kind, s) : null;
  const det = (sh: SheetModel, cols?: Record<string, number>) => (kind === 'services' ? detectSvc(sh, { lex, ...(cols ? { cols } : {}) }) : detectOuts(sh, cols ? { cols } : {}));
  const pickName = want && sheets.some(x => x.name === want) ? want : hit?.sheet.name ?? sheets.find(x => det(x))?.name ?? sheets[0]?.name ?? '';
  const sh = sheets.find(x => x.name === pickName);
  const own = prof?.lst && hit?.sheet.name === pickName ? prof.lst : null;
  const d = sh ? det(sh, sh && own ? fixCols(sh, kind, own).cols : undefined) : null;
  const rp = pickProfile(s, 'rooms')[0];
  const model: ListModel = {
    ok: true, form, kind, file, sheets: sheets.map(x => x.name), sheet: pickName, found: !!d, profileId: prof?.id ?? null,
    rooms: detectRooms(sheets).map(r => ({ sheet: r.sheet, keys: r.rows.length, table: r.table.sheet, tableRows: Math.max(0, r.table.last - r.table.first + 1), who: rp?.lst?.who?.[r.sheet] ?? '', saved: !!rp?.lst?.sheets?.includes(r.sheet) })),
    subs: [...new Set(activePeople(s).map(p => (p.sub || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'el'))
  };
  if (own?.name) model.name = own.name;
  if (own?.fit === true) model.fit = true;
  if (sh && d) model.headTexts = headTexts(sh, headRowsOf(sh, kind));
  if (d && kind === 'services') model.svc = svcView(d as SvcSheet, svcTargets(s, postsOf(s.settings)), own);
  if (d && kind === 'outs') model.outs = outsView(d as OutsSheet);
  return { model, sheets, buf };
}
/** The trial: the profile from the choices (with the new services the user asked for) and a fill on a copy in memory with today's data. */
export function draftState(s: AppState, form: ListForm, sheet: string, req: ListReq): { state: AppState; profile: TplProfile } {
  const kind = form === 'outs' ? 'outs' as const : 'services' as const;
  const prev = pickProfile(s, kind)[0] ?? null;
  const ctx = { today: '2000-01-01', newId: () => 'x' };
  const cols = Object.fromEntries(Object.entries(req.cols).filter(([_k, v]) => typeof v === 'number' && v >= 0));
  const prof = listProfileFrom(kind, { prev, sheet, posts: req.posts, cols, show: req.show, add: req.add, name: req.name, heads: req.heads, fit: req.fit });
  let st = apply(s, { t: 'adaptTpl', profile: prof, create: req.creates.map(c => ({ k: 'service' as const, name: c.name })), text: 'δοκιμή' }, ctx).state;
  const on = req.rooms.filter(r => r.on);
  if (on.length) st = apply(st, { t: 'adaptTpl', profile: listProfileFrom('rooms', { prev: pickProfile(st, 'rooms')[0] ?? null, sheet: on[0].sheet, rooms: on }), text: 'δοκιμή' }, ctx).state;
  const saved = pickProfile(st, kind)[0]; if (!saved) throw new Error('Η αντιστοίχιση δεν αποθηκεύεται (λάθος μορφή)');
  return { state: st, profile: saved };
}
/** The trial fill with today's data: what would be written, kept, refused. Nothing is saved. */
export async function listTry(sheets: SheetModel[], buf: Buffer, s: AppState, d: ISODate, form: ListForm, sheet: string, req: ListReq): Promise<ListTryRes> {
  const { state, profile } = draftState(s, form, sheet, req);
  const out = await listsFill(buf, state, d, { kind: form === 'outs' ? 'outs' : 'services', sheets, profile, dryRun: true });
  if (!out) return { placed: 0, written: 0, kept: 0, cleared: 0, refused: [], unplaced: [], warnings: ['Η αντιστοίχιση δεν ταιριάζει με το φύλλο.'], lines: [], rooms: [] };
  const r = out.report;
  return {
    placed: r.placed, written: r.written, kept: r.refused.length, cleared: r.cleared, refused: r.refused.map(x => ({ ref: x.ref, why: x.reason })), unplaced: r.unplaced, warnings: out.warnings, lines: r.lines,
    rooms: r.rooms.map(x => ({ sheet: '', keys: x.keys.length, unplaced: x.unplaced.length, checked: x.cross.checked, matched: x.cross.matched, unevaluated: x.cross.unevaluated, mismatches: x.cross.mismatches }))
  };
}
