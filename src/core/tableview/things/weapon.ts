// The records of «Όπλο» (one weapon of the register) and «Κίνηση όπλου» (one exit of a weapon from the rack).
//
// Purpose: `WEAPON`, `WMOVE` = columns and records.
// Does NOT: show material or vehicles (material.ts, vehicle.ts).
// Owner layer: core/tableview/things (pure).
// Why: the weapons are those of «Οπλισμός» (the register; an item whose category was deleted is a weapon there), and
//   «Εκτός τώρα» uses `weaponsOut`, like that screen.
// Covering test: test/tableview-things.test.ts.
import { dayOrd, type ISODate } from '../../lib/dates';
import { assetCfgOf, registry } from '../../assets/assets';
import { cadreOf, cadreSeats, personMap } from '../../duty/indexes';
import type { Person } from '../../model/person';
import type { WeaponMove } from '../../model/records';
import type { AppState } from '../../model/state';
import { weaponKey } from '../../weapons/weaponKeys';
import { goneOut, weaponInfo, weaponsOut } from '../../weapons/weaponInfo';
import { PAGE } from '../columnsMeta';
import { fmtDayName } from '../fmt';
import type { CellV } from '../types';
import type { Listed } from '../whoCommon';
import { assetCols, assetRec, extraCols, type AssetRec } from './assetCols';
import { dateCol, numCol, setCol, source, textCol, type Words } from './make';
import { soldierOwnCols } from './ownCols';
import { factOf } from './people';
import type { ThingCol, ThingCtx, ThingRec } from './types';

const hhmm = (m: number): string => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const byAsset: Record<string, string> = {
  ok: 'Σε χρήση',
  repair: 'Σε επισκευή',
  immobile: 'Ακινητοποιημένο',
  writeoff: 'Διαγραφή',
};

interface WeaponRec extends AssetRec {
  /** Out of the rack now; null for another day. */
  out: boolean | null;
  moves: WeaponMove[];
}

const w = (of: 'weapon' | 'wmove', id: string, name: string, means: string, how: string): Words => ({
  id: (of === 'weapon' ? 'wpn.' : 'wmove.') + id,
  name,
  section: of === 'weapon' ? 'Όπλο' : 'Κίνηση όπλου',
  means,
  how,
  page: PAGE.weapons,
});

const moveList = (r: WeaponRec): Listed => ({
  heads: ['Λόγος', 'Βγήκε'],
  rows: r.moves.map((m) => ({ name: r.label, cells: [m.reason, fmtDayName(m.outDay) + ' ' + m.outTime] })),
  n: r.moves.length,
});

function weaponItems({ s, when, from, to, ref }: ThingCtx): WeaponRec[] {
  const at = { pm: personMap(s.people), cfg: assetCfgOf(s.settings, s), ref };
  const seats = cadreSeats(s);
  const now = ref === when.today;
  const info = now ? weaponInfo(s, when.today, hhmm(when.now)) : null;
  const outIds = new Set(info ? weaponsOut([...s.people, ...seats, ...goneOut(s)], info).map((p) => p.id) : []);
  // a weapon with an open move is out, whoever holds that number now (it may be changed or taken while out)
  const movedNos = new Set(info ? [...info.moves.values()].map((m) => weaponKey(m.weapon)) : []);
  const cadrePid = new Map(seats.flatMap((p): [string, number][] => (p.cid ? [[p.cid, p.id]] : [])));
  const log = (s.weaponLog || []).filter((m) => m.outDay >= from && m.outDay <= to);
  // «ΑΠΩΝ» in the place of a weapon that is with a duty outside the camp now
  return registry(s, now ? { day: when.today, hm: hhmm(when.now) } : undefined)
    .filter((r) => (!r.cat || r.cat.kind === 'weapon') && !r.a.gone)
    .map((r): WeaponRec => {
      const link = r.link;
      const pid = link ? (link.k === 'person' ? link.pid : cadrePid.get(link.cid)) : undefined;
      const k = weaponKey(r.a.no);
      return {
        key: r.key,
        label: r.a.no || '—',
        ...assetRec(s, r, at),
        out: now ? movedNos.has(k) || (pid != null && outIds.has(pid) && !info!.moves.has(pid)) : null,
        moves: k ? log.filter((m) => weaponKey(m.weapon) === k) : [],
      };
    });
}

function weaponCols(s: AppState): ThingCol<WeaponRec>[] {
  const rank = factOf(s, 'rank');
  const room = factOf(s, 'room');
  return [
    textCol(
      'weapon',
      w('weapon', 'type', 'Τύπος', 'Ο τύπος του όπλου', 'Από το μητρώο'),
      (r) => r.r.a.type || null,
      true,
    ),
    textCol(
      'weapon',
      w('weapon', 'state', 'Κατάσταση όπλου', 'Η κατάσταση του όπλου', 'Από το μητρώο'),
      (r) => byAsset[r.r.a.state] || null,
      true,
    ),
    textCol(
      'weapon',
      w('weapon', 'rack', 'Οπλοβαστός', 'Ο οπλοβαστός του', 'Από την καρτέλα ή το μητρώο'),
      (r) => r.r.a.rack || null,
      true,
    ),
    textCol(
      'weapon',
      w('weapon', 'holder', 'Χρεωμένο σε', 'Ποιος το έχει χρεωμένο', 'Από το μητρώο. «—» όταν είναι αχρέωτο'),
      (r) => r.holder,
      true,
    ),
    textCol(
      'weapon',
      w('weapon', 'rank', 'Βαθμός κατόχου', 'Ο βαθμός του στρατιώτη που το έχει', 'Από την καρτέλα του'),
      (r) => rank(r.p),
      true,
    ),
    textCol(
      'weapon',
      w('weapon', 'room', 'Θάλαμος κατόχου', 'Ο θάλαμος του στρατιώτη που το έχει', 'Από την καρτέλα του'),
      (r) => room(r.p),
      true,
    ),
    setCol(
      'weapon',
      {
        ...w(
          'weapon',
          'out',
          'Εκτός τώρα',
          'Το όπλο λείπει από τον οπλοβαστό',
          'Με κίνηση ή ένοπλη υπηρεσία, όπως στον «Οπλισμό»',
        ),
        now: true,
      },
      (r) => r.out,
    ),
    numCol(
      'weapon',
      w(
        'weapon',
        'moves',
        'Κινήσεις στο διάστημα',
        'Πόσες φορές βγήκε στο διάστημα',
        'Οι έξοδοι του όπλου με ημέρα μέσα στο διάστημα',
      ),
      (r) => r.moves.length,
      { list: moveList },
    ),
  ];
}

/** The facts of the register that came later: after the first columns, which keep their order. */
const weaponMore = (s: AppState): ThingCol<WeaponRec>[] => [
  ...assetCols<WeaponRec>('weapon', s, [
    'cat',
    'qty',
    'place',
    'wpos',
    'holderKind',
    'why',
    'war',
    'lastMaint',
    'nextMaint',
    'left',
    'overdue',
    'accs',
    'note',
  ]),
  ...extraCols<WeaponRec>('weapon', s),
];

const allWeaponCols = (s: AppState): ThingCol<WeaponRec>[] => [
  ...weaponCols(s),
  ...weaponMore(s),
  ...soldierOwnCols<WeaponRec>('weapon', s),
];

interface MoveRec extends ThingRec {
  m: WeaponMove;
  /** Days from the exit to the entry, both counted; still out: up to today. */
  days: number;
  s: AppState;
  /** The soldier who took it. */
  p?: Person;
  /** The rank of the cadre member who took it. */
  crank?: string;
  type: string | null;
}

function moveItems({ s, when, from, to }: ThingCtx): MoveRec[] {
  const pm = personMap(s.people);
  const types = new Map(
    registry(s)
      .filter((r) => !r.cat || r.cat.kind === 'weapon')
      .map((r) => [weaponKey(r.a.no), r.a.type]),
  );
  return (s.weaponLog || [])
    .filter((m) => (m.outDay >= from && m.outDay <= to) || (m.outDay < from && (!m.inDay || m.inDay >= from)))
    .map((m): MoveRec => {
      const p = pm.get(m.pid);
      const c = p ? undefined : cadreOf(s, m.pid);
      const who = p || c;
      const end: ISODate = m.inDay ?? [when.today, m.outDay].sort()[1];
      return {
        key: m.id,
        label: who ? (who.last + ' ' + who.first).trim() : '—',
        // the name of the row opens the card of who took it
        ...(p ? { pid: p.id, p } : c ? { cid: c.id } : {}),
        m,
        days: dayOrd(end) - dayOrd(m.outDay) + 1,
        s,
        ...(p ? { p } : {}),
        ...(c?.rank ? { crank: c.rank } : {}),
        type: types.get(weaponKey(m.weapon)) || null,
      };
    });
}

const cell = (v: string | undefined): CellV => v || null;

const moveFirst = (): ThingCol<MoveRec>[] => [
  textCol('wmove', w('wmove', 'no', 'Όπλο', 'Ο αριθμός του όπλου', 'Από την κίνηση'), (r) => cell(r.m.weapon), true),
  textCol('wmove', w('wmove', 'person', 'Στρατιώτης', 'Ποιος το πήρε', 'Από την κίνηση'), (r) => r.label, true),
  textCol(
    'wmove',
    w('wmove', 'reason', 'Λόγος εξόδου', 'Γιατί βγήκε το όπλο', 'Από την κίνηση'),
    (r) => cell(r.m.reason),
    true,
  ),
  dateCol('wmove', w('wmove', 'outDay', 'Έξοδος', 'Η μέρα που βγήκε', 'Από την κίνηση'), (r) => r.m.outDay),
  textCol('wmove', w('wmove', 'outTime', 'Ώρα εξόδου', 'Η ώρα που βγήκε', 'Από την κίνηση'), (r) => cell(r.m.outTime)),
  dateCol('wmove', w('wmove', 'inDay', 'Είσοδος', 'Η μέρα που γύρισε', 'Από την κίνηση. «—» όταν δεν γύρισε'), (r) =>
    cell(r.m.inDay),
  ),
  textCol('wmove', w('wmove', 'inTime', 'Ώρα εισόδου', 'Η ώρα που γύρισε', 'Από την κίνηση'), (r) => cell(r.m.inTime)),
  numCol(
    'wmove',
    w(
      'wmove',
      'days',
      'Μέρες έξω',
      'Πόσες μέρες ήταν έξω',
      'Από την έξοδο ως την είσοδο, με τις δύο μέρες. Όποιο δεν γύρισε μετρά ως σήμερα',
    ),
    (r) => r.days,
  ),
  setCol(
    'wmove',
    w('wmove', 'open', 'Δεν έχει γυρίσει', 'Η κίνηση δεν έχει είσοδο', 'Δεν γράφτηκε ακόμα η είσοδος'),
    (r) => !r.m.inDay,
  ),
];

function moveMore(s: AppState): ThingCol<MoveRec>[] {
  const rank = factOf(s, 'rank');
  const room = factOf(s, 'room');
  return [
    textCol(
      'wmove',
      w('wmove', 'inReason', 'Λόγος εισόδου', 'Τι γράφτηκε στην είσοδο', 'Από την κίνηση'),
      (r) => cell(r.m.inReason),
      true,
    ),
    textCol('wmove', w('wmove', 'note', 'Σημείωση', 'Η σημείωση της κίνησης', 'Από την κίνηση'), (r) => cell(r.m.note)),
    textCol(
      'wmove',
      w('wmove', 'type', 'Τύπος όπλου', 'Ο τύπος του όπλου', 'Από το μητρώο, με τον αριθμό του'),
      (r) => r.type,
      true,
    ),
    textCol(
      'wmove',
      w('wmove', 'rank', 'Βαθμός', 'Ο βαθμός αυτού που το πήρε', 'Από την καρτέλα του'),
      (r) => r.crank ?? rank(r.p),
      true,
    ),
    textCol(
      'wmove',
      w('wmove', 'room', 'Θάλαμος', 'Ο θάλαμος του στρατιώτη που το πήρε', 'Από την καρτέλα του'),
      (r) => room(r.p),
      true,
    ),
  ];
}

const moveCols = (s: AppState): ThingCol<MoveRec>[] => [
  ...moveFirst(),
  ...moveMore(s),
  ...soldierOwnCols<MoveRec>('wmove', s),
];

/** «Όπλο». */
export const WEAPON = source<WeaponRec>('weapon', allWeaponCols, weaponItems);
/** «Κίνηση όπλου». */
export const WMOVE = source<MoveRec>('wmove', moveCols, moveItems);
