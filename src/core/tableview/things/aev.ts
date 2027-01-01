// The records of «Συμβάν μητρώου»: one line of the history of a weapon, material item or vehicle.
//
// Purpose: `AEV` = columns and records.
// Does NOT: write a history line, or say who did it (the app does not keep that).
// Owner layer: core/tableview/things (pure).
// Why: maintenance, repairs, fuel and readings are events with a day; an event of an item that is gone stays.
// Covering test: test/tableview-things-register.test.ts.
import { assetCfgOf, catOf, EVENT_TXT, holderText, registry, type AssetRow } from '../../assets/assets';
import { vehName } from '../../assets/vehicles';
import type { AssetCat, AssetEvent } from '../../model/assets';
import type { AppState } from '../../model/state';
import { PAGE } from '../columnsMeta';
import type { CellV, ColPage } from '../types';
import { dateCol, numCol, source, textCol, type Words } from './make';
import type { ThingCol, ThingCtx, ThingRec } from './types';

interface EventRec extends ThingRec {
  s: AppState;
  e: AssetEvent;
  r?: AssetRow;
  /** Kilometres since the reading before it of the same item. */
  since: number | null;
}

const KIND: Record<AssetCat['kind'], string> = { weapon: 'Όπλο', material: 'Υλικό', vehicle: 'Όχημα' };

/** The kind of an event for the closed functions and the column; a fuel or a reading is of a vehicle also with no item. */
function kindOf(e: AssetEvent, r: AssetRow | undefined): AssetCat['kind'] | null {
  // an item with a deleted category is a weapon, as on «Οπλισμός»
  if (r) return r.cat?.kind ?? 'weapon';
  return e.what === 'fuel' || e.what === 'km' ? 'vehicle' : null;
}

/** Every item that a history line can name: the removed ones too. */
function itemsById(s: AppState): Map<string, AssetRow> {
  const cfg = assetCfgOf(s.settings, s);
  const gone = (s.assets || []).map((a): [string, AssetRow] => [
    a.id,
    { key: a.id, a, stored: true, cat: catOf(cfg, a.cat) },
  ]);
  return new Map([...gone, ...registry(s).map((r): [string, AssetRow] => [r.a.id, r])]);
}

/** The kilometres since the earlier reading of the same item, by event id; a smaller reading gives nothing. */
function sinceLast(log: AssetEvent[]): Map<string, number> {
  const last = new Map<string, number>();
  const since = new Map<string, number>();
  // the sort is stable: two readings of one day keep the order in which they were written
  for (const e of [...log].sort((a, b) => a.date.localeCompare(b.date))) {
    if (e.km == null) continue;
    const before = last.get(e.aid);
    if (before !== undefined && e.km >= before) since.set(e.id, e.km - before);
    last.set(e.aid, e.km);
  }
  return since;
}

function items({ s, when, from, to }: ThingCtx): EventRec[] {
  const log = s.assetLog || [];
  const byId = itemsById(s);
  const since = sinceLast(log);
  return log
    .filter((e) => e.date >= from && e.date <= to)
    .flatMap((e): EventRec[] => {
      const r = byId.get(e.aid);
      const kind = kindOf(e, r);
      if (kind && when.skip?.includes('aev:' + kind)) return [];
      const a = r?.a;
      const name = !a ? '' : kind === 'vehicle' ? vehName(a) : [a.type, a.no].filter(Boolean).join(' ');
      return [{ key: 'aev:' + e.id, label: name || '—', s, e, ...(r ? { r } : {}), since: since.get(e.id) ?? null }];
    })
    .sort((a, b) => a.e.date.localeCompare(b.e.date));
}

const EVENT = 'Συμβάν μητρώου';
// why: «Στοιχεία» belongs to the soldiers for the closed functions, so this section has its own name
const ITEM = 'Είδος του μητρώου';
const SAVED = 'Από το ιστορικό του μητρώου';

const w = (id: string, name: string, means: string, how: string, page: ColPage = PAGE.weapons): Words => ({
  id: 'aev.' + id,
  name,
  section: EVENT,
  means,
  how,
  page,
});
const of = (id: string, name: string, means: string): Words => ({
  ...w(id, name, means, 'Από το μητρώο, όπως είναι σήμερα'),
  section: ITEM,
});

const cap = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const word = (v: string | undefined): CellV => v || null;

const cols = (): ThingCol<EventRec>[] => [
  dateCol('aev', w('day', 'Ημερομηνία', 'Η μέρα της εγγραφής', SAVED), (x) => x.e.date),
  textCol(
    'aev',
    w('what', 'Τι έγινε', 'Το είδος της εγγραφής', SAVED),
    (x) => word(cap(EVENT_TXT[x.e.what] || '')),
    true,
  ),
  numCol(
    'aev',
    w('km', 'Χιλιόμετρα', 'Η ένδειξη του οδόμετρου', SAVED + '. Σε όχημα που μετρά ώρες είναι ώρες', PAGE.vehicles),
    (x) => x.e.km ?? null,
    { add: false },
  ),
  numCol(
    'aev',
    w(
      'kmsince',
      'Χιλιόμετρα από την προηγούμενη',
      'Πόσα έγραψε από την προηγούμενη ένδειξη του ίδιου οχήματος',
      'Η ένδειξη μείον την προηγούμενη. «—» όταν δεν υπάρχει προηγούμενη ή όταν η προηγούμενη είναι μεγαλύτερη',
      PAGE.vehicles,
    ),
    (x) => x.since,
  ),
  numCol('aev', w('litres', 'Λίτρα', 'Τα λίτρα των καυσίμων', SAVED, PAGE.vehicles), (x) => x.e.litres ?? null),
  textCol('aev', w('text', 'Σημείωση', 'Τι γράφτηκε στην εγγραφή', SAVED), (x) => word(x.e.text)),
  textCol(
    'aev',
    w(
      'who',
      'Οδηγός ή κάτοχος',
      'Ποιος το έχει σήμερα',
      'Ο οδηγός του οχήματος, αλλιώς σε ποιον είναι χρεωμένο. Όχι ποιος έγραψε την εγγραφή',
    ),
    (x) => {
      const a = x.r?.a;
      const h = a && (x.r?.cat?.kind === 'vehicle' ? (a.driver ?? a.holder) : a.holder);
      return h ? holderText(x.s, h) : null;
    },
    true,
  ),
  textCol(
    'aev',
    of('kind', 'Όπλο, υλικό ή όχημα', 'Τι είναι'),
    (x) => {
      const k = kindOf(x.e, x.r);
      return k ? KIND[k] : null;
    },
    true,
  ),
  textCol('aev', of('cat', 'Κατηγορία', 'Η κατηγορία του'), (x) => word(x.r?.cat?.name), true),
  textCol('aev', of('type', 'Τύπος', 'Ο τύπος του'), (x) => word(x.r?.a.type), true),
  textCol('aev', of('no', 'Αριθμός ή πινακίδα', 'Ο αριθμός του, ή η πινακίδα'), (x) => word(x.r?.a.plate || x.r?.a.no)),
];

/** «Συμβάν μητρώου». */
export const AEV = source<EventRec>('aev', cols, items);
