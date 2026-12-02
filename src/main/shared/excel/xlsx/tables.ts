// Excel tables (ListObject) and the parts that hang on a sheet (comments, VML boxes, drawings) when rows go in.
//
// Purpose: `shiftTableParts` (rows went in: tables that contain the row grow, lower ones move down whole; comments,
//   VML boxes and drawings below move down), `limitTableParts` (the tables do not reach below a row) and
//   `dropCachedValues` (the stored value of every formula goes, #359).
// Does NOT: shift cells or formulas (Sheet does) or decide where rows go in (the forms engine does).
// Owner layer: main (architecture), `shared/excel/xlsx`. Pure string work on OOXML text; no Electron, no fs.
// Why: moved verbatim out of `Workbook.save` so that workbook.ts can take the picture code without growing.
// Covering test: test/insert-rows.test.ts and the golden hashes of `npm run bench:golden`.
import type JSZip from 'jszip';
import { attr, shiftRef, splitRef } from './refs';

/** Rows `n` went in after row `after` of the sheet at `path`. */
export async function shiftTableParts(zip: JSZip, ed: { path: string; after: number; n: number }): Promise<void> {
  const relPath = ed.path.replace(/([^/]+)$/, '_rels/$1.rels');
  const rel = zip.file(relPath);
  if (!rel) return;
  const relXml = await rel.async('string');
  // comments (and their box in the VML) and images/drawings below the new rows move down with them
  // (in the VML and in drawings rows count from 0)
  const down = (r0: number) => (r0 >= ed.after ? r0 + ed.n : r0);
  for (const m of relXml.matchAll(/<Relationship\b[^>]*>/g)) {
    const target = attr(m[0], 'Target') || '';
    const type = attr(m[0], 'Type') || '';
    const p = target.startsWith('/') ? target.slice(1) : ed.path.replace(/[^/]+$/, '') + target;
    const part = p
      .split('/')
      .reduce((a: string[], x) => (x === '..' ? a.slice(0, -1) : x === '.' ? a : [...a, x]), [])
      .join('/');
    const f = zip.file(part);
    if (!f) continue;
    if (/\/comments$/.test(type))
      zip.file(
        part,
        (await f.async('string')).replace(
          /(<comment\b[^>]*\sref=")([^"]+)"/g,
          (_x, a: string, r: string) => a + shiftRef(r, ed.after, ed.n) + '"',
        ),
      );
    else if (/\/vmlDrawing$/.test(type))
      zip.file(
        part,
        (await f.async('string'))
          .replace(/(<x:Row>)(\d+)(<\/x:Row>)/g, (_x, a: string, r: string, b: string) => a + down(+r) + b)
          .replace(
            /(<x:Anchor>)([^<]*)(<\/x:Anchor>)/g,
            (_x, a: string, l: string, b: string) =>
              a +
              l
                .split(',')
                .map((v, i) => (i === 2 || i === 6 ? ' '.repeat(i ? 1 : 0) + down(+v) : v))
                .join(',') +
              b,
          ),
      );
    else if (/\/drawing$/.test(type))
      zip.file(
        part,
        (await f.async('string')).replace(
          /(<xdr:row>)(\d+)(<\/xdr:row>)/g,
          (_x, a: string, r: string, b: string) => a + down(+r) + b,
        ),
      );
  }
  for (const m of relXml.matchAll(/Target="(?:\.\.\/|\/xl\/)tables\/([^"]+)"/g)) {
    const tp = 'xl/tables/' + m[1];
    const f = zip.file(tp);
    if (!f) continue;
    const x = (await f.async('string'))
      .replace(/\sref="([^"]+)"/g, (_m2, r: string) => {
        const [a, b] = r.split(':');
        if (!b) return _m2;
        const ra = splitRef(a).r,
          rb = splitRef(b).r;
        return ` ref="${a.replace(/\d+$/, String(ra > ed.after ? ra + ed.n : ra))}:${b.replace(/\d+$/, String(rb >= ed.after ? rb + ed.n : rb))}"`;
      })
      .replace(/<sortState[\s\S]*?<\/sortState>/, '');
    zip.file(tp, x);
  }
}

/** The tables of the sheet at `path` do not reach below row `last`. */
export async function limitTableParts(zip: JSZip, lim: { path: string; last: number }): Promise<void> {
  const rel = zip.file(lim.path.replace(/([^/]+)$/, '_rels/$1.rels'));
  if (!rel) return;
  for (const m of (await rel.async('string')).matchAll(/Target="(?:\.\.\/|\/xl\/)tables\/([^"]+)"/g)) {
    const tp = 'xl/tables/' + m[1];
    const f = zip.file(tp);
    if (!f) continue;
    zip.file(
      tp,
      (await f.async('string')).replace(/\sref="([^"]+)"/g, (x, r: string) => {
        const [a, b] = r.split(':');
        return b
          ? ` ref="${a}:${b.replace(/\d+$/, (v) => String(Math.max(splitRef(a).r, Math.min(+v, lim.last))))}"`
          : x;
      }),
    );
  }
}

/**
 * Removes `<v>…</v>` after `<f …/>` and `</f>` in every sheet of `paths`; sheets without formulas stay as they are.
 * Why: ported from main (#359). Forms of other units count what the app wrote (e.g. COUNTIF in the Παρουσιολόγιο); with the
 * old values kept, LibreOffice showed the template's numbers (ΓΕΝΙΚΟ ΣΥΝΟΛΟ 21 instead of 66). Excel recalculates on open anyway.
 */
export async function dropCachedValues(zip: JSZip, paths: string[]): Promise<void> {
  for (const path of paths) {
    const f = zip.file(path);
    if (!f) continue;
    const xml = await f.async('string');
    if (!xml.includes('<f')) continue;
    const out = xml.replace(/(<f\b[^>]*\/>|<\/f>)\s*<v>[^<]*<\/v>/g, '$1');
    if (out !== xml) zip.file(path, out);
  }
}
