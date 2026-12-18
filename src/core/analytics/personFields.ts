// The fields of a person that every source with a person offers, and how their values are read.
//
// Purpose: `PERSON_FIELDS` (key, Greek name, type, the `Person` field it comes from), `personFacts` (the values of
//   a soldier or a cadre seat), `cadreFacts` (the same for a cadre member), `OFFICE` and `NO_PERSON`.
// Does NOT: offer a name, ΑΣΜ, phone, e-mail, ΑΜΚΑ, IBAN or ΑΦΜ (they are never a group or a number: the drill list
//   names people by `FactRow.who`) or hold the fields of a source (sources*.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React); imports core/reports (`fieldValue`), core/model.
// Why: «Αναλύσεις» must read a field the way Έντυπα reads it (rank with origin, Ουλαμός, religion in capitals), so
//   the fields that exist there go through `fieldValue`; the rest are plain reads. A source that has a person joins
//   these fields to its own.
// Covering tests: test/analytics-registry.test.ts, test/analytics-query.test.ts.
import type { Cadre } from '../model/cadreRecord';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { fieldValue } from '../reports/fieldValue';
import { dischargeDay } from '../leaves/discharge';
import { leaveFacts } from '../leaves/facts';
import { isUnit } from '../model/mode';
import { today } from '../lib/dates';
import { rankTxt } from '../people/ranks';
import { ownPersonFacts } from './personOwn';
import type { FieldDef, Val } from './types';

const F = (key: string, label: string, type: FieldDef['type'], src?: string): FieldDef => ({
  key,
  label,
  type,
  ...(src ? { src } : {}),
});

/** The office of a row: `person.sub` ('' in the own office, the office name in «Όλη η Μονάδα»). */
export const OFFICE = F('office', 'Λόχος / Ίλη', 'cat', 'sub');
/** The fields of a soldier. `src` is the `Person` key (`PERSON_USE` in registry.ts checks every one). */
export const PERSON_FIELDS: FieldDef[] = [
  OFFICE,
  F('rank', 'Βαθμός', 'cat', 'rank'),
  F('origin', 'Προέλευση', 'cat', 'origin'),
  F('spec', 'Ο/Σ', 'cat', 'spec'),
  { ...F('room', 'Θάλαμος', 'cat', 'room'), pre: 'Θ' },
  F('unit', 'Ουλαμός', 'cat'),
  F('si', 'Σ.Ι.', 'cat', 'si'),
  F('siCat', 'Κατηγορία Σ.Ι.', 'cat', 'siCat'),
  F('post', 'Πόστο', 'cat', 'post'),
  F('role', 'Ρόλος', 'cat', 'role'),
  F('essos', 'ΕΣΣΟ', 'cat', 'essos'),
  F('came', 'Ήρθε από', 'cat', 'came'),
  F('religion', 'Θρήσκευμα', 'cat', 'religion'),
  F('eid', 'Ειδικότητα', 'cat', 'eid'),
  F('disch', 'Απόλυση (μήνας)', 'cat'),
  F('dischDay', 'Μέρα απόλυσης', 'date'),
  F('serve', 'Μήνες θητείας', 'cat', 'serve'),
  F('attached', 'Αποσπασμένος', 'bool', 'attached'),
  F('active', 'Σε δύναμη', 'bool', 'active'),
  F('isCadre', 'Στέλεχος σε θέση υπηρεσίας', 'bool', 'cid'),
  F('dn', 'Δικαίωμα ΔΝ', 'bool', 'dn'),
  F('added', 'Φτιάχτηκε στην εφαρμογή', 'bool', 'added'),
  F('hasWeapon', 'Έχει όπλο', 'bool', 'weapon'),
  F('wtype', 'Τύπος όπλου', 'cat', 'wtype'),
  F('rack', 'Οπλοβαστός', 'cat', 'rack'),
  F('wpos', 'Θέση όπλου', 'cat', 'wpos'),
  F('inEke', 'Σε ΕΚΕ', 'bool', 'eke'),
  F('ekeFrom', 'ΕΚΕ από', 'date', 'eke'),
  F('inOn', 'Μπήκε στη δύναμη', 'date', 'inOn'),
  F('outOn', 'Βγήκε από τη δύναμη', 'date', 'outOn'),
  F('outWhy', 'Λόγος εξόδου από τη δύναμη', 'cat', 'outWhy'),
  F('outTo', 'Πήγε σε', 'cat', 'outTo'),
  F('monthMax', 'Όριο υπηρεσιών το μήνα', 'num', 'monthMax'),
  F('dutyMax', 'Δικό του όριο υπηρεσιών', 'num', 'dutyMax'),
  F('offDaysN', 'Μέρες της εβδομάδας χωρίς υπηρεσία', 'num', 'offDays'),
  F('skipsN', 'Εξαιρέσεις από υπηρεσίες', 'num', 'skips'),
  F('movesN', 'Κινήσεις δύναμης', 'num', 'moves'),
  F('lvKan', 'Υπόλοιπο κανονικής (μέρες)', 'num'),
  F('lvTap', 'Υπόλοιπο ΤΑΠ (μέρες)', 'num'),
  F('bMonths', 'Μήνες παραμεθορίου', 'num'),
];
/** The values of a row that has no person (an empty seat): every person field is empty. */
export const NO_PERSON: Record<string, Val> = Object.fromEntries(PERSON_FIELDS.map((f) => [f.key, null]));

const text = (v: string | null | undefined): Val => (v ? v : null);
const count = (l: unknown[] | undefined): number => (Array.isArray(l) ? l.length : 0);
const field = (s: AppState, p: Person, k: string): Val => {
  const v = fieldValue(s, 'people', p, k, 0, '1970-01-01');
  return v === '' || v == null ? null : v;
};
/** The values of the person fields of soldier (or cadre seat) `p`. A missing value is `null`. */
export function personFacts(s: AppState, p: Person): Record<string, Val> {
  const own = s.ownFields?.length ? ownPersonFacts(s, p.cid !== undefined ? 'c:' + p.cid : 'p:' + p.id) : undefined; // L3.8
  return {
    ...own,
    office: p.sub || '',
    rank: field(s, p, 'rank'),
    origin: text(p.origin),
    spec: text(p.spec),
    room: p.room ?? null,
    unit: field(s, p, 'unit'),
    si: text(p.si),
    siCat: text(p.siCat),
    post: text(p.post),
    role: text(p.role),
    essos: text(p.essos),
    came: text(p.came),
    religion: field(s, p, 'religion'),
    eid: field(s, p, 'eid'),
    disch: field(s, p, 'disch'),
    dischDay: isUnit(s.settings) ? (dischargeDay(s, p)?.on ?? null) : null,
    serve: p.serve ?? null,
    attached: !!p.attached,
    active: !!p.active,
    isCadre: p.cid !== undefined,
    dn: !!p.dn,
    added: !!p.added,
    hasWeapon: !!(p.weapon || '').trim(),
    wtype: text(p.wtype),
    rack: text(p.rack),
    wpos: text(p.wpos),
    inEke: !!p.eke,
    ekeFrom: p.eke?.from ?? null,
    inOn: p.inOn ?? null,
    outOn: p.outOn ?? null,
    outWhy: text(p.outWhy),
    outTo: text(p.outTo),
    monthMax: p.monthMax ?? null,
    dutyMax: p.dutyMax ?? null,
    offDaysN: count(p.offDays),
    skipsN: count(p.skips),
    movesN: count(p.moves),
    ...leaveFacts(s, p, today()),
  };
}

/** The fields a cadre member has (the same keys as the soldier's, where they mean the same). */
export const CADRE_FIELDS: FieldDef[] = [
  OFFICE,
  F('rank', 'Βαθμός', 'cat'),
  F('origin', 'Προέλευση', 'cat'),
  F('spec', 'Ο/Σ', 'cat'),
  F('hkRow', 'Γραμμή ΗΚΑΙ', 'cat'),
  F('role', 'Θέση', 'cat'),
  F('eid', 'Ειδικότητα', 'cat'),
  F('religion', 'Θρήσκευμα', 'cat'),
  F('sex', 'Φύλο', 'cat'),
  F('active', 'Σε δύναμη', 'bool'),
  F('hasWeapon', 'Έχει όπλο', 'bool'),
  F('wtype', 'Τύπος όπλου', 'cat'),
  F('monthMax', 'Όριο υπηρεσιών το μήνα', 'num'),
  F('outOn', 'Βγήκε από τη δύναμη', 'date'),
  F('outWhy', 'Λόγος εξόδου από τη δύναμη', 'cat'),
  F('outTo', 'Πήγε σε', 'cat'),
];
/** The values of the fields of cadre member `c`. */
export function cadreFacts(s: AppState, c: Cadre): Record<string, Val> {
  const v = (k: string): Val => {
    const x = fieldValue(s, 'cadre', c, k, 0, '1970-01-01');
    return x === '' || x == null ? null : x;
  };
  return {
    ...(s.ownFields?.length ? ownPersonFacts(s, 'c:' + c.id) : undefined), // L3.8
    office: c.sub || '',
    rank: rankTxt(c) || null,
    origin: text(c.origin),
    spec: text(c.spec),
    hkRow: text(c.hk),
    role: text(c.role),
    eid: v('eid'),
    religion: v('religion'),
    sex: text(c.sex),
    active: !!c.active,
    hasWeapon: !!(c.weapon || '').trim(),
    wtype: text(c.wtype),
    monthMax: c.monthMax ?? null,
    outOn: c.outOn ?? null,
    outWhy: text(c.outWhy),
    outTo: text(c.outTo),
  };
}
