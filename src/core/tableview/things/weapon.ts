// The records of «Όπλο» (one weapon of the register) and «Κίνηση όπλου» (one exit of a weapon from the rack).
//
// Purpose: `WEAPON`, `WMOVE` = columns and records.
// Does NOT: show material or vehicles, or the note of a move (free text).
// Owner layer: core/tableview/things (pure).
// Why: the weapons are those of «Οπλισμός» (the register), and «Εκτός τώρα» uses `weaponsOut`, like that screen.
// Covering test: test/tableview-things.test.ts.
import { dayOrd, type ISODate } from '../../lib/dates';
import { registry, type AssetRow } from '../../assets/assets';
import { cadreOf, cadreSeats, personMap } from '../../duty/indexes';
import type { Person } from '../../model/person';
import type { WeaponMove } from '../../model/records';
import type { AppState } from '../../model/state';
import { weaponKey } from '../../weapons/weaponKeys';
import { weaponInfo, weaponsOut } from '../../weapons/weaponInfo';
import { PAGE } from '../columnsMeta';
import { fmtDayName } from '../fmt';
import type { CellV } from '../types';
import type { Listed } from '../whoCommon';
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

interface WeaponRec extends ThingRec {
  s: AppState;
  r: AssetRow;
  holder: string | null;
  p?: Person;
  /** The cadre member who holds it. */
  hcid?: string;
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
  const pm = personMap(s.people);
  const seats = cadreSeats(s);
  const now = ref === when.today;
  const info = now ? weaponInfo(s, when.today, hhmm(when.now)) : null;
  const outIds = new Set(info ? weaponsOut([...s.people, ...seats], info).map((p) => p.id) : []);
  const cadrePid = new Map(seats.flatMap((p): [string, number][] => (p.cid ? [[p.cid, p.id]] : [])));
  const log = (s.weaponLog || []).filter((m) => m.outDay >= from && m.outDay <= to);
  return registry(s)
    .filter((r) => r.cat?.kind === 'weapon' && !r.a.gone)
    .map((r): WeaponRec => {
      const h = r.a.holder;
      const c = h?.k === 'cadre' ? (s.cadreList || []).find((x) => x.id === h.cid) : undefined;
      const p = h?.k === 'person' ? pm.get(h.pid) : undefined;
      const link = r.link;
      const pid = link ? (link.k === 'person' ? link.pid : cadrePid.get(link.cid)) : undefined;
      const k = weaponKey(r.a.no);
      const holder = p || c;
      return {
        key: r.key,
        label: r.a.no || '—',
        ...(p ? { p } : {}),
        ...(c ? { hcid: c.id } : {}),
        s,
        r,
        holder: holder ? (holder.last + ' ' + holder.first).trim() : h?.k === 'unit' || h?.k === 'ext' ? h.name : null,
        out: now ? pid != null && outIds.has(pid) : null,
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
    ...soldierOwnCols<WeaponRec>('weapon', s),
  ];
}

interface MoveRec extends ThingRec {
  m: WeaponMove;
  p?: Person;
  /** Days from the exit to the entry, both counted; still out: up to today. */
  days: number;
  s: AppState;
}

function moveItems({ s, when, from, to }: ThingCtx): MoveRec[] {
  const pm = personMap(s.people);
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
      };
    });
}

const cell = (v: string | undefined): CellV => v || null;

const moveCols = (s: AppState): ThingCol<MoveRec>[] => [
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
  ...soldierOwnCols<MoveRec>('wmove', s),
];

/** «Όπλο». */
export const WEAPON = source<WeaponRec>('weapon', weaponCols, weaponItems);
/** «Κίνηση όπλου». */
export const WMOVE = source<MoveRec>('wmove', moveCols, moveItems);
