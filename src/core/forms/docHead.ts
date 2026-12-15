// Document headers (Michael, 13/11): many named headers, designed in Ρυθμίσεις (three boxes: Αριστερά, Μέση, Δεξιά, with
//   text lines, pictures, place and date). Each document has as many available as you want and one default.
//
// Purpose: the presets, the list and the use per document, add/copy/rename/remove, the checks of what comes from the
//   database or the screen, and the «Επικεφαλίδα:» picker of the moment of export.
// Does NOT: write a header into Excel, Word or the print (main/headWrite.ts, hdDocx.ts, print) or lay it out on a sheet
//   (headLayout.ts).
// Owner layer: core/forms (pure: no fs, no Electron, no React); imports core/model.
// Why: «Όπως σήμερα» (TODAY) is never saved: it is the code the documents had before, and it cannot change or be
//   removed. A header equal to it writes exactly as before (`headFor` returns null).
// Covering test: test/doc-head.test.ts, test/head-pick.test.ts.
import type { DocHead, HeadAl, HeadItem, HeadUse, HeadZones } from '../model/docHead';
import type { SigForm } from '../model/documents';
import type { Settings } from '../model/settings';
import { SIG_FORMS } from './sigs';

export type { DocHead, HeadAl, HeadItem, HeadUse, HeadZones } from '../model/docHead';

/** The id of «Όπως σήμερα». */
export const TODAY = 'today';
/**
 * The stored `Report.hdId` that means «follow the default (★) header of «Έντυπα»»: the form takes whatever the ★ is when it is
 * made, so a later change of the ★ reaches it (P-214). A missing `hdId` is NOT this value: it stays «Όπως σήμερα», so
 * forms saved before keep their output.
 * Never the id of a real header (`newHeadId` makes «h…»). An older version reads it as an unknown id (see `headFor`).
 */
export const FOLLOW_DEFAULT = 'default';
export const TODAY_NAME = 'Όπως σήμερα';
export const ZONE_NAMES = ['Αριστερά', 'Μέση', 'Δεξιά'] as const;
/** Picture height, centimetres. */
export const IMG_H = { min: 0.5, max: 6, def: 2 };
/** Text sizes offered, points. */
export const TEXT_SZ = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24];
/** Most headers. */
export const HEAD_MAX = 30;
const NAME_MAX = 60;
const TEXT_MAX = 200;
const ITEMS_MAX = 12;

type Heads = Pick<Settings, 'heads'>;
type Unit = Pick<Settings, 'unit' | 'hdLeft'>;
type WithUse = Heads & Pick<Settings, 'headUse'>;

/** The ready forms for a new header. */
export type PresetId = 'today' | 'imgLeft' | 'imgMid' | 'empty';
export const PRESETS: { id: PresetId; name: string; help: string }[] = [
  { id: 'today', name: 'Όπως σήμερα', help: 'Οι 3 γραμμές της μονάδας δεξιά, η ημερομηνία αριστερά.' },
  { id: 'imgLeft', name: 'Εικόνα αριστερά', help: 'Εικόνα και οι 3 γραμμές της μονάδας αριστερά, η ημερομηνία δεξιά.' },
  { id: 'imgMid', name: 'Εικόνα στη μέση', help: 'Εικόνα στη μέση, οι 3 γραμμές δεξιά, η ημερομηνία αριστερά.' },
  { id: 'empty', name: 'Άδεια', help: 'Τίποτα, να τη φτιάξεις εσύ.' },
];
// bold and underlined, like the unit lines in the Excel files
const lines = (st: Pick<Settings, 'unit'>, al: HeadAl): HeadItem[] =>
  st.unit.map((t) => ({ k: 'text', t, al, b: true, u: true }));
const IMG = (al: HeadAl): HeadItem => ({ k: 'img', id: '', h: IMG_H.def, al });

/**
 * The boxes of a preset. The 3 fields of «Κεφαλίδα εντύπων» (settings.unit) become the 3 lines; `hdLeft` (the old
 * layout) brings the header to the left.
 */
export function presetZones(id: PresetId, st: Unit): HeadZones {
  const date: HeadItem = { k: 'date' };
  if (id === 'empty') return [[], [], []];
  if (id === 'today') return st.hdLeft ? [lines(st, 'c'), [], [date]] : [[date], [], lines(st, 'c')];
  if (id === 'imgLeft') return [[IMG('c'), ...lines(st, 'c')], [], [date]];
  return [[date], [IMG('c')], lines(st, 'c')];
}

/**
 * Drag: the item `from` = [box, position] goes to box `to[0]`, before position `to[1]` (as seen before it left).
 * A full box takes nothing.
 */
export function moveItem(z: HeadZones, from: [number, number], to: [number, number]): HeadZones {
  const item = z[from[0]]?.[from[1]];
  if (!item || !z[to[0]]) return z;
  if (from[0] !== to[0] && z[to[0]].length >= ITEMS_MAX) return z;
  const out = z.map((a) => [...a]) as HeadZones;
  out[from[0]].splice(from[1], 1);
  const at = Math.max(0, Math.min(out[to[0]].length, from[0] === to[0] && to[1] > from[1] ? to[1] - 1 : to[1]));
  out[to[0]].splice(at, 0, item);
  return out;
}
export const canAddItem = (z: HeadZones, zone: number) => z[zone].length < ITEMS_MAX;
export const cloneZones = (z: HeadZones): HeadZones => z.map((a) => a.map((x) => ({ ...x }))) as HeadZones;

/** «Όπως σήμερα» as a header. */
export const todayHead = (st: Unit): DocHead => ({ id: TODAY, name: TODAY_NAME, z: presetZones('today', st) });
/** «Όπως σήμερα» first, then the sergeant's own. */
export const headsOf = (st: Heads & Unit): DocHead[] => [todayHead(st), ...(st.heads || [])];
export const headById = (st: Heads & Unit, id: string): DocHead | undefined =>
  id === TODAY ? todayHead(st) : st.heads?.find((h) => h.id === id);
export const headName = (st: Heads, id: string): string =>
  id === TODAY ? TODAY_NAME : (st.heads?.find((h) => h.id === id)?.name ?? TODAY_NAME);

/**
 * Per document: available + default. Missing = only «Όπως σήμερα». What no longer exists is dropped; always at least
 * one, and the default is one of the available.
 */
export function headUseOf(st: WithUse, form: SigForm): HeadUse {
  const u = st.headUse?.[form];
  const known = new Set([TODAY, ...(st.heads || []).map((h) => h.id)]);
  const on = (u?.on || []).filter((id, i, a) => known.has(id) && a.indexOf(id) === i);
  if (!on.length) return { on: [TODAY], def: TODAY };
  return { on, def: on.includes(u!.def) ? u!.def : on[0] };
}
const isDefaultUse = (u: HeadUse) => u.on.length === 1 && u.on[0] === TODAY && u.def === TODAY;
/** The documents that may take the header. */
export const formsUsing = (st: WithUse, id: string): SigForm[] =>
  SIG_FORMS.filter((f) => headUseOf(st, f).on.includes(id));
/** The documents that have the header as default. */
export const formsDefaulting = (st: WithUse, id: string): SigForm[] =>
  SIG_FORMS.filter((f) => headUseOf(st, f).def === id);

// the default use is not saved
function withUse(st: Pick<Settings, 'headUse'>, form: SigForm, u: HeadUse): Settings['headUse'] {
  const all = { ...(st.headUse || {}) };
  if (isDefaultUse(u)) delete all[form];
  else all[form] = u;
  return Object.keys(all).length ? all : undefined;
}
/** Tick: available or not. The last tick stays; if the default goes, the star moves to the first one left. */
export function toggleUse(st: WithUse, form: SigForm, id: string): Settings['headUse'] {
  const u = headUseOf(st, form);
  const order = [TODAY, ...(st.heads || []).map((h) => h.id)];
  const on = u.on.includes(id) ? u.on.filter((x) => x !== id) : order.filter((x) => x === id || u.on.includes(x));
  if (!on.length) return st.headUse;
  return withUse(st, form, { on, def: on.includes(u.def) ? u.def : on[0] });
}
/** Star: the default (only among the available). */
export function setDefault(st: WithUse, form: SigForm, id: string): Settings['headUse'] {
  const u = headUseOf(st, form);
  if (!u.on.includes(id)) return st.headUse;
  return withUse(st, form, { on: u.on, def: id });
}

/**
 * Which header is written into the document: the given one (`headId`, for this time only) or the default of the
 * document.
 * @returns null = the code as it writes today: «Όπως σήμερα», an unknown header, or a design equal to «Όπως σήμερα»
 *   (same result)
 */
export function headFor(st: WithUse & Unit, form: SigForm, headId?: string | null): DocHead | null {
  const id =
    headId && headId !== FOLLOW_DEFAULT && (headId === TODAY || st.heads?.some((h) => h.id === headId))
      ? headId
      : headUseOf(st, form).def;
  const h = id === TODAY ? undefined : st.heads?.find((x) => x.id === id);
  return !h || JSON.stringify(h.z) === JSON.stringify(presetZones('today', st)) ? null : h;
}

/** The «Έντυπα» (by name) that chose this header (`Report.hdId`). */
export const reportsUsing = (st: { reports?: { name: string; hdId?: string }[] }, id: string): string[] =>
  (st.reports || []).filter((r) => r.hdId === id).map((r) => r.name || 'Χωρίς όνομα');

/** A new id «h» + 6 base-36 characters, not in use and not TODAY. */
export function newHeadId(heads: DocHead[] | undefined, rnd: () => number = Math.random): string {
  const have = new Set((heads || []).map((h) => h.id));
  for (;;) {
    const id =
      'h' +
      Math.floor(rnd() * 36 ** 6)
        .toString(36)
        .padStart(6, '0');
    if (!have.has(id) && id !== TODAY) return id;
  }
}
export const cleanName = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
/** A name not in use yet: «Όνομα», «Όνομα (2)»… */
export function freeHeadName(st: Heads, name: string, except?: string): string {
  const base = cleanName(name) || 'Επικεφαλίδα';
  const used = new Set(
    [TODAY_NAME, ...(st.heads || []).filter((h) => h.id !== except).map((h) => h.name)].map((x) => x.toLowerCase()),
  );
  let n = base;
  let i = 1;
  while (used.has(n.toLowerCase())) n = base + ' (' + ++i + ')';
  return n;
}
export function addHead(
  st: Heads & Unit,
  name: string,
  z: HeadZones,
  rnd?: () => number,
): { heads: DocHead[]; id: string } {
  const id = newHeadId(st.heads, rnd);
  return { id, heads: [...(st.heads || []), { id, name: freeHeadName(st, name), z: cloneZones(z) }] };
}
export const copyHead = (st: Heads & Unit, id: string, rnd?: () => number) => {
  const h = headById(st, id)!;
  return addHead(st, h.name + ' (αντίγραφο)', h.z, rnd);
};
export const renameHead = (st: Heads, id: string, name: string): DocHead[] =>
  (st.heads || []).map((h) => (h.id === id ? { ...h, name: freeHeadName(st, name, id) } : h));
export const setZones = (st: Heads, id: string, z: HeadZones): DocHead[] =>
  (st.heads || []).map((h) => (h.id === id ? { ...h, z } : h));
/** Remove: it leaves every document; a document that had it as default goes back to «Όπως σήμερα». */
export function removeHead(st: WithUse, id: string): Pick<Settings, 'heads' | 'headUse'> {
  const heads = (st.heads || []).filter((h) => h.id !== id);
  const headUse = SIG_FORMS.reduce<Settings['headUse']>((acc, f) => {
    const u = st.headUse?.[f];
    if (!u?.on.includes(id)) return acc;
    const on = u.on.filter((x) => x !== id);
    const def = u.def === id ? TODAY : u.def;
    return withUse({ headUse: acc }, f, {
      on: !on.length ? [TODAY] : on.includes(def) ? on : [TODAY, ...on],
      def: !on.length ? TODAY : def,
    });
  }, st.headUse);
  return { heads: heads.length ? heads : undefined, headUse };
}

// checks and clean-up of what comes from the database or the screen
const num = (v: unknown, lo: number, hi: number, d?: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d;
const al = (v: unknown): HeadAl | undefined => (v === 'l' || v === 'c' || v === 'r' ? v : undefined);
const IMG_ID = /^(?:[0-9a-f]{40})?$/;
type Raw = Record<string, unknown>;
const isObj = (x: unknown): x is Raw => !!x && typeof x === 'object';

/** One item from the database or the screen, cleaned; null if it is not an item. */
export function cleanItem(x: unknown): HeadItem | null {
  if (!isObj(x)) return null;
  if (x.k === 'date') return { k: 'date' };
  if (x.k === 'gap') return { k: 'gap' };
  if (x.k === 'text') {
    const o: HeadItem = {
      k: 'text',
      t: typeof x.t === 'string' ? x.t.replace(/[\r\n]+/g, ' ').slice(0, TEXT_MAX) : '',
    };
    const sz = num(x.sz, 6, 48);
    if (sz !== undefined) o.sz = Math.round(sz * 2) / 2;
    if (x.b === true) o.b = true;
    if (x.u === true) o.u = true;
    if (x.i === true) o.i = true;
    const a = al(x.al);
    if (a) o.al = a;
    return o;
  }
  if (x.k === 'img') {
    if (typeof x.id !== 'string' || !IMG_ID.test(x.id)) return null;
    const o: HeadItem = { k: 'img', id: x.id, h: Math.round(num(x.h, IMG_H.min, IMG_H.max, IMG_H.def)! * 10) / 10 };
    const a = al(x.al);
    if (a) o.al = a;
    if (x.side === true) o.side = true;
    if (x.gray === true) o.gray = true;
    return o;
  }
  return null;
}
const zonesFrom = (z: unknown): HeadZones =>
  (Array.isArray(z)
    ? [0, 1, 2].map((k) => (Array.isArray(z[k]) ? z[k].slice(0, ITEMS_MAX).map(cleanItem).filter(Boolean) : []))
    : [[], [], []]) as HeadZones;
/** The saved headers, cleaned: unique ids and names, at most `HEAD_MAX`; undefined when none is left. */
export function cleanHeads(raw: unknown): DocHead[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: DocHead[] = [];
  const ids = new Set<string>([TODAY]);
  const names = new Set<string>([TODAY_NAME.toLowerCase()]);
  for (const h of raw.slice(0, HEAD_MAX)) {
    if (!isObj(h) || typeof h.id !== 'string' || !h.id || h.id.length > 20 || ids.has(h.id)) continue;
    let name = cleanName(String(h.name ?? '')) || 'Επικεφαλίδα';
    const base = name;
    let i = 1;
    while (names.has(name.toLowerCase())) name = base + ' (' + ++i + ')';
    ids.add(h.id);
    names.add(name.toLowerCase());
    out.push({ id: h.id, name, z: zonesFrom(h.z) });
  }
  return out.length ? out : undefined;
}
/** The saved use per document, cleaned against `heads`; the default use is dropped. */
export function cleanHeadUse(raw: unknown, heads: DocHead[] | undefined): Settings['headUse'] {
  if (!isObj(raw)) return undefined;
  const out: NonNullable<Settings['headUse']> = {};
  for (const f of SIG_FORMS) {
    const u = raw[f];
    if (!isObj(u)) continue;
    const on = Array.isArray(u.on) ? u.on.filter((x: unknown): x is string => typeof x === 'string') : [];
    const v = headUseOf({ heads, headUse: { [f]: { on, def: String(u.def ?? '') } } }, f);
    if (!isDefaultUse(v)) out[f] = v;
  }
  return Object.keys(out).length ? out : undefined;
}

/**
 * The «Επικεφαλίδα:» picker at the moment a document is made: the available headers of the document and the default
 * (★). In «Έντυπα» the default is the form's own header (`Report.hdId`: `FOLLOW_DEFAULT` = the ★ of «Έντυπα», missing = «Όπως σήμερα») and the available ones
 * are it and the ones allowed for «Έντυπα». Fewer than two choices = nothing is shown (`headPickShown`).
 */
export function headPickOf(st: WithUse, form: SigForm, own?: string): HeadUse {
  if (form !== 'reports') return headUseOf(st, form);
  const known = (id?: string) => (id && (id === TODAY || st.heads?.some((h) => h.id === id)) ? id : TODAY);
  const u = headUseOf(st, 'reports');
  const def = own === FOLLOW_DEFAULT ? u.def : known(own);
  return { on: [def, ...u.on.filter((x) => x !== def)], def };
}
export const headPickShown = (u: HeadUse) => u.on.length > 1;
