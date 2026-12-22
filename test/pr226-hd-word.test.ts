// PR 2.26: Ημερήσια Διαταγή with your own Word (P-087 P-061 P-088 P-115 P-070 b P-255 f). Fake names only.
import ExcelJS from 'exceljs';
import JSZip from 'jszip';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanHd,
  FREE_TAG,
  HD_SECTIONS,
  hdAuto,
  hdPageHtml,
  hdSources,
  hdTags,
  hdWordsList,
  type HdDoc,
} from '../src/shared/hd';
import { hdBook } from '../src/main/excel';
import {
  builtinTemplate,
  checkTemplate,
  fillDocx,
  noWordsText,
  splitWords,
  templateWords,
} from '../src/main/hdDocx';
import { makeHdDocx } from '../src/main/hdDocxHead';
import { hdActions } from '../src/renderer/widgets/hd/model/hdActions';
import { focusFirstMissing, folderTail, fromWords, missingWord } from '../src/renderer/widgets/hd/model/view';
import { fakeState } from './fixtures';

const D = '2026-12-16';
const empty = (): HdDoc => ({
  aydm: 'Α',
  dn: 'Β',
  ilxos: 'Γ',
  ax: [[], [], [], [], []],
  op: [[], [], [], [], []],
  t2: '',
  t3: '',
});
const st = () => fakeState(4);
const textOf = async (buf: Buffer) => {
  const zip = await JSZip.loadAsync(buf);
  return (await zip.file('word/document.xml')!.async('string')).replace(/<[^>]+>/g, '|');
};

describe('the free line of the commander (only when filled)', () => {
  it('cleanHd keeps no key when the line is empty, and capitals when filled', () => {
    expect('free' in cleanHd(empty())).toBe(false);
    expect('free' in cleanHd({ ...empty(), free: '   ' })).toBe(false);
    expect(cleanHd({ ...empty(), free: 'δοκιμαστική γραμμή' }).free).toBe('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ');
  });
  it('the tags and the page have the line only when filled', () => {
    const s = st();
    expect(FREE_TAG in hdTags(s.settings, D, empty(), [])).toBe(false);
    const t = hdTags(s.settings, D, { ...empty(), free: 'ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ' }, []);
    expect(t[FREE_TAG]).toBe('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ');
    expect(hdPageHtml(hdTags(s.settings, D, empty(), []), 12)).not.toContain('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ');
    const html = hdPageHtml(t, 12);
    expect(html.indexOf('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ')).toBeGreaterThan(html.indexOf('5. ΛΟΙΠΑ'));
    expect(html.indexOf('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ')).toBeLessThan(html.indexOf('ΤΜΗΜΑ 2°'));
  });
  it('the app Excel writes it after the last numbered section', async () => {
    const s = st();
    const t = hdTags(s.settings, D, { ...empty(), free: 'ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ' }, []);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await hdBook(s, D, t, HD_SECTIONS)).data);
    const col = wb.worksheets[0].getColumn(2).values as unknown[];
    const at = (x: string) => col.findIndex((v) => String(v ?? '').includes(x));
    expect(at('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ')).toBeGreaterThan(at('5. ΛΟΙΠΑ'));
    expect(at('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ')).toBeLessThan(at('ΤΜΗΜΑ 2°'));
    const none = new ExcelJS.Workbook();
    await none.xlsx.load((await hdBook(s, D, hdTags(s.settings, D, empty(), []), HD_SECTIONS)).data);
    expect(
      (none.worksheets[0].getColumn(2).values as unknown[]).some((v) => String(v ?? '').includes('ΔΟΚΙΜΑΣΤΙΚΗ')),
    ).toBe(false);
  });
  it('the app Word has the row only when filled; an own Word gets an empty word otherwise', async () => {
    const s = st();
    const filled = hdTags(s.settings, D, { ...empty(), free: 'ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ' }, []);
    const docx = await makeHdDocx(null, filled, null, { dateText: '' });
    const x = await textOf(docx);
    expect(x.indexOf('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ')).toBeGreaterThan(x.indexOf('5. ΛΟΙΠΑ'));
    expect(x.indexOf('ΔΟΚΙΜΑΣΤΙΚΗ ΓΡΑΜΜΗ')).toBeLessThan(x.indexOf('ΤΜΗΜΑ 2°'));
    const plain = await makeHdDocx(null, hdTags(s.settings, D, empty(), []), null, { dateText: '' });
    expect(await textOf(plain)).not.toContain(FREE_TAG);
    const own = await fillDocx(await builtinTemplate(false, true), { [FREE_TAG]: 'ΜΙΑ' });
    expect(await textOf(own)).toContain('ΜΙΑ');
    const ownEmpty = await makeHdDocx(await builtinTemplate(false, true), hdTags(s.settings, D, empty(), []), null, {
      dateText: '',
    });
    expect(await textOf(ownEmpty)).not.toContain('{');
  });
  it('the free line word is a word the app knows', () => {
    expect(splitWords(['{x}'.slice(1, 2), FREE_TAG]).known).toEqual([FREE_TAG]);
  });
});

describe('a Word with no words in braces (P-088 b)', () => {
  it('says what to add and lists the words, without the word «ετικέτα»', async () => {
    const zip = new JSZip();
    zip.file('word/document.xml', '<w:document><w:body><w:p><w:r><w:t>κείμενο</w:t></w:r></w:p></w:body></w:document>');
    const bad = await checkTemplate(await zip.generateAsync({ type: 'nodebuffer' }));
    expect(bad).toBe(noWordsText());
    expect(bad).toContain('{ΗΜΕΡΟΜΗΝΙΑ}');
    expect(bad).toContain('{' + FREE_TAG + '}');
    expect(bad).not.toContain('ετικέτα');
    expect(hdWordsList()).toContain('{ΥΠΟΓΡΑΦΗ}');
  });
});

describe('words of the screen (P-115)', () => {
  it('the right Greek for one and many fields', () => {
    expect(missingWord(1)).toBe('Λείπει 1 πεδίο');
    expect(missingWord(2)).toBe('Λείπουν 2 πεδία');
  });
  it('ΑΥΔΜ says where the value really came from', () => {
    const r = 'τις Υπηρεσίες στελεχών';
    expect(
      fromWords('ΑΝΤΙΣΤΡΑΤΗΓΟΣ ΔΟΚΙΜΑΣΤΙΚΟΣ', 'ΑΝΤΙΣΤΡΑΤΗΓΟΣ ΔΟΚΙΜΑΣΤΙΚΟΣ', 'roster', r, 'το προηγούμενο έγγραφο'),
    ).toBe('από ' + r);
    expect(fromWords('Α', 'Α', 'prev', r, 'το προηγούμενο έγγραφο')).toBe('από το προηγούμενο έγγραφο');
    expect(fromWords('', '', 'none', r, 'το προηγούμενο έγγραφο')).toBe('Κανένα προηγούμενο· γράψε το');
    expect(fromWords('ΕΓΩ', '', 'none', r, 'x')).toBe('το έγραψες εσύ');
  });
  it('hdSources follows hdAuto and never changes what it writes', () => {
    const s = st();
    expect(hdSources(s, D)).toEqual({ aydm: 'none', ilxos: 'none' });
    s.hd = { '2026-12-14': { ...empty(), aydm: 'ΠΑΛΙΟΣ ΑΥΔΜ' } };
    expect(hdSources(s, D).aydm).toBe('prev');
    expect(hdAuto(s, D).aydm).toBe('ΠΑΛΙΟΣ ΑΥΔΜ');
    expect('free' in hdAuto(s, D)).toBe(false);
  });
  it('«Πήγαινε στο πρώτο» scrolls the first empty field to the middle and puts the cursor in it', () => {
    const el = { scrollIntoView: vi.fn(), focus: vi.fn() };
    const root = { querySelector: vi.fn(() => el) } as unknown as ParentNode;
    expect(focusFirstMissing(root)).toBe(true);
    expect(el.scrollIntoView).toHaveBeenCalledWith({ block: 'center' });
    expect(el.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(focusFirstMissing({ querySelector: () => null } as unknown as ParentNode)).toBe(false);
  });
});

describe('the Word message and the red words of a bad file (P-087, P-088 c)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it('folderTail names the last folders', () => {
    expect(folderTail('C:\\Users\\x\\Έγγραφα\\Γραφείο Ίλης\\2026-12\\ΔΙΑΤΑΓΗ.docx')).toBe(
      'Έγγραφα › Γραφείο Ίλης › 2026-12',
    );
    // Windows keeps «Documents» on disk
    expect(folderTail('C:\\Users\\x\\Documents\\Γραφείο Ίλης\\2026-12\\ΔΙΑΤΑΓΗ.docx')).toBe(
      'Έγγραφα › Γραφείο Ίλης › 2026-12',
    );
  });
  const deps = () => {
    const toast = vi.fn();
    const setTplErr = vi.fn();
    const d = {
      date: D,
      doc: empty(),
      saved: undefined,
      run: vi.fn(async () => true),
      undoMark: vi.fn(),
      toast,
      setEdit: vi.fn(),
      setBusy: vi.fn(),
      setTplErr,
      hp: { take: () => undefined },
    };
    return { d, toast, setTplErr };
  };
  it('the Word message names the folder and has «Φάκελος»', async () => {
    const openFolder = vi.fn();
    vi.stubGlobal('window', {
      api: {
        exportHd: async () => ({
          ok: true,
          file: 'C:\\Έγγραφα\\Γραφείο Ίλης\\2026-12\\ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ 16-12-2026.docx',
          warnings: [],
        }),
        openFolder,
      },
    });
    const { d, toast } = deps();
    await hdActions(d as never).go(false);
    const t = toast.mock.calls[0][0];
    expect(t.text).toBe('Βγήκε ΗΜΕΡΗΣΙΑ ΔΙΑΤΑΓΗ 16-12-2026.docx στο Έγγραφα › Γραφείο Ίλης › 2026-12');
    expect(t.actions[0].label).toBe('Φάκελος');
    t.actions[0].fn();
    expect(openFolder).toHaveBeenCalledWith('output');
  });
  it('a print says nothing about a folder: no file stays', async () => {
    vi.stubGlobal('window', { api: { exportHd: async () => ({ ok: true, file: '/tmp/x.xlsx', warnings: [] }) } });
    const { d, toast } = deps();
    await hdActions(d as never).go(true);
    expect(toast).not.toHaveBeenCalled();
  });
  it('the red words go away after a good file', async () => {
    const answers = [
      { ok: false, error: noWordsText() },
      { ok: true, file: 'f.docx', name: 'a.docx', known: ['ΑΥΔΜ'], unknown: [] },
    ];
    vi.stubGlobal('window', { api: { pickHdTpl: async () => answers.shift() } });
    const { d, setTplErr, toast } = deps();
    const a = hdActions(d as never);
    await a.pickTpl();
    expect(setTplErr).toHaveBeenLastCalledWith(noWordsText());
    expect(toast).not.toHaveBeenCalled();
    await a.pickTpl();
    expect(setTplErr).toHaveBeenLastCalledWith('');
  });
});

describe('the ready Word of the app can be saved, changed and given back', () => {
  it('the saved file is a good own template and fills the same as the ready one', async () => {
    const s = st();
    const doc = { ...empty(), free: 'ΔΟΚΙΜΗ' };
    const tags = hdTags(s.settings, D, doc, []);
    const saved = await builtinTemplate(false, true);
    expect(await checkTemplate(saved)).toBeNull();
    expect(splitWords(await templateWords(saved)).unknown).toEqual([]);
    const own = await textOf(await makeHdDocx(saved, tags, null, { dateText: '' }));
    expect(own).toBe(await textOf(await makeHdDocx(null, tags, null, { dateText: '' })));
    expect(own).toContain('ΔΟΚΙΜΗ');
  });
  it('the message says where the file went and what to do next; an error says why', async () => {
    const answers = [
      { ok: true, file: 'C:\\Έγγραφα\\Πρότυπο.docx' },
      { ok: false, error: 'Το αρχείο είναι ανοιχτό.' },
      null,
    ];
    vi.stubGlobal('window', { api: { saveHdTpl: async () => answers.shift() } });
    const toast = vi.fn();
    const a = hdActions({ toast, setTplErr: vi.fn() } as never);
    await a.saveTpl();
    expect(toast.mock.calls[0][0].title).toContain('Πρότυπο.docx');
    expect(toast.mock.calls[0][0].text).toContain('Δικό μου πρότυπο Word');
    await a.saveTpl();
    expect(toast.mock.calls[1][0]).toMatchObject({ tone: 'bad', text: 'Το αρχείο είναι ανοιχτό.' });
    await a.saveTpl();
    expect(toast).toHaveBeenCalledTimes(2);
  });
});
