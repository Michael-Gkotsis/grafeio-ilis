// The columns that «Όπλο», «Υλικό» and «Όχημα» share: the facts of one item of the register.
//
// Purpose: `assetCols` (the shared columns a thing picks, in its order), `extraCols` (one column for each extra field of
//   the categories of a kind), `assetRec` (an item with its holder and category).
// Does NOT: choose which items are rows (weapon.ts, material.ts, vehicle.ts) or change the register.
// Owner layer: core/tableview/things (pure).
// Why: the words and the counting of a fact are the same for every kind of item, and the same as on «Οπλισμός» and
//   «Οχήματα» (missing quantity = 1, place, state, maintenance).
// Covering test: test/tableview-things-register.test.ts.
import { accsToText, assetCfgOf, maintDays, maintState, rowPlace, STATE_TXT, type AssetRow } from '../../assets/assets';
import type { ISODate } from '../../lib/dates';
import { normGreek } from '../../lib/text';
import type { AssetCat, AssetCfg, AssetHolder } from '../../model/assets';
import type { Cadre } from '../../model/cadreRecord';
import type { Person } from '../../model/person';
import type { AppState } from '../../model/state';
import { PAGE } from '../columnsMeta';
import type { CellV, ThingKey } from '../types';
import { dateCol, numCol, setCol, textCol, type Words } from './make';
import { factOf } from './people';
import type { ThingCol, ThingRec } from './types';

/** One item of the register with what its columns need. */
export interface AssetRec extends ThingRec {
  s: AppState;
  r: AssetRow;
  /** The soldier who holds it. */
  p?: Person;
  /** The cadre member who holds it. */
  hcid?: string;
  /** The name of the holder; null = nobody, or a person who is not in the app any more. */
  holder: string | null;
  cfg: AssetCfg;
  /** The day of the maintenance numbers. */
  ref: ISODate;
}

/** Finds the holder of a row once for all its columns. */
export function assetRec(
  s: AppState,
  r: AssetRow,
  at: { pm: Map<number, Person>; cfg: AssetCfg; ref: ISODate },
): Omit<AssetRec, 'key' | 'label'> {
  const h = r.a.holder;
  const p = h?.k === 'person' ? at.pm.get(h.pid) : undefined;
  const c: Cadre | undefined = h?.k === 'cadre' ? (s.cadreList || []).find((x) => x.id === h.cid) : undefined;
  const who = p || c;
  const holder = who ? (who.last + ' ' + who.first).trim() : h?.k === 'unit' || h?.k === 'ext' ? h.name : null;
  return { s, r, ...(p ? { p } : {}), ...(c ? { hcid: c.id } : {}), holder, cfg: at.cfg, ref: at.ref };
}

// the words of the register page: «άλλη μονάδα», «φυσικό πρόσωπο», «αχρέωτο»
const HOLDER_KIND: Record<AssetHolder['k'], string> = {
  person: 'Στρατιώτης',
  cadre: 'Στέλεχος',
  unit: 'Άλλη μονάδα',
  ext: 'Φυσικό πρόσωπο',
};

const PREFIX = { weapon: 'wpn.', material: 'mat.', vehicle: 'veh.' } as const;
export type AssetThing = keyof typeof PREFIX;

const FROM = 'Από το μητρώο';

type Make = <R extends AssetRec>(of: ThingKey, w: Words, s: AppState) => ThingCol<R>;
interface Shared {
  name: string;
  section: string;
  means: string;
  how: string;
  make: Make;
}

const text =
  (get: (x: AssetRec) => CellV, split?: true): Make =>
  (of, w) =>
    textCol(of, w, get, split);
const date =
  (get: (x: AssetRec) => CellV): Make =>
  (of, w) =>
    dateCol(of, w, get);
const yes =
  (has: (x: AssetRec) => boolean): Make =>
  (of, w) =>
    setCol(of, w, has);
const fact =
  (key: 'rank' | 'room'): Make =>
  <R extends AssetRec>(of: ThingKey, w: Words, s: AppState) => {
    const get = factOf(s, key);
    return textCol<R>(of, w, (x) => get(x.p), true);
  };

const col = (section: string, name: string, means: string, make: Make, how: string = FROM): Shared => ({
  name,
  section,
  means,
  how,
  make,
});

const ITEM = 'Στοιχεία';
const HELD = 'Χρέωση';
const MAINT = 'Συντήρηση';

const SHARED = {
  cat: col(
    ITEM,
    'Κατηγορία',
    'Η κατηγορία του στο μητρώο',
    text((x) => x.r.cat?.name || null, true),
  ),
  type: col(
    ITEM,
    'Τύπος',
    'Ο τύπος του',
    text((x) => x.r.a.type || null, true),
  ),
  no: col(
    ITEM,
    'Αριθμός',
    'Ο αριθμός του',
    text((x) => x.r.a.no || null),
  ),
  qty: col(
    ITEM,
    'Ποσότητα',
    'Πόσα κομμάτια είναι',
    (of, w) => numCol(of, w, (x) => x.r.a.qty || 1),
    'Από το μητρώο. Χωρίς ποσότητα μετρά 1',
  ),
  holder: col(
    HELD,
    'Χρεωμένο σε',
    'Ποιος το έχει χρεωμένο',
    text((x) => x.holder, true),
    FROM + '. «—» όταν είναι αχρέωτο',
  ),
  holderKind: col(
    HELD,
    'Είδος κατόχου',
    'Σε τι είδους κάτοχο είναι',
    text((x) => (x.r.a.holder ? HOLDER_KIND[x.r.a.holder.k] : 'Αχρέωτο'), true),
  ),
  rank: col(HELD, 'Βαθμός κατόχου', 'Ο βαθμός του στρατιώτη που το έχει', fact('rank'), 'Από την καρτέλα του'),
  room: col(HELD, 'Θάλαμος κατόχου', 'Ο θάλαμος του στρατιώτη που το έχει', fact('room'), 'Από την καρτέλα του'),
  place: col(
    HELD,
    'Θέση',
    'Πού βρίσκεται',
    text((x) => rowPlace(x.cfg, x.r) || null, true),
    'Όπως στη σελίδα του μητρώου',
  ),
  rack: col(
    HELD,
    'Οπλοβαστός ή κιβώτιο',
    'Ο αριθμός του οπλοβαστού ή του κιβωτίου',
    text((x) => x.r.a.rack || null, true),
  ),
  wpos: col(
    HELD,
    'Θέση στον οπλοβαστό',
    'Η θέση του μέσα στον οπλοβαστό',
    text((x) => x.r.a.wpos || null),
  ),
  state: col(
    ITEM,
    'Κατάσταση',
    'Η κατάστασή του',
    text((x) => STATE_TXT[x.r.a.state] || null, true),
  ),
  why: col(
    ITEM,
    'Λόγος',
    'Γιατί είναι σε αυτή την κατάσταση',
    text((x) => x.r.a.why || null),
  ),
  war: col(
    ITEM,
    'Μόνο εμπόλεμη',
    'Χρησιμοποιείται μόνο σε εμπόλεμη περίοδο',
    yes((x) => !!x.r.a.warOnly),
  ),
  lastMaint: col(
    MAINT,
    'Τελευταία συντήρηση',
    'Πότε έγινε η τελευταία συντήρηση',
    date((x) => x.r.a.maint?.last || null),
  ),
  nextMaint: col(
    MAINT,
    'Επόμενη συντήρηση',
    'Πότε λήγει η συντήρηση',
    date((x) => x.r.a.maint?.next || null),
  ),
  left: col(
    MAINT,
    'Μέρες ως τη συντήρηση',
    'Πόσες μέρες μένουν',
    (of, w) => numCol(of, w, (x) => maintDays(x.r.a, x.ref), { add: false, signed: true }),
    'Από τη μέρα του πίνακα ως την επόμενη συντήρηση. Με μείον έχει περάσει',
  ),
  overdue: col(
    MAINT,
    'Έληξε η συντήρηση',
    'Η μέρα της επόμενης συντήρησης πέρασε',
    yes((x) => maintState(x.r.a, x.ref, x.cfg.warnDays) === 'overdue'),
    'Με την ημέρα του πίνακα',
  ),
  accs: col(
    ITEM,
    'Παρελκόμενα',
    'Τα παρελκόμενά του',
    text((x) => (x.r.a.accs?.length ? accsToText(x.r.a.accs) : x.r.a.acc) || null),
  ),
  note: col(
    ITEM,
    'Παρατηρήσεις',
    'Οι παρατηρήσεις του',
    text((x) => x.r.a.note || null),
  ),
} satisfies Record<string, Shared>;

export type AssetKey = keyof typeof SHARED;

/** The shared columns `keys` for the thing `of`, in that order. */
export function assetCols<R extends AssetRec>(of: AssetThing, s: AppState, keys: AssetKey[]): ThingCol<R>[] {
  const page = of === 'vehicle' ? PAGE.vehicles : PAGE.weapons;
  return keys.map((key) => {
    const { make, ...words } = SHARED[key];
    return make<R>(of, { ...words, id: PREFIX[of] + key, page }, s);
  });
}

/** The fields the user added to the categories of one kind; the same name in two categories is one column. */
function extraFields(cats: AssetCat[], kind: AssetThing): Map<string, { name: string; ids: Map<string, string> }> {
  return cats
    .filter((c) => c.kind === kind)
    .flatMap((c) => c.fields.map((f) => ({ cat: c.id, ...f })))
    .reduce((found, f) => {
      const key = normGreek(f.name);
      if (!key) return found;
      const one = found.get(key) ?? { name: f.name, ids: new Map<string, string>() };
      return found.set(key, { ...one, ids: one.ids.set(f.cat, f.id) });
    }, new Map<string, { name: string; ids: Map<string, string> }>());
}

/** One text column for each extra field; a value that looks like a day stays text. */
export function extraCols<R extends AssetRec>(of: AssetThing, s: AppState): ThingCol<R>[] {
  const page = of === 'vehicle' ? PAGE.vehicles : PAGE.weapons;
  const family = { id: PREFIX[of] + 'x', label: 'Δικά μου πεδία της κατηγορίας' };
  return [...extraFields(assetCfgOf(s.settings, s).cats, of)].map(([key, f]) =>
    textCol<R>(
      of,
      {
        id: PREFIX[of] + 'x.' + key,
        name: f.name,
        section: 'Πεδία της κατηγορίας',
        means: 'Το πεδίο «' + f.name + '» της κατηγορίας',
        how: FROM,
        page,
        local: true,
        family,
      },
      (x) => x.r.a.extra?.[f.ids.get(x.r.a.cat) ?? ''] || null,
      true,
    ),
  );
}
