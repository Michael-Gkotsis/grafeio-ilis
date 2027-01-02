// Signatures and moves on the sheets of a form.
//
// Purpose: `sigsOf` (which signatures a form gets), `signSheets` (signatures, letters and moves on every sheet),
//   `signMade` (the same for the Excel files the app makes itself) and the private `restyle`.
// Does NOT: fill a form; it only works on the finished sheets.
// Owner layer: main (architecture), `shared/forms`: the engine that FILLS the Excel forms of the Ίλη from the state of
//   the app. It is not `features/forms` (the IPC of the form templates: pick, bind, info) and not `core/forms` (pure
//   rules of layout, signatures and the ΗΔ). Uses the Excel engine `shared/excel/xlsx`; no Electron.
// Why: every form ends with the same step: signatures, the letters of the heading, date on the left and the positions
//   the user dragged (layout.ts). It moved verbatim (Phase 4.9a).
// Covering test: test/sigs.test.ts, test/sigs-all-forms.test.ts, test/head-date-swap.test.ts and test/layout.test.ts.
import type { AppState } from '../../../shared/domain';
import { Workbook, colName, type Sheet } from '../excel/xlsx';
import { sigsCustom, sigsFor, sigsSaved, type Sig, type SigForm } from '../../../shared/sigs';
import { SIG_TAG, placeSigs } from '../../sigs';
import { formPart, xlLook, type XlPart } from '../../../shared/xlLook';
import { applyMoves, blockOf, swapHeadDate } from '../../layout';
import type { Block, LayoutForm, LayoutSheet, Moves } from '../../../shared/layout';
import type { SheetPart, MadeMark } from './types';
import { hkDate, type ISODate } from '../../../core/lib/dates';
import { headFor } from '../../../core/forms/docHead';
import { applyHead, headBlocks, type HeadDone } from './headWrite';
import { spanHead } from '../../layoutSpan';
import type { FontSpec } from '../../textfit';

/**
 * The signatures of a form: those given at the moment it is made (`over`), else the user's own from the Settings;
 * without either, the ones the form has itself stay (`sigs` is null). `def`: for the cell {ΥΠΟΓΡΑΦΕΣ} of a template of
 * the user, when nothing was changed.
 * @decision Michael 20/10: signatures per form.
 */
export function sigsOf(s: AppState, form: SigForm, over?: Sig[] | null): { sigs: Sig[] | null; def: Sig[] } {
  const def = sigsFor(s.settings, sigsSaved(s.settings, form));
  return { sigs: over ? sigsFor(s.settings, over) : sigsCustom(s.settings, form) ? def : null, def };
}

/** After `swapHeadDate` moved the header to the right: it takes the width of its text, left of its place, not into the date. */
function spanHeadBlock(ws: Sheet, blocks: Block[], font: FontSpec): void {
  const h = blocks.find((b) => b.id === 'head'),
    d = blocks.find((b) => b.id === 'date');
  if (!h) return;
  const floor = d && d.c2 < h.c1 && d.r1 <= h.r2 && h.r1 <= d.r2 ? d.c2 + 1 : 1;
  h.c1 = spanHead(ws, h, floor, font);
}

/**
 * Signatures on every sheet, and then whatever the user moved on the paper (heading, date, signatures: layout.ts).
 * Returns the layout of every sheet (the blocks and where they are now).
 */
export async function signSheets(
  wb: Workbook,
  sheets: SheetPart[],
  s: AppState,
  form: SigForm,
  over: Sig[] | null | undefined,
  warnings: string[],
  moves?: (key: string) => Moves | undefined,
): Promise<LayoutSheet[]> {
  const g = sigsOf(s, form, over);
  const out: LayoutSheet[] = [];
  const mv =
    moves || ((key: string) => (form === 'reports' ? undefined : s.settings.layout?.[form as LayoutForm]?.[key]));
  const L = xlLook(s.settings);
  const hdr = formPart(L, 'hdr'),
    sig = formPart(L, 'sig');
  for (const x of sheets) {
    const mine = x.sigs ?? g;
    const sg = await placeSigs(wb, x.ws, mine.sigs, mine.def, warnings, {
      tagOnly: x.tagOnly,
      after: x.after,
      names: x.names,
    });
    const blocks = [...x.more.filter((b): b is Block => !!b), ...sg];
    // letters of the heading and of the signatures (Settings > Γράμματα Excel), before they are moved
    for (const b of blocks) {
      if (x.designed && b.id === 'head') continue;
      const o = b.id === 'head' ? hdr : /^s\d/.test(b.id) ? sig : null;
      if (o) await restyle(wb, x.ws, b, o);
    }
    // date on the left and heading on the right (unless hdLeft); the positions the user dragged count AFTER, from the
    // new place (Michael, 29/10 22:04: the ΗΚΑΙ keeps the heading on the left)
    const sw =
      s.settings.hdLeft || form === 'hkai' || form === 'personCard' || form === 'roomPlans' || form === 'weaponPlans' || form === 'campPlan' || x.designed
        ? blocks
        : await swapHeadDate(wb, x.ws, blocks);
    if (x.spanHead && sw !== blocks) spanHeadBlock(x.ws, sw, { name: L.font, sz: hdr?.sz ?? 10, b: hdr?.b ?? true });
    out.push({ key: x.key, sheet: x.ws.name, blocks: applyMoves(wb, x.ws, sw, mv(x.key)) });
  }
  return out;
}

/**
 * The Excel files the app makes itself (excel.ts: Έλεγχος υπηρεσιών, Δυναμολόγιο, Στελέχη, Οπλισμός) like all forms:
 * the signatures of their list one empty row under each sheet, over its whole width, and then whatever the user moved
 * (heading, date, title, signatures). Without signatures and moves the sheet stays as it was. `headId`: a designed
 * header for this time only (else the document's default); `date`: the date of the document for the «τόπος και
 * ημερομηνία» item when the sheet has no date yet.
 * @decision Michael 22/10: the made Excel files get signatures and moves like the forms.
 */
export async function signMade(
  data: Buffer,
  s: AppState,
  form: SigForm,
  marks: MadeMark[],
  over?: Sig[] | null,
  headId?: string | null,
  date?: ISODate,
): Promise<{ data: Buffer; warnings: string[]; layout: LayoutSheet[] }> {
  const wb = await Workbook.open(data);
  wb.widen = !marks.some((m) => m.fixed);
  const warnings: string[] = [];
  const g = sigsOf(s, form, over);
  const list = g.sigs ?? g.def;
  const L = xlLook(s.settings);
  const st = list.length ? await wb.style({ font: L.font, sz: L.sz, b: true, h: 'center', v: 'center' }) : 0;
  const parts: SheetPart[] = [];
  const hd = headFor(s.settings, form, headId);
  for (const m0 of marks) {
    if (!wb.hasSheet(m0.sheet)) continue;
    const ws = await wb.sheet(m0.sheet);
    let m = m0;
    let hdone: HeadDone | null = null;
    if (hd) {
      const dateText =
        (m0.date[0] && ws.get(m0.date[0])) ||
        (date ? (s.settings.place ? s.settings.place + ', ' : '') + hkDate(date) : '');
      const r = await applyHead(wb, ws, s, hd, {
        cols: m0.cols,
        old: m0.head,
        dates: m0.date,
        dateText,
        fit: form === 'hd',
        day: date,
      });
      hdone = r;
      m = {
        ...m0,
        head: r.head,
        date: r.date,
        title: m0.title.map((t) => t.replace(/\d+$/, (n) => String(r.shift(+n)))),
        foot: r.shift(m0.foot),
      };
      if (m0.repeat) wb.setPrintTitles(m0.sheet, r.shift(m0.repeat), r.shift(m0.repeat), true);
    }
    if (list.length) {
      const r = m.foot + 2;
      ws.set('A' + r, SIG_TAG).setStyle('A' + r, st);
      if (m.cols > 1) {
        for (let c = 2; c <= m.cols; c++) ws.setStyle(colName(c) + r, st);
        ws.addMerge('A' + r + ':' + colName(m.cols) + r);
      }
    }
    const top = hdone ? headBlocks(wb, ws, hdone) : [blockOf(ws, 'head', m.head), blockOf(ws, 'date', m.date)];
    parts.push({ ws, key: m.key, tagOnly: true, designed: !!hd, more: [...top, blockOf(ws, 'title', m.title)] });
  }
  const layout = await signSheets(wb, parts, s, form, over, warnings);
  for (const p of parts) p.ws.markAll();
  return { data: await wb.save({ lowerOrd: true }), warnings, layout };
}

/**
 * Only the designed header, without signatures (the Ημερήσια Διαταγή for print: the signatures are already on the
 * page). `headId`: a header for this time only (else the document's default, Settings › Επικεφαλίδες εγγράφων).
 */
export async function designMade(
  data: Buffer,
  s: AppState,
  form: SigForm,
  marks: MadeMark[],
  headId: string | null | undefined,
  dateText: string,
  day?: ISODate,
): Promise<Buffer> {
  const hd = headFor(s.settings, form, headId);
  if (!hd) return data;
  const wb = await Workbook.open(data);
  for (const m of marks)
    if (wb.hasSheet(m.sheet))
      await applyHead(wb, await wb.sheet(m.sheet), s, hd, {
        cols: m.cols,
        old: m.head,
        dates: m.date,
        dateText,
        fit: form === 'hd',
        day,
      });
  return wb.save({ lowerOrd: true });
}

/**
 * The text cells of a piece with another size, bold, italic or underline; in texts with formatting per run the size of
 * the runs changes too.
 */
export async function restyle(wb: Workbook, ws: Sheet, b: Block, o: XlPart) {
  for (let r = b.r1; r <= b.r2; r++)
    for (let c = b.c1; c <= b.c2; c++) {
      const ref = colName(c) + r;
      const x = ws.raw(ref);
      if (!x) continue;
      ws.setStyle(ref, await wb.partStyle(x.s, o));
      if (o.sz && x.inner.includes('<r>')) ws.sizeRuns(ref, o.sz);
    }
}
