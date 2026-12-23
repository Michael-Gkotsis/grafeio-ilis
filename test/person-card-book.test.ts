// «Ατομική καρτέλα», the workbook: nothing cut or overlapping, private values only when ticked, the pages.
import { describe, expect, it } from 'vitest';
import { fitBook } from '../src/main/xlsx';
import { upperOrd } from '../src/core/lib/text';
import { openBook, renderOpen, type PrintOpts } from '../src/main/print';
import { printSetup } from '../src/main/features/print/formPreview';
import { planPages } from '../src/main/excelCardPages';
import { layoutCard } from '../src/main/excelCardLayout';
import { fitCell, textWidth } from '../src/main/excelCardFit';
import { textPx } from '../src/main/textfit';
import { fakeState } from './fixtures';
import { allXml, cardFile, fitProblems, readSheet } from './support/card-check';
import { allPick, docOf, LONG_NOTE, richState, SECRETS, startPick } from './support/card-world';

const P = { k: 'p' as const, id: 1 };
const C = { k: 'c' as const, id: 'c1' };

const breaksOf = async (data: Buffer) => [...(await allXml(data)).matchAll(/<brk id="(\d+)"/g)].map((m) => +m[1]);

/** The first and the last row of each page as the preview, the print window and the PDF draw them. */
async function printedPages(data: Buffer, name: string, titles: [number, number] | null, saved?: Partial<PrintOpts>) {
  const book = await openBook(data);
  const su = await printSetup(book, name, saved, undefined, undefined, undefined, 'ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ');
  const doc = await renderOpen(book, { file: name, layout: su.opts, refs: true });
  const pages = doc.sheets[0].html.split('<div class="pg"').slice(1);
  return pages.map((html, i) => {
    const all = [...html.matchAll(/data-a="[A-Z]+(\d+)"/g)].map((m) => +m[1]);
    // the name band comes again on every page after the first
    const own = i && titles ? all.filter((r) => r > titles[1]) : all;
    return [Math.min(...own), Math.max(...own)];
  });
}

const worlds = () => {
  const rich = richState();
  const empty = fakeState(3);
  Object.assign(empty.people[1], { phone: '', si: '', room: null, essos: '', asm: '', father: '' });
  const E = { k: 'p' as const, id: 2 };
  const big = richState();
  big.settings.xl = { sz: 16, font: 'Times New Roman' } as never;
  return [
    ['soldier, start', rich, P, startPick(rich, P)],
    ['soldier, all', rich, P, allPick(rich, P)],
    ['soldier, all, big letters', big, P, allPick(big, P)],
    ['soldier, empty', empty, E, startPick(empty, E)],
    ['cadre, start', rich, C, startPick(rich, C)],
    ['cadre, all', rich, C, allPick(rich, C)],
  ] as const;
};

describe('person card: the workbook', () => {
  it.each(worlds())('%s: every text has room and no merge lies on another', async (_n, s, who, pick) => {
    const file = await cardFile(s, who, pick);
    expect(file.warnings).toEqual([]);
    expect(fitProblems(await readSheet(file.data))).toEqual([]);
  });

  it.each(worlds())('%s: fitBook finds nothing to change', async (_n, s, who, pick) => {
    const file = await cardFile(s, who, pick);
    const sizes = async (data: Buffer) => {
      const ws = await readSheet(data);
      const rows: string[] = [];
      ws.eachRow({ includeEmpty: true }, (row) => {
        const fonts: number[] = [];
        row.eachCell((c) => fonts.push(c.font?.size ?? 0));
        rows.push(row.height + ' ' + fonts.join(','));
      });
      return { rows, cols: (ws.columns || []).map((c) => c.width) };
    };
    expect(await sizes(await fitBook(file.data))).toEqual(await sizes(file.data));
  });

  it('never holds a private value unless ticked, in any part of the file', async () => {
    const s = richState();
    const shown = async (pick: ReturnType<typeof startPick>) => await allXml((await cardFile(s, P, pick)).data);
    const plain = await shown(startPick(s, P));
    const all = await shown(allPick(s, P));
    for (const v of Object.values(SECRETS)) {
      expect(plain).not.toContain(v.toUpperCase());
      expect(plain).not.toContain(v);
      expect(all).toContain(v.toUpperCase());
    }
  });

  it('holds no private value of a cadre member unless ticked', async () => {
    const s = richState();
    const plain = await allXml((await cardFile(s, C, startPick(s, C))).data);
    const all = await allXml((await cardFile(s, C, allPick(s, C))).data);
    for (const v of [SECRETS.amka, SECRETS.afm, SECRETS.iban, SECRETS.religion]) {
      expect(plain).not.toContain(v);
      expect(all).toContain(v);
    }
  });

  it('keeps every line of a long note, with one distance between the lines and no row above 409 pt', async () => {
    const s = richState();
    const ws = await readSheet((await cardFile(s, P, allPick(s, P))).data);
    const texts: string[] = [];
    ws.eachRow({ includeEmpty: true }, (row, r) => {
      expect(row.height ?? 15).toBeLessThanOrEqual(409);
      texts[r] = String(ws.getCell(r, 9).value ?? '');
    });
    // the note of the card: its lines are in the second column, one row for each
    const first = texts.indexOf('ΠΡΩΤΗ ΓΡΑΜΜΗ ΤΗΣ ΣΗΜΕΙΩΣΗΣ');
    const last = texts.findIndex((t, r) => r > first && t.endsWith('ΤΕΛΟΣ'));
    const lines = texts.slice(first, last + 1);
    expect(lines.slice(0, 3)).toEqual(['ΠΡΩΤΗ ΓΡΑΜΜΗ ΤΗΣ ΣΗΜΕΙΩΣΗΣ', '', 'ΔΕΥΤΕΡΗ ΓΡΑΜΜΗ.']);
    const words = (t: string) => t.split(/\s+/).filter(Boolean);
    expect(words(lines.join(' '))).toEqual(words(upperOrd(LONG_NOTE)));
    const heights = lines.map((_l, i) => ws.getRow(first + i).height);
    expect(new Set(heights.slice(1, -1)).size).toBe(1);
  });

  it('gives a long remark the whole width under its entry', async () => {
    const s = richState();
    const ws = await readSheet((await cardFile(s, P, allPick(s, P))).data);
    const cells: string[] = [];
    ws.eachRow((row) => {
      const c = row.getCell(1);
      if (String(c.value).startsWith('ΠΑΡΑΤΗΡΗΣΗ: ')) cells.push(c.address, String(row.getCell(48).master.address));
    });
    expect(cells.length).toBe(2);
    expect(cells[1]).toBe(cells[0]);
  });

  it('names the file after the person and follows the date format of the settings', async () => {
    const s = fakeState();
    s.settings.fileNames = { date: 'd.m.Y' };
    const file = await cardFile(s, P, startPick(s, P));
    expect(file.name).toBe('ΑΤΟΜΙΚΗ ΚΑΡΤΕΛΑ ΔΟΚΙΜΙΟΣ ΑΛΦΑΣ 23.12.2026.xlsx');
  });

  it('keeps the unit lines left, the date right, and the signatures only when ticked', async () => {
    const s = richState();
    s.settings.unit = ['9η ΔΟΚΙΜΑΣΤΙΚΗ ΙΛΗ', '', ''];
    s.settings.place = 'ΑΥΛΩΝΑΣ';
    const pick = startPick(s, P);
    const ws = await readSheet((await cardFile(s, P, pick)).data);
    expect(ws.getCell('A1').value).toBe('9η ΔΟΚΙΜΑΣΤΙΚΗ ΙΛΗ');
    expect(ws.getCell('AC1').value).toBe('ΑΥΛΩΝΑΣ, 23/12/2026');
    const bare = await cardFile(s, P, { ...pick, items: pick.items.filter((i) => i !== 'sig.sig') });
    expect(await allXml(bare.data)).not.toContain('ΔΙΟΙΚΗΤΗΣ');
    expect(await allXml((await cardFile(s, P, pick)).data)).toContain('ΔΙΟΙΚΗΤΗΣ ΙΛΗΣ');
  });

  it('one page has no break; a long card has breaks, with the name on each page', async () => {
    const s = richState();
    const short = await cardFile(fakeState(), P, startPick(fakeState(), P));
    expect(await breaksOf(short.data)).toEqual([]);
    expect(await allXml(short.data)).not.toContain('oddFooter');
    const file = await cardFile(s, P, allPick(s, P));
    const breaks = await breaksOf(file.data);
    expect(breaks.length).toBeGreaterThan(2);
    // the file holds the page number, so Excel, the PDF and the print show the same line
    expect(await allXml(file.data)).toContain('ΣΕΛΙΔΑ &amp;P ΑΠΟ &amp;N');
    expect(await allXml(file.data)).toMatch(/_xlnm\.Print_Titles[^>]*>[^<]*\$\d+:\$\d+</);
  });

  it.each(worlds())('%s: each printed page has the rows of the page in Excel', async (_n, s, who, pick) => {
    const file = await cardFile(s, who, pick);
    const breaks = await breaksOf(file.data);
    const last = (await readSheet(file.data)).rowCount;
    const wanted = [...breaks, last].map((end, i) => [(breaks[i - 1] ?? 0) + 1, end]);
    const titles = /\$(\d+):\$(\d+)</.exec(await allXml(file.data));
    expect(await printedPages(file.data, file.name, titles ? [+titles[1], +titles[2]] : null)).toEqual(wanted);
    // saved settings of the window never move the pages of the file
    const saved = { m: 'narrow', pages: 1, size: 7, breaks: { x: [9] } } as Partial<PrintOpts>;
    expect(await printedPages(file.data, file.name, titles ? [+titles[1], +titles[2]] : null, saved)).toEqual(wanted);
  });
});

describe('person card: the pages and the wrapping', () => {
  const rows = (keep: number[], n = 10) => Array.from({ length: n }, (_x, i) => ({ h: 10, keep: keep.includes(i) }));

  it('marks a section title, the heading of a table and its first row as not to be parted', () => {
    const s = richState();
    const doc = docOf(s, P, allPick(s, P));
    const layout = layoutCard(doc, { unit: ['ΙΛΗ'], date: '23/12/2026' }, { font: 'Arial', k: 1 });
    const at = (text: string) => layout.rows.findIndex((r) => r.cells[0]?.text === text);
    const title = at('ΠΟΙΝΕΣ');
    expect(layout.rows.slice(title, title + 2).map((r) => r.keep)).toEqual([true, true]);
    expect(layout.rows[layout.band - 1].keep).toBe(true);
    const head = at('ΑΠΟ');
    expect(layout.rows.slice(head, head + 2).map((r) => r.keep)).toEqual([true, true]);
  });

  it('cuts where allowed, and counts the repeated rows on the next pages', () => {
    expect(planPages(rows([]), 100, 100)).toEqual([]);
    expect(planPages(rows([]), 50, 30)).toEqual([4, 7]);
    expect(planPages(rows([3, 4]), 50, 100)).toEqual([2]);
  });

  it('cuts where the page is full when no row may end it', () => {
    expect(planPages(rows([0, 1, 2, 3, 4, 5, 6, 7, 8]), 40, 40)).toEqual([3, 7]);
  });

  it('wraps at spaces and hyphens, shrinks only one word wider than the cell, and breaks it at 6.5', () => {
    const font = { name: 'Arial', sz: 10, b: false };
    const max = textWidth(16);
    const soft = fitCell('ΧΑΤΖΗΓΕΩΡΓΙΟΥ-ΚΩΝΣΤΑΝΤΙΝΙΔΗΣ ΔΟΚΙΜΗΣ', font, max);
    expect(soft.sz).toBe(10);
    expect(soft.lines.every((l) => textPx(l, { ...font, sz: soft.sz }) <= max)).toBe(true);
    const word = fitCell('Α'.repeat(40), font, max);
    expect(word.sz).toBeLessThan(10);
    expect(word.sz).toBeGreaterThanOrEqual(6.5);
    const huge = fitCell('Α'.repeat(160), font, max);
    expect(huge.sz).toBe(6.5);
    expect(huge.lines.length).toBeGreaterThan(1);
    expect(huge.lines.join('')).toBe('Α'.repeat(160));
  });
});
