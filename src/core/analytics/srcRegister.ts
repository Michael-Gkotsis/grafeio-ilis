// The sources of the registers: «Οπλισμός και υλικό», «Κινήσεις μητρώου», «Κινήσεις όπλων», «Σημειώσεις».
//
// Purpose: `ASSETS`, `ASSET_EVENTS`, `WEAPON_MOVES`, `NOTES`.
// Does NOT: write a number of a weapon or a text of a note into a value: a serial number, a plate and a free text
//   are never a field (they stay in the record, behind `FactRow.id`).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: the register answers «πόσα όπλα ανά κατάσταση» and «πόσα χιλιόμετρα ανά όχημα»; a holder that is a person
//   brings the person fields, so «όπλα ανά θάλαμο» works.
// Covering tests: test/analytics-query.test.ts.
import { assetCfgOf, catOf } from '../assets/assets';
import type { Asset } from '../model/assets';
import { NO_PERSON, PERSON_FIELDS, cadreFacts } from './personFields';
import { DAY_FIELDS, daysIn, whoKey, pvOf, type Built, type Ctx, type Source } from './srcCommon';
import { valOf, type FactRow, type FieldDef, type Val } from './types';

const F = (key: string, label: string, type: FieldDef['type']): FieldDef => ({ key, label, type });
const STATE_LBL: Record<Asset['state'], string> = {
  ok: 'Σε χρήση',
  repair: 'Σε επισκευή',
  writeoff: 'Διαγραφή',
  immobile: 'Ακινητοποιημένο',
};
const HOLDER_LBL = { person: 'Στρατιώτης', cadre: 'Στέλεχος', unit: 'Μονάδα', ext: 'Εξωτερικός' } as const;

function holderFacts(c: Ctx, a: Asset): { v: Record<string, Val>; pv?: Record<string, Val>; who?: string } {
  const h = a.holder;
  if (h?.k === 'person') {
    const p = c.seats.get(h.pid);
    return { v: {}, pv: pvOf(c, p), ...(p ? { who: whoKey(p) } : {}) };
  }
  if (h?.k === 'cadre') {
    const m = (c.s.cadreList || []).find((x) => x.id === h.cid);
    if (!m) return { v: NO_PERSON };
    const cf = cadreFacts(c.s, m);
    const own = Object.fromEntries(Object.keys(NO_PERSON).map((k) => [k, k in cf ? cf[k] : null]));
    return { v: own, who: 'c:' + m.id };
  }
  return { v: NO_PERSON };
}
function buildAssets(c: Ctx): Built {
  const cfg = assetCfgOf(c.s.settings, c.s);
  const rows = (c.s.assets || [])
    .filter((a) => !a.gone || a.gone >= c.range.from)
    .map((a): FactRow => {
      const h = holderFacts(c, a);
      return {
        id: a.id,
        office: String(valOf({ id: '', office: '', ...h }, 'office') || ''),
        ...(h.who ? { who: h.who } : {}),
        ...(h.pv ? { pv: h.pv } : {}),
        v: {
          ...h.v,
          cat: catOf(cfg, a.cat)?.name || a.cat,
          catKind: { weapon: 'Όπλα', material: 'Υλικό', vehicle: 'Οχήματα' }[catOf(cfg, a.cat)?.kind || 'material'],
          type: a.type || null,
          state: STATE_LBL[a.state],
          holderKind: a.holder ? HOLDER_LBL[a.holder.k] : 'Αχρέωτο',
          place: a.place || null,
          assetRack: a.rack || null,
          qty: a.qty ?? 1,
          warOnly: !!a.warOnly,
          maintLast: a.maint?.last ?? null,
          maintNext: a.maint?.next ?? null,
          km: a.km ?? null,
          hasDriver: !!a.driver,
          gone: a.gone ?? null,
        },
      };
    });
  return { rows };
}
/** The register: one row per item (weapon, material, vehicle) that was not removed before the range. */
export const ASSETS: Source = {
  id: 'assets',
  label: 'Οπλισμός, υλικό και οχήματα',
  fields: [
    ...PERSON_FIELDS,
    F('cat', 'Κατηγορία μητρώου', 'cat'),
    F('catKind', 'Όπλα, υλικό ή οχήματα', 'cat'),
    F('type', 'Τύπος', 'cat'),
    F('state', 'Κατάσταση', 'cat'),
    F('holderKind', 'Σε ποιον είναι χρεωμένο', 'cat'),
    F('place', 'Μέρος', 'cat'),
    F('assetRack', 'Οπλοβαστός (μητρώο)', 'cat'),
    F('qty', 'Ποσότητα', 'num'),
    F('warOnly', 'Μόνο για πόλεμο', 'bool'),
    F('maintLast', 'Τελευταία συντήρηση', 'date'),
    F('maintNext', 'Επόμενη συντήρηση', 'date'),
    F('km', 'Χιλιόμετρα', 'num'),
    F('hasDriver', 'Έχει οδηγό', 'bool'),
    F('gone', 'Βγήκε από το μητρώο', 'date'),
  ],
  build: buildAssets,
};

const WHAT: Record<string, string> = {
  maint: 'Συντήρηση',
  assign: 'Χρέωση',
  repair: 'Επισκευή',
  back: 'Επιστροφή',
  writeoff: 'Διαγραφή',
  immobile: 'Ακινητοποίηση',
  fuel: 'Καύσιμα',
  km: 'Χιλιόμετρα',
  note: 'Σημείωση',
};
function buildAssetEvents(c: Ctx): Built {
  const cfg = assetCfgOf(c.s.settings, c.s);
  const byId = new Map((c.s.assets || []).map((a) => [a.id, a]));
  const rows = (c.s.assetLog || [])
    .filter((e) => e.date >= c.range.from && e.date <= c.range.to)
    .map((e): FactRow => {
      const a = byId.get(e.aid);
      return {
        id: e.id,
        office: '',
        v: {
          ...c.day(e.date),
          what: WHAT[e.what] || e.what,
          cat: a ? catOf(cfg, a.cat)?.name || a.cat : null,
          type: a?.type || null,
          litres: e.litres ?? null,
          km: e.km ?? null,
        },
      };
    });
  return { rows };
}
/** The history of the register: one row per event (fuel, maintenance, repair…) in the range. */
export const ASSET_EVENTS: Source = {
  id: 'assetEvents',
  label: 'Κινήσεις μητρώου',
  fields: [
    ...DAY_FIELDS,
    F('what', 'Τι έγινε', 'cat'),
    F('cat', 'Κατηγορία μητρώου', 'cat'),
    F('type', 'Τύπος', 'cat'),
    F('litres', 'Λίτρα', 'num'),
    F('km', 'Χιλιόμετρα', 'num'),
  ],
  build: buildAssetEvents,
};

function buildWeaponMoves(c: Ctx): Built {
  const rows = (c.s.weaponLog || [])
    .filter((m) => m.outDay >= c.range.from && m.outDay <= c.range.to)
    .map((m): FactRow => {
      const p = c.seats.get(m.pid);
      const end = m.inDay || c.range.to;
      return {
        id: m.id,
        office: p?.sub || '',
        ...(p ? { who: whoKey(p) } : {}),
        pv: pvOf(c, p),
        v: {
          ...c.day(m.outDay),
          reason: m.reason || null,
          inReason: m.inReason || null,
          outHour: m.outTime ? m.outTime.slice(0, 2) : null,
          open: !m.inDay,
          daysOut: end < m.outDay ? 0 : daysIn(m.outDay, end),
        },
      };
    });
  return { rows };
}
/** Weapon moves: one row per weapon exit whose first day is in the range (`day` = the day it went out). */
export const WEAPON_MOVES: Source = {
  id: 'weaponMoves',
  label: 'Κινήσεις όπλων',
  fields: [
    ...PERSON_FIELDS,
    ...DAY_FIELDS,
    F('reason', 'Λόγος εξόδου', 'cat'),
    F('inReason', 'Λόγος εισόδου', 'cat'),
    F('outHour', 'Ώρα εξόδου', 'cat'),
    F('open', 'Δεν έχει γυρίσει', 'bool'),
    F('daysOut', 'Μέρες έξω', 'num'),
  ],
  build: buildWeaponMoves,
};

function buildNotes(c: Ctx): Built {
  const rows = (c.s.notes || [])
    .filter((n) => n.at >= c.range.from && n.at <= c.range.to)
    .map((n): FactRow => {
      const pids = n.pids || (n.pid != null ? [n.pid] : []);
      const cids = n.cids || (n.cid ? [n.cid] : []);
      const p = pids.length ? c.seats.get(pids[0]) : undefined;
      return {
        id: n.id,
        office: p?.sub || '',
        ...(p ? { who: whoKey(p) } : cids.length ? { who: 'c:' + cids[0] } : {}),
        pv: pvOf(c, p),
        v: {
          ...c.day(n.at),
          scope: pids.length ? 'Στρατιώτη' : cids.length ? 'Στελέχους' : 'Γενική',
          peopleN: pids.length + cids.length,
          rem: n.rem ?? null,
          star: !!n.star,
          done: !!n.done,
          doneOn: n.done ?? null,
        },
      };
    });
  return { rows };
}
/** Notes: one row per note written in the range (`day` = the day it was written). The text is never a field. */
export const NOTES: Source = {
  id: 'notes',
  label: 'Σημειώσεις',
  fields: [
    ...PERSON_FIELDS,
    ...DAY_FIELDS,
    F('scope', 'Για ποιον', 'cat'),
    F('peopleN', 'Πόσα άτομα αφορά', 'num'),
    F('rem', 'Υπενθύμιση', 'date'),
    F('star', 'Με αστέρι', 'bool'),
    F('done', 'Ολοκληρώθηκε', 'bool'),
    F('doneOn', 'Ημερομηνία ολοκλήρωσης', 'date'),
  ],
  build: buildNotes,
};
