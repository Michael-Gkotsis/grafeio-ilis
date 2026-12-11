// biome-ignore-all format: dense test code, kept line for line as in main
// Δυναμολόγιο ΑΛΛΗΣ μονάδας (phase 4): ανάγνωση, αντιστοίχιση, εγγραφή. FUZZ_N=200 npx vitest run test/roster-unit.test.ts για περισσότερα seeds (προεπιλογή 30).
// Αλήθεια ανά άτομο από τον γεννήτορα (mockgen.genUnitRoster). Ελέγχονται: 0 λάθος «σίγουρα», με προφίλ η ανάγνωση = αλήθεια,
// 0 εγγραφές εκτός αντιστοιχισμένων στηλών/γραμμών, τύποι και σύνοψη άθικτα, κανένα σβήσιμο, κύκλος εγγραφής-ανάγνωσης.
// REAL_TEMPLATES_DIR: μόνο στο τοπικό· τυπώνει ΜΟΝΟ αριθμούς για το DYNAMOLOGIO.xlsx.
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { Workbook } from '../src/main/xlsx';
import { genUnitRoster } from './mockgen';
import { emptyState } from '../src/core/model/state';
import { apply, rosterChanges } from '../src/core/commands';
import { parseRoster, type RawSheet } from '../src/core/excel-in/roster';
import { emptyRos, readOwnRoster } from '../src/core/excel-in/rosterUnit';
import { buildRosterModel, rosterNeeds, rosterProfileFrom, rosterTrial } from '../src/core/excel-in/rosterUnitModel';
import { sanitizeProfiles } from '../src/core/model/tplStore';
import { N, settings, load, ctx, stat, userProfile, withSubs } from './roster-unit-setup';

describe('το δικό μας αρχείο διαβάζεται όπως πριν', () => {
  it('Δυναμολόγιο της εφαρμογής: ίδια ανάγνωση και δεν ζητά αντιστοίχιση', () => {
    const head = ['Α/Α', 'Βαθμός', 'Ο/Σ', 'Επώνυμο', 'Όνομα', 'Πατρώνυμο', 'ΑΣΜ', 'Κινητό', 'Θάλαμος', 'Σ.Ι', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'];
    const rows = [['ΣΥΝΟΛΙΚΟ ΔΥΝΑΜΟΛΟΓΙΟ'], head, ...Array.from({ length: 20 }, (_, i) => [i + 1, i % 5 ? 'ΣΤΡ' : 'ΛΧΙΑΣ', 'ΠΖ', 'ΑΛΦΑ' + String.fromCharCode(65 + i), 'ΒΗΤΑ', 'ΓΑΜΜΑ', '2' + i + '/1', '', (i % 4) + 1, 'Ι1', ''])];
    const sh: RawSheet = { name: 'ΣΥΝΟΛΙΚΟ', rows: rows as never };
    const r = parseRoster([sh]); expect(r.rows.length).toBe(20); expect(r.rows[0].rank).toBe('ΛΧΙΑΣ');
    expect(rosterNeeds([sh], settings)).toBe(0);
  });
});

describe('ανάγνωση χωρίς προφίλ: 0 λάθος «σίγουρα»', () => {
  it('στήλες, βαθμοί, λέξεις, ΙΛΗ', async () => {
    for (let seed = 1; seed <= N; seed++) {
      const g = await genUnitRoster(seed); const { sheets } = await load(g); stat.fuzz++;
      const m = buildRosterModel({ settings: withSubs(g), people: [], sheets, ros: emptyRos() });
      expect(m.master, 'seed ' + seed).toBe(g.master);
      expect(m.sheets.find(v => v.name === g.abs)!.role).toBe('abs'); expect(m.sheets.find(v => v.name === g.pres)!.role).toBe('pres'); expect(m.sheets.find(v => v.name === g.summary)!.role).toBe('summary');
      // στήλες: σίγουρο = σωστή στήλη
      for (const c of m.cols) if (c.state === 'sure') { stat.sureCols++; const t = Object.entries(g.cols).find(([, i]) => i === c.c); if (!t || (t[0] !== c.role && !(t[0] === 'name' && c.role === 'last'))) { stat.wrongSure++; } }
      expect(m.cols.find(c => c.role === 'remarks')!.state, 'οι παρατηρήσεις μόνο πρόταση').not.toBe('sure');
      // βαθμοί: ό,τι δεν ρωτιέται έχει την αλήθεια
      const rd = m.read!; stat.people += rd.counts.people;
      for (const x of rd.persons) { const t = g.people.find(p => p.r === x.r)!; expect(t, 'seed ' + seed + ' row ' + x.r).toBeTruthy(); if (x.kind !== 'ask') { if (x.kind !== t.kind) stat.wrongSure++; stat.cadre += x.kind === 'cadre' ? 1 : 0; stat.soldier += x.kind === 'soldier' ? 1 : 0; } else stat.asks++; }
      expect(rd.counts.vacant).toBe(g.vacant);
      // λέξεις: οι άγνωστες δεν είναι ποτέ σίγουρες· οι σίγουρες έχουν σωστό νόημα
      for (const w of m.statusWords) { stat.words++; if (g.unknownWords.some(u => u.replace(/\s+/g, ' ').toLowerCase() === w.text.toLowerCase())) { if (w.state === 'sure') stat.wrongSure++; } if (w.state === 'sure') { stat.wordSure++; if (w.text === 'ΠΑΡΩΝ' && w.value !== 'present') stat.wrongSure++; if (w.text === 'ΑΠΑΛΛΑΓΗ' && w.value !== 'status:ΑΠΑΛΛΑΓΗ') stat.wrongSure++; } }
      // ΙΛΗ: οι κωδικοί δεν ταιριάζουν με τη λίστα· τίποτα σίγουρο
      expect(m.subWords.filter(w => w.state === 'sure').length).toBe(0);
    }
    expect(stat.wrongSure).toBe(0);
  }, 600000);
});

describe('με προφίλ: η ανάγνωση = αλήθεια', () => {
  it('στρατιώτες με όνομα, βαθμό, όπλο, ΙΛΗ· στελέχη εκτός· τίποτα δεν δημιουργείται μόνο του', async () => {
    for (let seed = 1; seed <= N; seed++) {
      const g = await genUnitRoster(seed); const { sheets } = await load(g); const st = withSubs(g);
      const rd = readOwnRoster(sheets.find(s => s.name === g.master)!, { settings: st, people: [], ros: userProfile(g) });
      const sold = g.people.filter(p => p.kind === 'soldier'); expect(rd.counts.cadre, 'seed ' + seed).toBe(g.people.length - sold.length); expect(rd.counts.ask).toBe(0);
      expect(rd.rows.length).toBe(sold.length);
      for (const t of sold) {
        const row = rd.persons.find(p => p.r === t.r)!.row!; expect(row.last).toBe(t.last); expect(row.first).toBe(t.first); expect(row.rank).toBe(t.app); expect(row.spec || '').toBe(t.arm);
        expect(row.sub).toBe('ΙΛΗ ' + t.code.replace(/[^Α-Ω0-9]/g, ''))
      }
    }
  }, 600000);
  it('οι άγνωστες λέξεις και ΙΛΗ δεν αλλάζουν τίποτα· η κατάσταση είναι πληροφορία', async () => {
    const g = await genUnitRoster(3); const { sheets } = await load(g);
    const ros = { ...userProfile(g), subs: {} };
    const rd = readOwnRoster(sheets.find(s => s.name === g.master)!, { settings: withSubs(g), people: [], ros });
    expect(rd.rows.every(r => r.sub === undefined)).toBe(true); expect(rd.unmappedSub).toBe(rd.rows.length);
    const s0 = emptyState(); const r = apply({ ...s0, settings: withSubs(g) }, { t: 'importPeople', rows: rd.rows, source: 'x', deactivateMissing: false }, ctx());
    expect(r.state.statuses.length).toBe(0);
  });
  it('προφίλ: αποθήκευση και φόρτωση', async () => {
    const g = await genUnitRoster(2); const { sheets } = await load(g); const ros = userProfile(g);
    const m = buildRosterModel({ settings: withSubs(g), people: [], sheets, ros }); const p = rosterProfileFrom(m, ros, null);
    expect(sanitizeProfiles([p])[0].ros).toEqual({ ...ros, sheet: g.master });
    expect(sanitizeProfiles([{ ...p, ros: 5 }])[0].ros).toBeUndefined();
  });
});

// «εγγραφή πίσω» (writing back) is in test/roster-unit-write.test.ts, so that both run in parallel.

const dir = process.env.REAL_TEMPLATES_DIR;
describe.skipIf(!dir || !fs.existsSync(path.join(dir || '', 'DYNAMOLOGIO.xlsx')))('αρχείο μονάδας (τοπικό, μόνο αριθμοί)', () => {
  it('DYNAMOLOGIO.xlsx', async () => {
    const buf = fs.readFileSync(path.join(dir!, 'DYNAMOLOGIO.xlsx')); const wb = await Workbook.open(buf); const sheets: RawSheet[] = [];
    const t0 = Date.now(); for (const n of wb.sheetNames()) { const fx = new Set<string>(); sheets.push({ name: n, rows: await wb.values(n, 2000, 200, fx), fx }); }
    const t1 = Date.now(); const m = buildRosterModel({ settings, people: [], sheets, ros: emptyRos() }); const t2 = Date.now();
    const cnt = (k: string) => m.cols.filter(c => c.state === k).length; const rd = m.read!;
    console.log('REAL φύλλα: ' + m.sheets.map((v, i) => 'φύλλο' + (i + 1) + '=' + v.role + '/' + v.people).join(' ') + ' | στήλες σίγουρες=' + cnt('sure') + ' προτάσεις=' + cnt('suggest') + ' άγνωστες=' + cnt('unknown')
      + ' | άτομα=' + rd.counts.people + ' στελέχη=' + rd.counts.cadre + ' στρατιώτες=' + rd.counts.soldier + ' ρωτάω=' + rd.counts.ask + ' θέσεις=' + rd.counts.vacant
      + ' | λέξεις κατάστασης=' + m.statusWords.length + ' (σίγουρες ' + m.statusWords.filter(w => w.state === 'sure').length + ', άγνωστες ' + m.statusWords.filter(w => w.state === 'unknown').length + ') ΙΛΗ τιμές=' + m.subWords.length
      + ' | ms ανάγνωση=' + (t1 - t0) + ' μοντέλο=' + (t2 - t1));
    const tr = rosterTrial({ settings, sheets, ros: emptyRos(), state: emptyState(), rosterChanges }); console.log('REAL δοκιμή: προς εισαγωγή=' + tr.add + ' παράγωγες λίστες=' + tr.derived.length);
    expect(rd.counts.people).toBeGreaterThan(0);
  }, 120000);
});

describe('αναφορά', () => { it('πίνακας', () => { console.log('ROSTER-UNIT ' + JSON.stringify(stat)); expect(stat.wrongSure).toBe(0); }); });
