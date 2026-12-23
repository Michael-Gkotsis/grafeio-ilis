// The sections «Στοιχεία», «Προσωπικά στοιχεία» and «Σημειώσεις» of a soldier's card.
//
// Purpose: `soldierInfo`, `soldierPrivate`, `soldierNotes`.
// Does NOT: decide which private rows are ticked (the pick does) or write anything private on its own.
// Owner layer: core/card (pure).
// Why: every value is the one the card of the screen shows (the same core functions).
// Covering test: test/person-card-core.test.ts.
import { drivenBy } from '../assets/vehicles';
import { heldBy, registry, type AssetRow } from '../assets/assets';
import { statusesOf } from '../duty/statuses';
import { daysBetween, type ISODate } from '../lib/dates';
import { dischargeDay } from '../leaves/discharge';
import { enlistOf, serveMonths } from '../leaves/service';
import { leaveSetOf } from '../leaves/sets';
import { noteLinks } from '../notes/notes';
import { isUnit } from '../model/mode';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { fieldsFor, ownPaper } from '../people/ownFields';
import { medNote, statusLbl } from '../people/kinds';
import { siOf } from '../people/si';
import { dischargeLabel, essoMonthsOf, personDischarge } from '../people/unitMode';
import { kvSection, col, privateSection, type Field } from './sections';
import { entryTable, type Entry } from './statusTable';
import { caps, day, touches } from './text';
import type { CardBlock, CardPrivate, SectionDef } from './types';

/** «G3A3 0000123»; several items are joined by commas. */
const item = (r: AssetRow, no = r.a.no) =>
  [r.a.type, no].filter(Boolean).join(' ') + ((r.a.qty || 0) > 1 ? ' ×' + r.a.qty : '');

/** Weapon, material and vehicle texts of a holder, from the register as the card of the screen reads it. */
export function heldTexts(s: AppState, p: { pid: number } | { cid: string }, weapon: string) {
  const h = 'pid' in p ? ({ k: 'person', pid: p.pid } as const) : ({ k: 'cadre', cid: p.cid } as const);
  const all = registry(s);
  const held = heldBy(all, h).filter((r) => r.cat?.kind !== 'vehicle');
  const second = held.filter((r) => r.cat?.kind === 'weapon' && !r.link).map((r) => item(r));
  const vehicles = [...new Set([...heldBy(all, h).filter((r) => r.cat?.kind === 'vehicle'), ...drivenBy(all, h)])];
  return {
    weapon: caps([weapon, ...second].filter(Boolean).join(', ')),
    material: caps(
      held
        .filter((r) => r.cat?.kind !== 'weapon')
        .map((r) => item(r))
        .join(', '),
    ),
    vehicle: caps(vehicles.map((r) => item(r, r.a.plate || r.a.no)).join(', ')),
  };
}

/** The own fields of the unit for one person: they start unticked, empty ones are not in the list. */
export const ownFieldRows = (s: AppState, who: 'p' | 'c', key: string): Field[] =>
  fieldsFor(s, who).map((f) => ({
    id: 'info.own:' + f.id,
    label: f.name,
    head: caps(f.name),
    value: ownPaper(f, key),
    off: true,
  }));

/** False for an ΕΠΟΠ or ΟΒΑ: he has no θητεία, and only a discharge day typed by hand. */
const conscript = (s: AppState, p: Person): boolean => leaveSetOf(p, s.settings.lists) === 'con';

/** The discharge day of the card, else the month «περίπου»; '' outside unit mode or when unknown. */
function discharge(s: AppState, p: Person): string {
  const d = dischargeDay(s, p);
  if (d) return day(d.on);
  if (!conscript(s, p)) return '';
  const m = personDischarge(p, essoMonthsOf(s.settings));
  return m ? caps(dischargeLabel(m)) : '';
}

/** «Στοιχεία». */
export function soldierInfo(s: AppState, p: Person): SectionDef | null {
  const unit = isUnit(s.settings);
  const held = heldTexts(s, { pid: p.id }, [p.wtype, p.weapon].filter(Boolean).join(' '));
  const con = conscript(s, p);
  const enlist = !unit ? null : con ? enlistOf(p, s) : p.enlist; // the ΕΣΣΟ of an ΕΠΟΠ is the one of his old θητεία
  const came = p.inOn ? day(p.inOn) + (p.came ? ' (' + caps(p.came) + ')' : '') : caps(p.came);
  const f = (id: string, label: string, head: string, value: string): Field => ({
    id: 'info.' + id,
    label,
    head,
    value,
  });
  return kvSection('info', 'Στοιχεία', 'ΣΤΟΙΧΕΙΑ', [
    f('phone', 'Τηλέφωνο', 'ΤΗΛΕΦΩΝΟ', caps(p.phone)),
    f('si', 'Σ.Ι.', 'Σ.Ι.', p.si ? caps(siOf(p, s.settings.lists).text) : ''),
    f('post', 'Πόστο', 'ΠΟΣΤΟ', caps(p.post)),
    f('role', 'Ρόλος', 'ΡΟΛΟΣ', caps(p.role)),
    f('eid', 'Ειδικότητα', 'ΕΙΔΙΚΟΤΗΤΑ', caps(p.eid)),
    f('dn', 'Δικαίωμα ΔΝ', 'ΔΙΚΑΙΩΜΑ ΔΝ', p.dn ? 'ΝΑΙ' : ''),
    f('enlist', 'Κατάταξη', 'ΚΑΤΑΤΑΞΗ', day(enlist || undefined)),
    f('serve', 'Θητεία', 'ΘΗΤΕΙΑ', unit && con ? serveMonths(p) + ' ΜΗΝΕΣ' : ''),
    f('came', 'Ήρθε', 'ΗΡΘΕ', came),
    f('disch', 'Απόλυση', 'ΑΠΟΛΥΣΗ', unit ? discharge(s, p) : ''),
    f('weapon', 'Όπλο', 'ΟΠΛΟ', held.weapon),
    f('material', 'Υλικό', 'ΥΛΙΚΟ', held.material),
    f('vehicle', 'Όχημα', 'ΟΧΗΜΑ', held.vehicle),
    ...ownFieldRows(s, 'p', 'p:' + p.id),
  ]);
}

/** «Προσωπικά στοιχεία»: every row is private. */
export function soldierPrivate(p: Person): SectionDef {
  const f = (id: string, label: string, head: string, value: string) => ({ id: 'priv.' + id, label, head, value });
  const parents = [p.momPhone && 'ΜΗΤΕΡΑ ' + p.momPhone, p.dadPhone && 'ΠΑΤΕΡΑΣ ' + p.dadPhone];
  return privateSection('priv', 'Προσωπικά στοιχεία', 'ΠΡΟΣΩΠΙΚΑ ΣΤΟΙΧΕΙΑ', [
    f('amka', 'ΑΜΚΑ', 'ΑΜΚΑ', caps(p.amka)),
    f('afm', 'ΑΦΜ', 'ΑΦΜ', caps(p.afm)),
    f('iban', 'IBAN', 'IBAN', caps(p.iban)),
    f('blood', 'Ομάδα αίματος', 'ΟΜΑΔΑ ΑΙΜΑΤΟΣ', caps(p.blood)),
    f('religion', 'Θρήσκευμα', 'ΘΡΗΣΚΕΥΜΑ', caps(p.religion)),
    f('resid', 'Κατοικία', 'ΚΑΤΟΙΚΙΑ', caps(p.resid)),
    f('parents', 'Τηλέφωνα γονέων', 'ΤΗΛ. ΓΟΝΕΩΝ', parents.filter(Boolean).join(', ')),
    f('email', 'E-mail', 'E-MAIL', caps([p.email, p.relEmail].filter(Boolean).join(', '))),
  ]);
}

/** The notes of one person that the range holds: notes of the app and (soldiers) the free text of the card. */
function notesBlocks(s: AppState, who: { pid: number } | { cid: string }, own: string, range: [ISODate, ISODate]) {
  const list = (s.notes || [])
    .filter((n) => {
      const l = noteLinks(n);
      return ('pid' in who ? l.pids.includes(who.pid) : l.cids.includes(who.cid)) && touches(range, n.at);
    })
    .sort((a, b) => b.at.localeCompare(a.at));
  return { list, own: caps(own) };
}

/** The table of general notes plus the free text of the card. */
export function generalNotes(
  s: AppState,
  who: { pid: number } | { cid: string },
  own: string,
  range: [ISODate, ISODate],
): { empty: boolean; count: number; blocks: () => CardBlock[] } {
  const n = notesBlocks(s, who, own, range);
  return {
    empty: !n.list.length && !n.own,
    count: n.list.length + (n.own ? 1 : 0),
    blocks: () => [
      { t: 'sec', title: 'ΣΗΜΕΙΩΣΕΙΣ' },
      ...(n.own ? [{ t: 'wide', label: 'ΚΑΡΤΕΛΑ', text: n.own } as CardBlock] : []),
      ...(n.list.length
        ? [
            {
              t: 'table',
              cols: [col('ΜΕΡΑ', 8), col('ΣΗΜΕΙΩΣΗ', 40, 'l')],
              rows: n.list.map((x) => [day(x.at), caps(x.text)]),
            } as CardBlock,
          ]
        : []),
    ],
  };
}

/** «Σημειώσεις υγείας» (the «μόνο σημείωση» medical kinds) and «Σημειώσεις», both private. */
export function soldierNotes(s: AppState, p: Person, range: [ISODate, ISODate]): SectionDef {
  const lists = s.settings.lists;
  const health: Entry[] = statusesOf(s.statuses, p.id)
    .filter((x) => !x.pending && medNote(x, lists) && touches(range, x.from, x.open ? '9999-12-31' : x.to))
    .map((x) => ({
      from: x.from,
      to: x.to,
      open: x.open,
      days: x.open ? '' : daysBetween(x.from, x.to),
      kind: caps(statusLbl(x, lists)),
      note: caps(x.note),
    }));
  const general = generalNotes(s, { pid: p.id }, p.notes, range);
  const priv: CardPrivate[] = [
    { id: 'notes.health', label: 'Σημειώσεις υγείας', empty: !health.length, count: health.length },
    { id: 'notes.notes', label: 'Σημειώσεις', empty: general.empty, count: general.count },
  ];
  return {
    id: 'notes',
    label: 'Σημειώσεις',
    items: [],
    private: priv,
    blocks: (has) => [
      ...(has('notes.health') && health.length
        ? [{ t: 'sec', title: 'ΣΗΜΕΙΩΣΕΙΣ ΥΓΕΙΑΣ' } as CardBlock, entryTable(health)]
        : []),
      ...(has('notes.notes') && !general.empty ? general.blocks() : []),
    ],
  };
}
