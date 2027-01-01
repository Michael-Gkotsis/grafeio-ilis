// Own fields as columns of all seven kinds of «Έντυπα», and in «Συνδυασμός»: the values on the paper.
import { createHash } from 'node:crypto';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { comboFields, comboHead } from '../src/core/reports/combo';
import { fieldValue } from '../src/core/reports/fieldValue';
import { ownDefs, ownGuess } from '../src/core/reports/ownCols';
import { buildTemplate, fillReport } from '../src/main/reports';
import { Workbook } from '../src/main/xlsx';
import { candidates, type RepKind } from '../src/shared/reports';
import { D, form, world } from './support/of-s3a-world';

const KINDS: RepKind[] = ['people', 'cadre', 'status', 'duty', 'weapon', 'wmove', 'blank'];

describe('the columns', () => {
  it('every kind with people offers the fields of its persons, also in «Συνδυασμός»', () => {
    const { s, keys } = world();
    for (const kind of KINDS) {
      const ks = ownDefs(s, kind).map((d) => d.k);
      expect(ks).toContain(keys.num);
      expect(ks.includes(keys.cad)).toBe(kind === 'cadre' || kind === 'blank');
      expect(comboFields(kind, ownDefs(s, kind)).some((f) => f.k === keys.num)).toBe(true);
    }
    expect(comboHead('duty', { parts: [keys.one, keys.num], fmt: '{1} ({2})' }, undefined, ownDefs(s, 'duty'))).toBe(
      'ΔΙΠΛΩΜΑ (ΥΨΟΣ)',
    );
    expect(ownGuess(ownDefs(s, 'wmove'), 'δίπλωμα')).toBe(keys.one);
  });
  it('a number is a number, a date dd/mm/yyyy, many with commas; a cadre member on a seat has his own values', () => {
    const { s, keys } = world();
    const p = s.people[0];
    const v = (f: string) => fieldValue(s, 'people', p, f, 0, D);
    expect(v(keys.num)).toBe(1.85);
    expect(v(keys.date)).toBe('10/01/2027');
    expect(v(keys.many)).toBe('ΑΓΓΛΙΚΑ, ΓΑΛΛΙΚΑ');
    expect(v(keys.yes)).toBe('ΝΑΙ');
    expect(
      fieldValue(s, 'people', p, 'combo', 0, D, undefined, { parts: [keys.one, keys.num], fmt: '{1} - {2}' }),
    ).toBe('Γ - 1,85');
    const rows = candidates(s, form({ kind: 'duty' }), D);
    const cadre = rows.find((x) => (x as { p?: { cid?: string } }).p?.cid === 'c1')!;
    expect(fieldValue(s, 'duty', cadre, keys.num, 0, D)).toBe(1.8);
    expect(fieldValue(s, 'duty', cadre, keys.sol, 0, D)).toBe(null);
  });
  it('in Excel the number is a number with its decimals and a long text wraps; the old types are written as before', async () => {
    const { s, keys } = world();
    const cols = [keys.num, keys.long, keys.text, keys.yes].map((f, i) => ({ c: i + 1, f, h: 'Κ' + i }));
    const r = form({ cols, cells: [] });
    const b = await buildTemplate(
      {
        title: 'Δοκιμή',
        cols: cols.map((c) => ({ f: c.f, h: c.h, w: 'auto' })),
        head: false,
        date: false,
        sig: 'none',
        land: false,
        sz: 11,
        fill: 'none',
      },
      'people',
    );
    const out = await fillReport(b.data, s, { ...r, sheet: b.sheet, head: b.head, cols: b.cols }, [1, 2], D);
    const ws = await (await Workbook.open(out.data)).sheet(0);
    const at = (col: string) => [...Array(30).keys()].map((i) => ws.get(col + (i + 1))).filter((x) => x != null);
    expect(at('B')).toContain('ΜΙΑ ΔΥΟ');
    const zip = await JSZip.loadAsync(out.data);
    const xml = await zip.file('xl/worksheets/sheet1.xml')!.async('string');
    const styles = await zip.file('xl/styles.xml')!.async('string');
    const xfs = styles
      .split('<cellXfs')[1]
      .split('</cellXfs>')[0]
      .match(/<xf [^>]*?(\/>|>.*?<\/xf>)/g)!;
    const cell = (v: string) => xml.match(new RegExp('<c r="[A-Z]+\\d+" s="(\\d+)"[^>]*><v>' + v + '</v>'))!;
    // 1,85 is a number in the cell (no t="s"), with two decimals
    const s2 = cell('1\\.85');
    expect(s2[0]).not.toContain('t="');
    const numFmt = xfs[+s2[1]].match(/numFmtId="(\d+)"/)![1];
    expect(numFmt === '2' || styles.includes('formatCode="0.00"')).toBe(true);
    expect(xfs.some((x) => x.includes('wrapText="1"'))).toBe(true);
  });
});

// The hashes are those of the base commit (before stage 3a), with the same world and form.
describe('a form that existed with own columns of the old types', () => {
  it('writes the same sheet and styles', async () => {
    const { s, keys } = world();
    const cols = [keys.text, keys.date, keys.yes, keys.one].map((f, i) => ({ c: i + 1, f, h: 'Κ' + i }));
    const b = await buildTemplate(
      {
        title: 'Δοκιμή',
        cols: cols.map((c) => ({ f: c.f, h: c.h, w: 'auto' })),
        head: false,
        date: false,
        sig: 'none',
        land: false,
        sz: 11,
        fill: 'none',
      },
      'people',
    );
    const r = form({ cols: b.cols, sheet: b.sheet, head: b.head, cells: [] });
    const zip = await JSZip.loadAsync((await fillReport(b.data, s, r, [1, 2, 3], D)).data);
    const sha = async (name: string) =>
      createHash('sha1')
        .update(await zip.file(name)!.async('nodebuffer'))
        .digest('hex');
    expect(await sha('xl/worksheets/sheet1.xml')).toBe('be73717b05f4c6f10aa6a38b17ffbd3ad6ca7aab');
    expect(await sha('xl/styles.xml')).toBe('f205d06bc62634834db6a6af1313b5feb4101919');
  });
});
