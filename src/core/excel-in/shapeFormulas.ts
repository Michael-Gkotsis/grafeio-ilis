// Formulas that count another sheet: `parseCalls`, `parseRef` and `findFormulas` (the data sheet, its columns and the words counted).
//
// Does NOT: decide what a region is.
// Owner layer: core/excel-in (pure: no fs, no Electron, no React).
// Why: ported from main (#343, «Μηχανή προσαρμογής 1/4»); the shape detector was one 1000-line file, split to meet the size rules.
// Covering test: test/shape-accuracy.test.ts.
import { colIndex, type Grid } from './sheetModel';
import type { Lexicon } from './lexicon';
import { usable } from './shapeCols';
import type { CountCond, Driven, DrivenCell, FormulaSource } from './shapeTypes';

interface Call {
  fn: string;
  args: string[];
}
function splitArgs(s: string): string[] {
  const out: string[] = [];
  let depth = 0,
    q = false,
    cur = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '"') {
      q = !q;
      cur += ch;
      continue;
    }
    if (!q) {
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if ((ch === ',' || ch === ';') && depth === 0) {
        out.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
export function parseCalls(f: string): Call[] {
  const out: Call[] = [];
  const re = /\b(COUNTIFS|COUNTIF|SUMIFS|SUMIF|SUMPRODUCT|SUM|COUNTA|COUNT)\s*\(/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(f))) {
    let depth = 1,
      q = false,
      i = m.index + m[0].length;
    const start = i;
    for (; i < f.length && depth > 0; i++) {
      const ch = f[i];
      if (ch === '"') q = !q;
      else if (!q) {
        if (ch === '(') depth++;
        else if (ch === ')') depth--;
      }
    }
    out.push({ fn: m[1].toUpperCase(), args: splitArgs(f.slice(start, i - 1)) });
  }
  return out;
}
const REF = /^(?:(?:'((?:[^']|'')+)'|([^'!:]+))!)?\$?([A-Z]{1,3})(?:\$?(\d+))?(?::\$?([A-Z]{1,3})(?:\$?(\d+))?)?$/;
export function parseRef(s: string): { sheet: string | null; col: number; col2: number } | null {
  const m = REF.exec(s.trim());
  if (!m) return null;
  return {
    sheet: m[1] ? m[1].replace(/''/g, "'") : m[2] || null,
    col: colIndex(m[3]),
    col2: m[5] ? colIndex(m[5]) : colIndex(m[3]),
  };
}
export function findFormulas(lex: Lexicon, g: Grid): FormulaSource[] {
  const per = new Map<string, DrivenCell[]>();
  for (const [k, f] of g.sheet.formulas) {
    if (!/(COUNTIFS?|SUMIFS?)\s*\(/i.test(f)) continue;
    const [r, c] = k.split(':').map(Number);
    for (const call of parseCalls(f)) {
      if (!/^(COUNTIFS?|SUMIFS?)$/.test(call.fn)) continue;
      const conds: CountCond[] = [];
      const a = call.args;
      const step = call.fn.endsWith('S') ? [call.fn === 'SUMIFS' ? 1 : 0, 2] : [0, 2];
      let dataSheet: string | null = null;
      if (call.fn === 'COUNTIF' || call.fn === 'SUMIF') {
        const ref = parseRef(a[0] || '');
        if (ref?.sheet) dataSheet = ref.sheet;
        if (ref)
          conds.push({
            col: ref.col,
            crit: a[1] ? critText(a[1]) : null,
            ...(a[1] && !/^"/.test(a[1]) ? { ref: a[1] } : {}),
          });
      } else
        for (let i = step[0]; i + 1 < a.length; i += 2) {
          const ref = parseRef(a[i]);
          if (!ref) continue;
          if (ref.sheet && !dataSheet) dataSheet = ref.sheet;
          conds.push({ col: ref.col, crit: critText(a[i + 1]), ...(!/^"/.test(a[i + 1]) ? { ref: a[i + 1] } : {}) });
        }
      if (!dataSheet || dataSheet === g.sheet.name || !conds.length) continue;
      const arr = per.get(dataSheet) || [];
      arr.push({ r, c, fn: call.fn, conds });
      per.set(dataSheet, arr);
    }
  }
  const out: FormulaSource[] = [];
  for (const [dataSheet, cells] of per) {
    const byCol = new Map<number, Map<string, number>>();
    for (const cell of cells)
      for (const cd of cell.conds) {
        const w = condWord(g, cd);
        if (w == null) continue;
        const mm = byCol.get(cd.col) || new Map<string, number>();
        mm.set(w, (mm.get(w) || 0) + 1);
        byCol.set(cd.col, mm);
      }
    const critCols: Driven['critCols'] = [...byCol.entries()]
      .map(([col, words]) => {
        const ws = [...words.entries()].map(([text, n]) => ({
          text,
          n,
          match: lex.match(text, { kinds: ['rank', 'status', 'hkrow', 'hkcol', 'service', 'post'] }),
        }));
        const ranks = ws.filter((w) => /^(rank|hkrow):/.test(w.match.concept || '') && usable(w.match)).length;
        const st = ws.filter((w) => /^(status|hkcol|service):/.test(w.match.concept || '') && usable(w.match)).length;
        const role: 'rank' | 'status' | 'other' =
          ranks >= Math.max(2, ws.length * 0.5) ? 'rank' : st >= Math.max(2, ws.length * 0.5) ? 'status' : 'other';
        return { col, role, words: ws };
      })
      .sort((a, b) => a.col - b.col);
    out.push({ sheet: g.sheet.name, dataSheet, cells, critCols });
  }
  return out;
}
/** The word a condition counts: the quoted text, or the text of the single cell it points at («$A7» = the row label). */
export function condWord(g: Grid, cd: CountCond): string | null {
  if (cd.crit != null) return cd.crit;
  const m = cd.ref ? /^\$?([A-Z]{1,3})\$?(\d+)$/.exec(cd.ref.trim()) : null;
  if (!m) return null;
  return g.textThrough(Number(m[2]) - 1, colIndex(m[1])) || null;
}
const critText = (s: string): string | null => {
  const m = /^"((?:[^"]|"")*)"$/.exec(s.trim());
  return m ? m[1].replace(/""/g, '"') : null;
};
