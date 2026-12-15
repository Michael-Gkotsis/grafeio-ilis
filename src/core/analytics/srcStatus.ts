// The sources of absences and requests: «Καταστάσεις», «Έξοδοι», «Απουσίες στελεχών», «Αιτήσεις».
//
// Purpose: `STATUS`, `EXITS`, `CADRE_ABS_SRC`, `REQUESTS`.
// Does NOT: judge overlaps of leaves (`Status.top`) or add the automatic exit holders: a row is a record the user
//   saved, so a number here can differ from the ΗΚΑΙ of a day that counts by rules.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: a status is a stretch of days, so one row = one record with its days inside the range; an exit is a day, so
//   one row = one man on one day.
// Covering tests: test/analytics-query.test.ts, test/analytics-property.test.ts.
import { daysBetween, type ISODate } from '../lib/dates';
import { personMap } from '../duty/indexes';
import { CADRE_ABS } from '../model/cadreRecord';
import { TYPES, type Status } from '../model/status';
import { live, statusLbl } from '../people/kinds';
import { lvStart } from '../statuses/hours';
import { cadreFacts, CADRE_FIELDS, PERSON_FIELDS } from './personFields';
import { DAY_FIELDS, dayFacts, eachDay, overlap, withPerson, type Built, type Ctx, type Source } from './srcCommon';
import type { DayRange, FactRow, FieldDef, Val } from './types';

const F = (key: string, label: string, type: FieldDef['type']): FieldDef => ({ key, label, type });
const CAT_LBL: Record<string, string> = {
  med: 'Ιατρικά',
  abs: 'Άδειες',
  out: 'Έξοδοι',
  other: 'Εισαγωγές και λοιπά',
  pun: 'Ποινές',
  kol: 'Κωλυόμενοι',
};
const officeOfId = (id: string): string => (id.includes(':') ? id.slice(0, id.indexOf(':')) : '');

/** The status fields; the person of the status joins them. */
const STATUS_FIELDS: FieldDef[] = [
  F('type', 'Είδος κατάστασης', 'cat'),
  F('cat', 'Κατηγορία', 'cat'),
  F('label', 'Κατάσταση (όπως τη γράφει η εφαρμογή)', 'cat'),
  F('kind', 'Υπο-είδος (ποινής, άδειας, ιατρικού)', 'cat'),
  F('away', 'Απών', 'bool'),
  F('from', 'Από', 'date'),
  F('to', 'Έως', 'date'),
  F('days', 'Μέρες μέσα στο διάστημα', 'num'),
  F('daysTotal', 'Μέρες συνολικά', 'num'),
  F('open', 'Χωρίς λήξη', 'bool'),
  F('openAt', 'Ισχύει την τελευταία μέρα του διαστήματος', 'bool'),
  F('minus', 'Κωλυόμενος που αφαιρείται', 'bool'),
  F('fromRequest', 'Από αίτηση', 'bool'),
  F('dest', 'Προορισμός άδειας', 'cat'),
  F('punDays', 'Μέρες ποινής', 'num'),
];
const statusFacts = (c: Ctx, st: Status, n: number): Record<string, Val> => {
  const t = TYPES[st.type];
  const from = lvStart(st);
  return {
    type: t?.long ?? st.type,
    cat: t ? CAT_LBL[t.cat] || t.cat : null,
    label: statusLbl(st, c.s.settings.lists),
    kind: st.kind || null,
    away: !!t?.away,
    from,
    to: st.open ? null : st.to,
    days: n,
    daysTotal: st.open ? null : daysBetween(from, st.to),
    open: !!st.open,
    openAt: from <= c.range.to && (st.open || st.to >= c.range.to),
    minus: !!st.minus,
    fromRequest: !!st.req,
    dest: st.dest || null,
    punDays: st.days ?? null,
  };
};
function buildStatus(c: Ctx): Built {
  const pm = personMap(c.s.people);
  const rows: FactRow[] = [];
  for (const st of live(c.s)) {
    const n = overlap(lvStart(st), st.open ? c.range.to : st.to, c.range);
    if (!n) continue;
    const p = pm.get(st.pid);
    rows.push({
      id: st.id,
      office: p ? p.sub || '' : officeOfId(st.id),
      who: 'p:' + st.pid,
      v: withPerson(c, p, statusFacts(c, st, n)),
    });
  }
  return { rows };
}
/** Statuses: one row per record (medical, leave, penalty, hospital…) with days inside the range. */
export const STATUS: Source = {
  id: 'status',
  label: 'Καταστάσεις',
  fields: [...PERSON_FIELDS, ...STATUS_FIELDS],
  build: buildStatus,
};

/** The first and last day of `[from, to]` inside the range, or null when none. */
function clipDays(from: ISODate, to: ISODate, r: DayRange): { a: ISODate; b: ISODate } | null {
  const a = [from, r.from].sort()[1];
  const b = [to, r.to].sort()[0];
  return b < a ? null : { a, b };
}
const EXIT_TYPES = new Set(['OUT', 'DN']);
function buildExits(c: Ctx): Built {
  const pm = personMap(c.s.people);
  const rows: FactRow[] = [];
  for (const st of live(c.s)) {
    if (!EXIT_TYPES.has(st.type)) continue;
    const days = clipDays(st.from, st.open ? c.range.to : st.to, c.range);
    if (!days) continue;
    const { a, b } = days;
    const p = pm.get(st.pid);
    for (const d of eachDay({ from: a, to: b })) {
      rows.push({
        id: st.id + '|' + d,
        office: p ? p.sub || '' : officeOfId(st.id),
        who: 'p:' + st.pid,
        v: withPerson(c, p, { ...dayFacts(c.s, d), type: TYPES[st.type].long, auto: !!st.auto }),
      });
    }
  }
  return { rows };
}
/** Exits: one row per man per day of an exit record (OUT or ΔΝ). */
export const EXITS: Source = {
  id: 'exits',
  label: 'Έξοδοι',
  fields: [...PERSON_FIELDS, ...DAY_FIELDS, F('type', 'Είδος εξόδου', 'cat'), F('auto', 'Αυτόματη', 'bool')],
  build: buildExits,
};

const ABS_NAME = new Map(CADRE_ABS.map(([k, name]) => [k, name]));
function buildCadreAbs(c: Ctx): Built {
  const cm = new Map((c.s.cadreList || []).map((m) => [m.id, m]));
  const make = (id: string, cid: string, kind: string, from: ISODate, to: ISODate): FactRow | null => {
    const n = overlap(from, to, c.range);
    if (!n) return null;
    const m = cm.get(cid);
    const own = { kind, from, to, days: n, daysTotal: daysBetween(from, to) };
    const v = m
      ? { ...cadreFacts(c.s, m), ...own }
      : { ...Object.fromEntries(CADRE_FIELDS.map((f) => [f.key, null])), ...own };
    return { id, office: m?.sub || officeOfId(id), who: 'c:' + cid, v };
  };
  const rows = [
    ...c.s.cadreAbs.map((a) => make(a.id, a.cid, ABS_NAME.get(a.kind) || a.kind, a.from, a.to)),
    ...(c.s.cadreNoDuty || []).map((a) => make(a.id, a.cid, 'Δεν θέλει υπηρεσία', a.from, a.to)),
  ];
  return { rows: rows.filter((r): r is FactRow => r !== null) };
}
/** Cadre absences (leave, ΕΥ, hospital… and «Δεν θέλει υπηρεσία»): one row per record with its days inside the range. */
export const CADRE_ABS_SRC: Source = {
  id: 'cadreAbs',
  label: 'Απουσίες στελεχών',
  fields: [
    ...CADRE_FIELDS,
    F('kind', 'Είδος', 'cat'),
    F('from', 'Από', 'date'),
    F('to', 'Έως', 'date'),
    F('days', 'Μέρες μέσα στο διάστημα', 'num'),
    F('daysTotal', 'Μέρες συνολικά', 'num'),
  ],
  build: buildCadreAbs,
};

const decisionOf = (r: { decision?: 'ok' | 'no'; old?: boolean }): string =>
  r.decision === 'ok'
    ? 'Εγκρίθηκε'
    : r.decision === 'no'
      ? 'Απορρίφθηκε'
      : r.old
        ? 'Παλιά, χωρίς απάντηση'
        : 'Περιμένει';
function buildRequests(c: Ctx): Built {
  const pm = personMap(c.s.people);
  const rows = c.s.requests
    .filter((r) => r.date >= c.range.from && r.date <= c.range.to)
    .map((r): FactRow => {
      const p = pm.get(r.pid);
      const l = r.leave;
      return {
        id: r.id,
        office: p ? p.sub || '' : officeOfId(r.id),
        who: 'p:' + r.pid,
        v: withPerson(c, p, {
          date: r.date,
          isLeave: !!l,
          leaveType: l ? TYPES[l.type].long : null,
          leaveKind: l?.kind || null,
          leaveDays: l ? daysBetween(l.from, l.to) : null,
          decision: decisionOf(r),
          decided: r.decided ?? null,
          waitDays: r.decided ? daysBetween(r.date, r.decided) - 1 : null,
          old: !!r.old,
        }),
      };
    });
  return { rows };
}
/** Requests: one row per request made in the range. */
export const REQUESTS: Source = {
  id: 'requests',
  label: 'Αιτήσεις',
  fields: [
    ...PERSON_FIELDS,
    F('date', 'Ημερομηνία αίτησης', 'date'),
    F('isLeave', 'Αίτηση άδειας', 'bool'),
    F('leaveType', 'Είδος άδειας', 'cat'),
    F('leaveKind', 'Υπο-είδος άδειας', 'cat'),
    F('leaveDays', 'Μέρες άδειας', 'num'),
    F('decision', 'Απάντηση', 'cat'),
    F('decided', 'Ημερομηνία απάντησης', 'date'),
    F('waitDays', 'Μέρες αναμονής', 'num'),
    F('old', 'Παλιά', 'bool'),
  ],
  build: buildRequests,
};
