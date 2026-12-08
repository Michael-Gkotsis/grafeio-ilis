// biome-ignore-all format: dense test code, one line per check
// Έντυπα redesign, step E (plan `designs/entypa-ux-2026-12-05/sxedio.md`, section 4.4): the rules of the rows of a
// «Πίνακας με αριθμούς». A row says in words how its number is made, and the number the list shows is the number the
// export writes (the same code, `evalTables`), also for a row with its own day or hour. Only made-up names.
import { describe, expect, it } from 'vitest';
import { addDays, dmy } from '../src/shared/dates';
import { hkMin } from '../src/shared/rules';
import { evalTables, hhmm, metricOf, rowText, type ValueTable, type VRow } from '../src/shared/values';
import type { AppState, Status } from '../src/shared/domain';
import { MAX_ROWS, movedRow, numKey, ownWords, rowHow, rowTitle, rowWhen, rowsCount, tableNums, withRow } from '../src/renderer/pages/reports/model/valRows';
import { STEP, footText, stepQuestion, type FlowFacts } from '../src/renderer/pages/reports/model/flow';
import { fakeState } from './fixtures';

const D = '2026-10-19';
const st = (id: string, pid: number, type: Status['type'], from: string, to: string): Status => ({ id, pid, type, from, to });
function seed(): AppState {
  const s = fakeState(40);
  s.statuses = [st('a', 1, 'LEAVE', '2026-10-17', '2026-10-25'), st('b', 2, 'HON', '2026-10-18', '2026-10-21'), st('c', 3, 'OUT', D, D), st('d', 4, 'LEAVE', '2026-10-20', '2026-10-22')];
  return s;
}
const T = (metric: string, sign: '+' | '-' = '+') => ({ sign, metric });
const row = (label: string, x: Partial<VRow> = {}): VRow => ({ label, expr: [T('str.total')], ...x });
const tab = (rows: VRow[]): ValueTable => ({ id: 'v1', title: '', rows });
const lab = (s: AppState, m: string) => metricOf(s, m)!.label;

describe('μια γραμμή λέει με λόγια πώς βγαίνει ο αριθμός της', () => {
  const s = seed();
  it('μετρήσεις με + και −, με τα ονόματα του καταλόγου', () => {
    expect(rowHow(s, row('ΑΠΟΝΤΕΣ', { expr: [T('str.total'), T('str.present', '-')] }))).toBe(lab(s, 'str.total') + ' − ' + lab(s, 'str.present'));
  });
  it('ποσοστό: λέει τίνος', () => {
    expect(rowHow(s, row('%', { expr: [T('str.present')], percentOf: [T('str.total')] }))).toBe(lab(s, 'str.present') + ', ως ποσοστό του: ' + lab(s, 'str.total'));
  });
  it('τιμή του χρήστη, γραμμή χωρίς μέτρηση, δική της μέρα και ώρα', () => {
    expect(rowHow(s, row('ΟΧΗΜΑΤΑ', { man: '12' }))).toBe('Τιμή που γράφεις εσύ');
    expect(rowHow(s, row('Χ', { expr: [] }))).toBe('Δεν μετρά τίποτα ακόμα');
    expect(rowHow(s, row('ΔΕΙΠΝΟ', { day: 'wd5', time: '19:00' }))).toBe(lab(s, 'str.total') + ' · Η Παρασκευή, 19:00');
    expect(ownWords({ day: '+1' })).toBe('Αύριο');
    expect(ownWords({})).toBe('');
  });
  it('το όνομα της γραμμής: το κείμενό της, ή ότι δεν έχει ακόμα', () => {
    expect(rowTitle({ label: ' ΠΑΡΟΝΤΕΣ ' })).toBe('ΠΑΡΟΝΤΕΣ');
    expect(rowTitle({ label: ' ' })).toBe('(χωρίς κείμενο ακόμα)');
  });
});

describe('ο αριθμός της μέρας στη λίστα είναι ο αριθμός που γράφει το έντυπο', () => {
  const s = seed(), at = hkMin(s.rules);
  const rows = [
    row('ΤΟΠΟΘΕΤΗΜΕΝΟΙ'),
    row('ΑΠΟΝΤΕΣ', { expr: [T('str.away')] }),
    row('ΧΩΡΙΣ ΜΕΤΡΗΣΗ', { expr: [] }),
    row('% ΠΑΡΟΝΤΩΝ', { expr: [T('str.present')], percentOf: [T('str.total')] }),
    row('ΑΠΟΝΤΕΣ ΑΥΡΙΟ', { expr: [T('str.away')], day: '+1' }),
    row('ΑΠΟΝΤΕΣ ΤΟ ΒΡΑΔΥ', { expr: [T('str.away')], time: '23:00' }),
    row('ΟΧΗΜΑΤΑ', { man: '12' }),
    row('ΘΕΣΗ', { man: 'εκτός' }),
    row('ΚΕΝΗ', { man: '' }),
  ];
  it('κάθε γραμμή, με τη σειρά τους· μια γραμμή που δεν βγαίνει δεν έχει αριθμό και δεν μετακινεί τις άλλες', () => {
    const out = evalTables(s, D, at, [tab(rows)], D)[0].rows.map(rowText);
    const got = tableNums(s, D, at, tab(rows), D);
    expect(got).toEqual([out[0], out[1], '', ...out.slice(2)]);
    expect(got[0]).toBe('40');
    expect(got[3]).toMatch(/^\d+%$/);
    expect(got.slice(6)).toEqual(['12', 'ΕΚΤΟΣ', '—']);
  });
  it('γραμμή με δική της μέρα ή ώρα: μετριέται για εκείνη τη στιγμή, όπως στο έντυπο', () => {
    const got = tableNums(s, D, at, tab(rows), D);
    const next = evalTables(s, addDays(D, 1), at, [tab([row('Α', { expr: [T('str.away')] })])], D)[0].rows.map(rowText)[0];
    expect(got[4]).toBe(next);
    expect(got[4]).not.toBe(got[1]);   // one more leave starts the next day
  });
  it('πίνακας χωρίς καμία γραμμή που βγαίνει: καμία τιμή, κανένα σφάλμα', () => {
    expect(tableNums(s, D, at, tab([row('Χ', { expr: [] })]), D)).toEqual(['']);
  });
  it('για ποια μέρα και ώρα είναι ο αριθμός: του εντύπου, ή της γραμμής', () => {
    expect(rowWhen(s, D, at, rows[0])).toBe(dmy(D) + ', ' + hhmm(at));
    expect(rowWhen(s, D, at, rows[4])).toBe(dmy(addDays(D, 1)) + ', ' + hhmm(at));
    expect(rowWhen(s, D, at, rows[5])).toBe(dmy(D) + ', 23:00');
    expect(rowWhen(s, D, at, { time: '7' })).toBe(dmy(D) + ', ' + hhmm(at));   // not a full hour yet: as the form
  });
  it('οι αριθμοί ξαναμετριούνται μόνο όταν αλλάζει κάτι που μετρά, όχι με κάθε γράμμα σε ένα κείμενο', () => {
    const t = tab(rows);
    expect(numKey({ ...t, rows: t.rows.map(r => ({ ...r, label: r.label + ' Χ', tag: 'ΑΛΛΗ' })) })).toBe(numKey(t));
    expect(numKey({ ...t, title: 'ΔΥΝΑΜΗ' })).toBe(numKey(t));
    expect(numKey({ ...t, rows: t.rows.map((r, i) => (i ? r : { ...r, expr: [T('str.away')] })) })).not.toBe(numKey(t));
    expect(numKey({ ...t, rows: t.rows.map((r, i) => (i ? r : { ...r, day: '+1' })) })).not.toBe(numKey(t));
    expect(numKey({ ...t, rows: t.rows.map((r, i) => (i === 6 ? { ...r, man: '13' } : r)) })).not.toBe(numKey(t));
  });
});

describe('οι γραμμές του πίνακα: νέα γραμμή, πάνω και κάτω, πόσες χωράνε', () => {
  it('«+ Πρόσθεσε αριθμό» βάζει μια μέτρηση στο τέλος, «+ Δική μου τιμή» μια γραμμή που γράφει ο χρήστης', () => {
    const t = tab([row('Α')]);
    expect(withRow(t, false).rows.map(r => r.man)).toEqual([undefined, undefined]);
    expect(withRow(t, false).rows[1].expr).toHaveLength(1);
    expect(withRow(t, true).rows[1]).toMatchObject({ label: '', man: '' });
    expect(t.rows).toHaveLength(1);
  });
  it('μια γραμμή πάει πάνω ή κάτω· η πρώτη δεν ανεβαίνει και η τελευταία δεν κατεβαίνει', () => {
    const t = tab([row('Α'), row('Β'), row('Γ')]);
    expect(movedRow(t, 2, -1)!.rows.map(r => r.label)).toEqual(['Α', 'Γ', 'Β']);
    expect(movedRow(t, 0, 1)!.rows.map(r => r.label)).toEqual(['Β', 'Α', 'Γ']);
    expect(movedRow(t, 0, -1)).toBeNull();
    expect(movedRow(t, 2, 1)).toBeNull();
  });
  it('η γραμμή κάτω από τη λίστα λέει πόσες γραμμές έχει και πόσες χωράνε', () => {
    expect(rowsCount(1)).toBe('1 γραμμή. Χωράνε ως ' + MAX_ROWS + '.');
    expect(rowsCount(4)).toBe('4 γραμμές. Χωράνε ως 30.');
    expect(rowsCount(30)).toBe('30 γραμμές. Δεν χωράει άλλη.');
  });
});

describe('τα λόγια της σελίδας όταν είναι ανοιχτός ένας πίνακας με αριθμούς', () => {
  const f = (mode: 'build' | 'upload') => ({ mode, nop: false, r: { kind: 'people' }, tinfo: [], build: null } as unknown as FlowFacts);
  it('η ερώτηση του βήματος μιλά για αριθμούς και λέει πού μπαίνει ο πίνακας', () => {
    const q = stepQuestion(STEP.cols, f('build'), 3);
    expect(q.title).toBe('Ποιους αριθμούς γράφει ο πίνακας;');
    expect(q.lead).toContain('πριν από τις υπογραφές');
    expect(stepQuestion(STEP.cols, f('upload'), 1).lead).toContain('{ΠΑΡΟΝΤΕΣ}');
    expect(stepQuestion(STEP.cols, f('build')).title).toBe('Ποιες στήλες έχει ο πίνακας;');
    expect(stepQuestion(STEP.page, f('build'), 3).title).toBe('Πώς είναι η σελίδα;');
  });
  it('η μπάρα κάτω λέει πόσες γραμμές έχει ο πίνακας', () => {
    expect(footText(STEP.cols, f('build'), 1)).toBe('Πίνακας με αριθμούς: 1 γραμμή.');
    expect(footText(STEP.cols, f('build'), 4)).toBe('Πίνακας με αριθμούς: 4 γραμμές.');
  });
});
