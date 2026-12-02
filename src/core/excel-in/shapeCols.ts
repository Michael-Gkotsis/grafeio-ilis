// The columns of a table: the kinds of concepts each region looks for, `colInfo` (what a column is) and `valueProfile` (what its values are).
//
// Does NOT: find regions (shapeLists.ts, shapeMatrix.ts do).
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the shape detector was one 1000-line file, split to meet the size rules.
// Covering test: test/shape-accuracy.test.ts.
import type { Grid } from './sheetModel';
import type { ConceptKind, Lexicon, Match } from './lexicon';
import type { ColInfo } from './shapeTypes';

export const SCAN_ROWS = 400;
export const COL_KINDS: ConceptKind[] = ['hkcol', 'status', 'service', 'post', 'total', 'group', 'label'];
export const ROW_KINDS: ConceptKind[] = ['hkrow', 'rank', 'group', 'total'];
export const FIELD_KINDS: ConceptKind[] = ['person', 'weapon'];
export const usable = (m: Match) => m.confidence !== 'unknown';
export const isNum = (t: string) => /^[\d\s.,:/+\-–]+$/.test(t);

export const dayNum = (v: unknown): number => {
  if (typeof v === 'number') return Number.isInteger(v) && v >= 1 && v <= 31 ? v : -1;
  if (v instanceof Date) return v.getUTCDate();
  if (typeof v === 'string') {
    const m = /^\s*0?(\d{1,2})\s*(?:η|ης|\.)?\s*$/i.exec(v);
    if (m) {
      const n = Number(m[1]);
      return n >= 1 && n <= 31 ? n : -1;
    }
  }
  return -1;
};
export function textsAt(g: Grid, rows: [number, number], c: number): string[] {
  const out: string[] = [];
  for (let r = rows[0]; r <= rows[1]; r++) {
    const t = g.textThrough(r, c);
    if (t && out[out.length - 1] !== t) out.push(t);
  }
  return out;
}
// a header merged across several columns is ONE column: only its first column counts
export function spanTail(g: Grid, rows: [number, number], c: number): boolean {
  for (let r = rows[1]; r >= rows[0]; r--) {
    const m = g.mergeOf(r, c);
    if (g.textThrough(r, c)) return !!m && m.c1 < c && m.c2 > m.c1;
  }
  return false;
}
export function colInfo(lex: Lexicon, g: Grid, rows: [number, number], c: number, kinds: ConceptKind[]): ColInfo {
  const parts = textsAt(g, rows, c);
  const leaf = parts[parts.length - 1] || '';
  const parent = parts.length > 1 ? parts[parts.length - 2] : '';
  let m = lex.match(leaf, { kinds });
  if (!usable(m) && parts.length > 1) {
    const whole = lex.match(parts.join(' '), { kinds });
    if (usable(whole) && !/^(group|label):/.test(whole.concept || ''))
      m = { ...whole, confidence: 'suggest', why: whole.why + ' (με την επικεφαλίδα της ομάδας)' };
  }
  // «Σύνολο» under a group: ΔΥΝΑΜΗ → σύνολο δύναμης, ΚΩΛΥΟΜΕΝΟΙ → σύνολο κωλυομένων, ΑΠΟΝΤΕΣ → σύνολο απόντων
  if (parent && /^(total:sum|hkcol:sum)$/.test(m.concept || '')) {
    const pm = lex.match(parent, { kinds: ['group'] });
    const to =
      pm.concept === 'group:force'
        ? 'hkcol:sum'
        : pm.concept === 'group:kol'
          ? 'hkcol:sumK'
          : pm.concept === 'group:abs'
            ? 'hkcol:sumA'
            : null;
    if (to && pm.confidence === 'sure')
      m = { ...m, concept: to, confidence: 'sure', why: 'Σύνολο κάτω από «' + parent + '»' };
  }
  // a group name alone (a column under a group header that has no header of its own) is not a countable column
  if (/^group:/.test(m.concept || ''))
    m = {
      text: m.text,
      concept: null,
      confidence: 'unknown',
      why: 'επικεφαλίδα ομάδας «' + (m.text || '') + '», όχι στήλη',
    };
  return {
    c,
    text: parts.join(' / '),
    leaf,
    parent,
    match: m,
    total: /^(total:|hkcol:(sum|sumK|sumA)$)/.test(m.concept || ''),
    panel: /^label:/.test(m.concept || ''),
  };
}

export function valueProfile(lex: Lexicon, g: Grid, c: number, r1: number, r2: number): Match | null {
  const vals: string[] = [];
  for (let r = r1; r <= r2 && vals.length < 80; r++) {
    const t = g.text(r, c);
    if (t) vals.push(t);
  }
  if (vals.length < 3) return null;
  const share = (f: (t: string) => boolean) => vals.filter(f).length / vals.length;
  const d = (id: string, why: string): Match => ({ text: '', concept: id, confidence: 'suggest', why });
  if (share((t) => /^69\d{8}$/.test(t.replace(/[\s-]/g, '')) || /^\+?30\s?69\d{8}$/.test(t)) >= 0.6)
    return d('person:phone', 'οι τιμές είναι κινητά τηλέφωνα');
  const nums = vals.map(Number);
  if (vals.every((t) => /^\d+$/.test(t)) && nums.length >= 5 && share((_t) => true) === 1) {
    const inc = nums.slice(1).filter((n, i) => n === nums[i] + 1).length / (nums.length - 1);
    if (inc >= 0.8) return d('person:aa', 'οι τιμές είναι αύξων αριθμός');
  }
  const uniq = new Set(vals);
  if (uniq.size >= 2) {
    if (
      share((t) => {
        const m = lex.match(t, { kinds: ['rank'] });
        return usable(m);
      }) >= 0.7
    )
      return d('person:rank', 'οι τιμές είναι βαθμοί');
    if (
      share((t) => {
        const m = lex.match(t, { kinds: ['status'] });
        return usable(m);
      }) >= 0.7
    )
      return d('person:status', 'οι τιμές είναι καταστάσεις');
  }
  return null;
}
