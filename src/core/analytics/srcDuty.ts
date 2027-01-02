// The sources of duties: «Υπηρεσίες» (the seats of the soldiers), «Υπηρεσίες στελεχών» and «Δυνατότητες».
//
// Purpose: `DUTIES`, `CADRE_DUTIES`, `CAPS`.
// Does NOT: judge a duty (rest days, limits): a row is what was written on the day.
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: «Υπηρεσίες» has one row per seat per day, empty seats included (`filled` = false), so «πόσες κενές θέσεις ανά
//   υπηρεσία» and «πόσες υπηρεσίες ανά θάλαμο» are the same source; the seats of an old form that still hold a
//   person are kept as `candidates` keeps them.
// Covering tests: test/analytics-query.test.ts, test/analytics-property.test.ts.
import type { ISODate } from '../lib/dates';
import { postBy, postsOn } from '../duty/posts';
import { dayGuards } from '../duty/liveGuards';
import { dutyCfgOf, serviceOf } from '../cadre/dutyCfg';
import { KIND_NAME, type Post } from '../model/duty';
import { everyBlock } from '../model/settingsAccess';
import { blockName } from '../reports/rowInfo';
import { isLyId, JOINT_LY } from '../model/splitLy';
import { CADRE_FIELDS, cadreFacts, PERSON_FIELDS } from './personFields';
import { DAY_FIELDS, eachDay, overlap, whoKey, pvOf, type Built, type Ctx, type Source } from './srcCommon';
import type { FactRow, FieldDef, Val } from './types';

const F = (key: string, label: string, type: FieldDef['type']): FieldDef => ({ key, label, type });

function seatsOfDay(c: Ctx, d: ISODate): Post[] {
  const g = dayGuards(c.s, d) || {};
  const posts = postsOn(c.s.settings, d);
  const have = new Set(posts.map((x) => x.k));
  const old = Object.keys(g)
    .filter((k) => !have.has(k))
    .map((k) => postBy(c.s, k))
    .filter((x): x is Post => !!x);
  return [...posts, ...old];
}
function buildDuties(c: Ctx): Built {
  const rows: FactRow[] = [];
  for (const d of eachDay(c.range)) {
    const g = dayGuards(c.s, d) || {};
    const day = c.day(d);
    for (const po of seatsOfDay(c, d)) {
      const pid = g[po.k];
      const p = pid == null ? undefined : c.seats.get(pid);
      rows.push({
        id: d + '|' + po.k,
        office: p?.sub || '',
        ...(p ? { who: whoKey(p) } : {}),
        pv: pvOf(c, p),
        v: {
          ...day,
          service: blockName(c.s, po.block) || null,
          kind: KIND_NAME[po.kind],
          seat: po.label,
          code: po.code || null,
          hours: po.hours || null,
          armed: po.armed,
          filled: pid != null,
        },
      });
    }
    for (const [i, x] of (c.s.dutyLog[d] || []).entries()) {
      const p = c.seats.get(x.pid);
      rows.push({
        id: d + '|log|' + i,
        office: p?.sub || '',
        ...(p ? { who: whoKey(p) } : {}),
        pv: pvOf(c, p),
        v: {
          ...day,
          service: KIND_NAME[x.kind],
          kind: KIND_NAME[x.kind],
          seat: null,
          code: null,
          hours: null,
          armed: false,
          filled: true,
        },
      });
    }
  }
  return { rows };
}
/** Duties: one row per seat per day (empty ones too) and per duty written without a seat. */
export const DUTIES: Source = {
  id: 'duties',
  label: 'Υπηρεσίες',
  fields: [
    ...PERSON_FIELDS,
    ...DAY_FIELDS,
    F('service', 'Υπηρεσία', 'cat'),
    F('kind', 'Είδος υπηρεσίας', 'cat'),
    F('seat', 'Θέση', 'cat'),
    F('code', 'Κωδικός θέσης', 'cat'),
    F('hours', 'Ώρες', 'cat'),
    F('armed', 'Ένοπλη', 'bool'),
    F('filled', 'Έχει άτομο', 'bool'),
  ],
  build: buildDuties,
};

function buildCadreDuties(c: Ctx): Built {
  const cfg = dutyCfgOf(c.s.settings);
  const cm = new Map((c.s.cadreList || []).map((m) => [m.id, m]));
  const rows = (c.s.cadreDuties || [])
    .filter((x) => x.date >= c.range.from && x.date <= c.range.to)
    .map((x): FactRow => {
      const m = cm.get(x.cid);
      const hit = serviceOf(cfg, x.svc);
      const own: Record<string, Val> = {
        ...c.day(x.date),
        service: hit?.svc.name || x.svc,
        group: hit?.group.name || null,
        h24: !!hit?.svc.h24,
        auto: !!x.auto,
      };
      const base = m ? cadreFacts(c.s, m) : Object.fromEntries(CADRE_FIELDS.map((f) => [f.key, null]));
      return { id: x.id, office: m?.sub || '', who: 'c:' + x.cid, v: { ...base, ...own } };
    });
  return { rows };
}
/** Cadre duties: one row per duty of the cadre schedule in the range. */
export const CADRE_DUTIES: Source = {
  id: 'cadreDuties',
  label: 'Υπηρεσίες στελεχών',
  fields: [
    ...CADRE_FIELDS,
    ...DAY_FIELDS,
    F('service', 'Υπηρεσία', 'cat'),
    F('group', 'Ομάδα υπηρεσιών', 'cat'),
    F('h24', '24ωρη', 'bool'),
    F('auto', 'Αυτόματη', 'bool'),
  ],
  build: buildCadreDuties,
};

function capLabel(c: Ctx, key: string): string {
  if (key === 'none') return 'Καμία υπηρεσία';
  if (isLyId(key)) return everyBlock(c.s.settings).find((b) => b.id === key)?.name || key;
  if (key.startsWith('b:')) return everyBlock(c.s.settings).find((b) => b.id === key.slice(2))?.name || key;
  return KIND_NAME[key as keyof typeof KIND_NAME] || key;
}
const NO_CAP: Record<string, Val> = {
  service: null,
  allowed: null,
  from: null,
  to: null,
  days: null,
  armedOnly: null,
  groupSkip: null,
  fresh: null,
};
function buildCaps(c: Ctx): Built {
  const rows: FactRow[] = [];
  for (const p of c.s.people) {
    if (!p.active) continue;
    const cap = c.s.caps[p.id] || {};
    // the joint key `ly` beside own keys is only the copy an older app reads
    const own = cap.ly1 !== undefined || cap.dy1 !== undefined;
    for (const [key, why] of Object.entries(cap).filter(([k]) => !(own && k === JOINT_LY))) {
      rows.push({
        id: 'cap|' + p.id + '|' + key,
        office: p.sub || '',
        who: whoKey(p),
        pv: pvOf(c, p),
        v: { ...NO_CAP, what: 'Δυνατότητα', service: capLabel(c, key), allowed: why == null },
      });
    }
    for (const sk of p.skips || []) {
      const n = overlap(sk.from, sk.to, c.range);
      if (!n) continue;
      rows.push({
        id: 'skip|' + p.id + '|' + sk.id,
        office: p.sub || '',
        who: whoKey(p),
        pv: pvOf(c, p),
        v: {
          ...NO_CAP,
          what: 'Εξαίρεση',
          from: sk.from,
          to: sk.to,
          days: n,
          armedOnly: !!sk.armed,
          groupSkip: !!sk.grp,
          fresh: !!sk.fresh,
        },
      });
    }
  }
  return { rows };
}
/** Capabilities and exceptions: who can (or cannot) do each service, and the one-off exceptions that touch the range. */
export const CAPS: Source = {
  id: 'caps',
  label: 'Δυνατότητες και εξαιρέσεις',
  fields: [
    ...PERSON_FIELDS,
    F('what', 'Τι είναι', 'cat'),
    F('service', 'Υπηρεσία', 'cat'),
    F('allowed', 'Μπορεί να την κάνει', 'bool'),
    F('from', 'Εξαίρεση από', 'date'),
    F('to', 'Εξαίρεση έως', 'date'),
    F('days', 'Μέρες εξαίρεσης μέσα στο διάστημα', 'num'),
    F('armedOnly', 'Μόνο από ένοπλες', 'bool'),
    F('groupSkip', 'Ομαδική («Χωρίς υπηρεσία ως…»)', 'bool'),
    F('fresh', 'Ξεκινά από τον μέσο όρο', 'bool'),
  ],
  build: buildCaps,
};
