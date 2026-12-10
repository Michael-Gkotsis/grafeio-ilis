// biome-ignore-all format: ported from main as it is (dense lines); the checks are the same
// ΗΚΑΙ/ΗΚΑΛ άλλων μονάδων: τίτλος και ημερομηνία σε κάθε μορφή που έχουμε δει (Michael, 24/11: «πρόβλημα με την ημερομηνία», «Λάθος κελί: 2»).
// Τυχαία έντυπα (tplgen) με τίτλο «Ημερήσια αναφορά της ___ της / /», ημερομηνία σε δικό της κελί, «ΣΤΓ 915, / /» και κελί με τύπο
// στη θέση που θα έγραφε η εφαρμογή. Ό,τι κι αν έχει το έντυπο: ποτέ λάθος αντί για αρχείο, ποτέ κελί χωρίς γράμμα στήλης, η
// ημερομηνία γράφεται και η προεπισκόπηση αλλάζει όταν αλλάζει η μέρα. Μόνο γεννημένα αρχεία· κανένα πραγματικό έντυπο μονάδας.
// Τα τυχαία έντυπα των seeds 1–24 μοιράζονται σε αυτό και στα test/hkai-title-date-random-{2..6}.test.ts (κοινά: hkai-title-date-random-cases.ts).
import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { fillHkai } from '../src/main/exports';
import { Workbook, toSerial } from '../src/main/xlsx';
import { detectHkai } from '../src/core/excel-in/hkaiSheet';
import { apply } from '../src/core/commands';
import { hkaiAdaptive, modelOfFile, profileFor } from '../src/main/tplAdapt';
import { emptyChoices } from '../src/core/excel-in/tplMap';
import { save, col } from './tplgen';
import { D1, REF, DAY1, gen, randomSeeds, shape, stateOf, text, type Variant } from './hkai-title-date-random-cases';
import fs from 'fs';
import os from 'os';
import path from 'path';

randomSeeds(1, 4);

describe('ΗΚΑΙ/ΗΚΑΛ με αποθηκευμένη αντιστοίχιση: τα κελιά του «Template…» δεν την αγνοούν', () => {
  for (let seed = 1; seed <= 6; seed++) for (const v of ['nominative', 'dateCell', 'formula'] as Variant[]) it('seed ' + seed + ' ' + v, async () => {
    const lochos = seed % 2 === 0; const g = await gen(seed + 100, lochos); const buf = await shape(g.buf, v, seed);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hkdate-')); const file = path.join(dir, 'f.xlsx'); fs.writeFileSync(file, buf);
    try {
      const s0 = stateOf(lochos); const { sheets } = await modelOfFile(file, s0, D1);
      const pf = profileFor(sheets, s0, { file, choices: emptyChoices() } as never);
      const s = apply(pf.state, { t: 'adaptTpl', profile: pf.profile, create: [], text: 't' }, { today: D1, newId: () => 'y' }).state;
      const plain = await fillHkai(buf, s, D1, {});
      const withCells = await fillHkai(buf, s, D1, { cells: { title: 'A1' } as never });
      expect(await text(plain)).toMatch(DAY1);
      // το «Template…» με κελί δεν παρακάμπτει την αντιστοίχιση: ίδιο αρχείο, όταν η μηχανή το γεμίζει
      const ad = await hkaiAdaptive(buf, s, D1, { cells: { title: 'A1' } });
      if (ad) expect(await text(withCells)).toBe(await text(plain)); else expect(await text(withCells)).toMatch(DAY1);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }, 60000);
});

describe('ΗΚΑΙ: ημερομηνία σε δικό της κελί και υπογραφή «ΣΤΓ 915, / /»', () => {
  for (const v of ['dateCell', 'dateCell+formula'] as Variant[]) it('το κελί ημερομηνίας δεξιά από τον τίτλο παίρνει τη μέρα (αριθμός Excel): ' + v, async () => {
    const g = await gen(5, true); const buf = await shape(g.buf, v, 5); const s = stateOf(true);
    const o = await fillHkai(buf, s, D1, {}); const out = await Workbook.open(o.data); const sh = await out.sheet(o.sheet || g.front);
    let hit = false;
    for (let r = 1; r <= 12; r++) for (let c = 1; c <= 45; c++) if (Number(sh.get(col(c) + r)) === toSerial(D1, false)) hit = true;
    expect(hit, 'η ημερομηνία του κελιού δεν άλλαξε').toBe(true);
  });
  it('η αναγνώριση του «Template…» δείχνει το κελί ημερομηνίας όταν δεν υπάρχει γραμμή «Τόπος,»', async () => {
    const g = await gen(6, true); const buf = await shape(g.buf, 'dateCell', 6);
    const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf);
    wb.eachSheet(ws => ws.eachRow(row => row.eachCell(c => { if (typeof c.value === 'string' && /^Αυλώνας,/.test(c.value)) c.value = null; })));
    const x = await Workbook.open(await save(wb)); let seen = '';
    for (const n of x.sheetNames()) { const d = detectHkai({ name: n, rows: await x.values(n, 120, 40) }, 'Αυλώνας'); if (d.found > 3) seen = d.map.date; }
    expect(seen).toMatch(REF);
  });
  it('«Ημερήσια αναφορά της ___ της / /»: ο τίτλος αναγνωρίζεται στο «Template…»', async () => {
    const g = await gen(7, false); const buf = await shape(g.buf, 'nominative', 7); const x = await Workbook.open(buf); let seen = '';
    for (const n of x.sheetNames()) { const d = detectHkai({ name: n, rows: await x.values(n, 120, 40) }, 'Αυλώνας'); if (d.found > 3) seen = d.map.title; }
    expect(seen).toMatch(REF);
  });
  it('«ΣΤΓ 915, / /» γεμίζει με τη μέρα, ο τόπος μένει όπως είναι', async () => {
    const g = await gen(8, false); const buf = await shape(g.buf, 'sigDate+foreign', 8); const s = stateOf(false);
    const o = await fillHkai(buf, s, D1, {}); const t = await text(o);
    expect(t).toMatch(/ΣΤΓ 915,\s*20\/11\/(20)?26/);
  });
});
