// P-206: the styles of every day reach the merged file (a later day may need a cell style the first day does not have).
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { mergeFirstSheets, mergeSheets } from '../src/main/shared/excel/xlsx';

const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
const xfCount = (styles: string): number => Number(/<cellXfs\b[^>]*count="(\d+)"/.exec(styles)![1]);
const sheetPath = (z: JSZip) => Object.keys(z.files).find((f) => /^xl\/worksheets\/sheet1\.xml$/.test(f))!;

/** The template with ONE more cell style (a new font) used by cell A1 of its sheet: what a long name does on a day. */
async function withExtraStyle(buf: Buffer): Promise<Buffer> {
  const z = await JSZip.loadAsync(buf);
  let styles = await z.file('xl/styles.xml')!.async('string');
  const n = xfCount(styles);
  const fonts = /<fonts\b[^>]*count="(\d+)"/.exec(styles)![1];
  styles = styles
    .replace(/(<fonts\b[^>]*count=")\d+(")/, `$1${Number(fonts) + 1}$2`)
    .replace('</fonts>', '<font><sz val="7"/><name val="Arial"/></font></fonts>')
    .replace(/(<cellXfs\b[^>]*count=")\d+(")/, `$1${n + 1}$2`)
    .replace(
      '</cellXfs>',
      `<xf numFmtId="0" fontId="${fonts}" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>`,
    );
  z.file('xl/styles.xml', styles);
  const sp = sheetPath(z);
  const sheet = await z.file(sp)!.async('string');
  z.file(sp, sheet.replace(/<c r="A5"([^>]*?) s="\d+"/, `<c r="A5"$1 s="${n}"`));
  return z.generateAsync({ type: 'nodebuffer' });
}

const maxStyle = (sheet: string): number =>
  Math.max(...[...sheet.matchAll(/<c\b[^>]*\ss="(\d+)"/g)].map((m) => Number(m[1])));

describe('merged files keep the cell styles of every day (P-206)', () => {
  it('mergeFirstSheets: a later day with one more style has every s= inside the table', async () => {
    const plain = T('froura.xlsx');
    const extra = await withExtraStyle(plain);
    const out = await JSZip.loadAsync(await mergeFirstSheets([plain, extra], ['A', 'B']));
    const styles = await out.file('xl/styles.xml')!.async('string');
    const second = await out.file('xl/worksheets/sheet_m2.xml')!.async('string');
    expect(maxStyle(second)).toBeLessThan(xfCount(styles));
    expect(xfCount(styles)).toBe(
      xfCount(await (await JSZip.loadAsync(plain)).file('xl/styles.xml')!.async('string')) + 1,
    );
    // the new style is the new font, not a wrong one of the first day
    expect(styles).toContain('<sz val="7"/>');
  });

  it('mergeSheets: the same for the files of the exit list', async () => {
    const plain = T('exodouxoi.xlsx');
    const names = (await JSZip.loadAsync(plain)).file('xl/workbook.xml')!.async('string');
    const first = /<sheet\b[^>]*name="([^"]*)"/.exec(await names)![1];
    const extra = await withExtraStyle(plain);
    const out = await JSZip.loadAsync(await mergeSheets([plain, extra], [[first], [first]], [['A'], ['B']]));
    const styles = await out.file('xl/styles.xml')!.async('string');
    const second = await out.file('xl/worksheets/sheet_m2_1.xml')!.async('string');
    expect(maxStyle(second)).toBeLessThan(xfCount(styles));
  });

  it('identical styles: the styles file of the first day stays byte for byte', async () => {
    const plain = T('froura.xlsx');
    const out = await JSZip.loadAsync(await mergeFirstSheets([plain, plain], ['A', 'B']));
    const was = await (await JSZip.loadAsync(plain)).file('xl/styles.xml')!.async('string');
    expect(await out.file('xl/styles.xml')!.async('string')).toBe(was);
  });
});
