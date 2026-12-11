// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// Έλεγχος 25/11, πακέτο Π5: όλα τα αρχεία που βγάζει η εφαρμογή, με επικεφαλίδα που σχεδίασες (μεγάλες και στενές εικόνες,
// πολλές γραμμές) και τα Έντυπα με κάθε στήλη, 400 άτομα και κενές τιμές. Κανόνες: «Όπως σήμερα» = ίδιο αρχείο με πριν,
// η επικεφαλίδα δεν προσθέτει σελίδα, ΚΕΦΑΛΑΙΑ, ημερομηνίες ηη/μμ/εεεε, ποτέ «undefined»/«NaN». Μόνο ψεύτικα ονόματα.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import crypto from 'crypto';
import { fillFroura, fillHkai, fillOuts, signMade } from '../src/main/exports';
import * as XL from '../src/main/excel';
import { previewOf } from '../src/main/features/print/formPreview';
import { Workbook } from '../src/main/xlsx';
import { setImageDir } from '../src/main/shared/images';
import type { DocHead, HeadItem } from '../src/shared/docHead';
import type { AppState } from '../src/shared/domain';
import { benchState } from '../bench/state';
import { badCells } from './elegxos-2611-p5-exodoi-cells';

const D = '2026-10-12';
const T = (n: string) => fs.readFileSync(path.join(__dirname, '..', 'templates', n));
function png(w: number, h: number): Buffer {
  const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(Buffer.alloc((w * 3 + 1) * h))), chunk('IEND', Buffer.alloc(0))]);
}
const img: Record<string, string> = {};
beforeAll(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gi-p5-')); fs.mkdirSync(path.join(dir, 'eikones'));
  for (const [k, w, h] of [['wide', 2000, 20], ['tall', 20, 2000], ['sq', 300, 300]] as const) { const b = png(w, h); img[k] = crypto.createHash('sha1').update(b).digest('hex'); fs.writeFileSync(path.join(dir, 'eikones', img[k] + '.png'), b); }
  setImageDir(dir);
});
afterAll(() => { setImageDir(null); });

const MADE_FORM: Record<string, string> = { lists: 'roster', rosterPrint: 'roster' };
// the 10 files of the app before the header is signed in (they do not depend on the header)
async function madeBooks(s: AppState): Promise<Record<string, XL.Made>> {
  return {
    lists: await XL.rosterLists(s, D), cadre: await XL.cadreLists(s, D), cadreLeave: await XL.cadreLeaveBook(s, 2026, D), cadrePlan: await XL.cadrePlanBook(s, '2026-10', D),
    cadreDuty: await XL.cadreDutyBook(s, '2026-10', D), vehicles: await XL.vehicleBook(s, D), weapons: await XL.weaponsBook(s, D), rosterPrint: await XL.rosterPrint(s, D),
    check: await XL.dutyCheck(s, '2026-10'), imer: await XL.imerBook(s, { from: '2026-10-01', to: D } as Parameters<typeof XL.imerBook>[1])
  };
}
// `books` = files of madeBooks to sign again; without it they are built anew
async function everyFile(s: AppState, headId?: string, books?: Record<string, XL.Made>): Promise<Record<string, { name?: string; data: Buffer }>> {
  const out: Record<string, { name?: string; data: Buffer }> = {};
  out.froura = await fillFroura(T('froura.xlsx'), s, D, undefined, undefined, undefined, headId);
  out.hkai = await fillHkai(T('hkai.xlsx'), s, D, { headId });
  out.outs = await fillOuts(T('exodouxoi.xlsx'), s, D, {}, undefined, headId);
  const made = books ?? await madeBooks(s);
  for (const [k, m] of Object.entries(made)) out[k] = { name: m.name, data: (await signMade(m.data, s, (MADE_FORM[k] || k) as Parameters<typeof signMade>[2], m.marks, undefined, headId, D)).data };
  return out;
}

describe('Π5: επικεφαλίδα που σχεδίασες σε όλα τα αρχεία', () => {
  it('13 αρχεία: «Όπως σήμερα» = ίδιο αρχείο· μεγάλη επικεφαλίδα (εικόνες 6 εκ. φαρδιά, στενή, τετράγωνη, 10 γραμμές): γράφεται με κεφαλαία, ίδιες σελίδες, κανένα σπασμένο κελί', async () => {
    const txt = (t: string): HeadItem => ({ k: 'text', t });
    const big: DocHead = { id: 'hbig', name: 'Μεγάλη', z: [[{ k: 'img', id: img.tall, h: 6 }, ...Array.from({ length: 10 }, (_, i) => txt('γραμμή κεφαλίδας με πολλά γράμματα για να δούμε αν χωρά ' + i))], [{ k: 'img', id: img.wide, h: 6 }], [{ k: 'date' }, { k: 'img', id: img.sq, h: 6, side: true }, txt('τέλος')]] };
    const s0 = benchState({ n: 150, days: 40, end: D }); const s = { ...s0, settings: { ...s0.settings, heads: [big] } };
    // «Όπως σήμερα» builds its own files (two builds that must give the same bytes); the big header signs the files of `none` again
    const books = await madeBooks(s);
    const none = await everyFile(s, undefined, books); const today = await everyFile(s, 'today'); const withBig = await everyFile(s, 'hbig', books);
    expect(Object.keys(none)).toHaveLength(13);
    for (const k of Object.keys(none)) {
      expect(today[k].data.equals(none[k].data), k + ': «Όπως σήμερα»').toBe(true);
      expect(withBig[k].data.equals(none[k].data), k + ': η επικεφαλίδα μπήκε').toBe(false);
      const ONE = { pages: 1 };   // PR 2.11: the first proposal now adds pages for a big header (letters ≥ 7 pt); the same saved choice keeps the old comparison
      const a = await previewOf(none[k], ONE), b = await previewOf(withBig[k], ONE);
      expect(b.sheets.map(x => x.pages), k + ': σελίδες').toEqual(a.sheets.map(x => x.pages));
      const wb = await Workbook.open(withBig[k].data); const bad: string[] = []; let head = 0;
      for (const sh of wb.sheetNames()) {
        const v = await wb.values(sh, 600, 60); bad.push(...badCells(v, sh));
        for (const c of v.flat()) if (typeof c === 'string' && /ΓΡΑΜΜΗ ΚΕΦΑΛΙΔΑΣ|^ΤΕΛΟΣ$/.test(c)) head++; else if (typeof c === 'string' && /γραμμή κεφαλίδας|^τέλος$/.test(c)) bad.push(sh + ' πεζά: ' + c);
      }
      expect(bad, k).toEqual([]); expect(head, k + ': γραμμές επικεφαλίδας').toBeGreaterThanOrEqual(11);
    }
  }, 120000);
});

// «Π5: Έντυπα με κάθε στήλη, 400 άτομα, κενές τιμές» is in test/elegxos-2611-p5-exodoi-forms.test.ts (runs in parallel).
