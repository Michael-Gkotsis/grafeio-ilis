// Clashes between offices: one ΑΣΜ in the strength of two offices below the same unit (L3.6, pure).
//
// Purpose: `asmClashes` lists every ΑΣΜ that is in the strength of 2+ offices, with a row for each office; `clashLine` is the
//   sentence of one clash; `clashNames` the offices of a clash.
// Does NOT: read a copy (main `clashesOf` does), change a record or decide who wins (the unit sends an order, L3.5a).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: with one writer for each area (desks) changes never touch the same record; the only real clash BETWEEN offices is a
//   soldier who two companies both keep in their strength (Michael 8/12, option A: the higher office wins, so it asks which
//   office keeps him).
// Decisions: the key is `upperKey` of the trimmed ΑΣΜ (the roster import matches the same text); «in the strength» = `active`
//   (the caller drops men whose move took them out with `inStrength`); a man who joins after `today` is not counted yet;
//   a man in `state.gone` is not in `people`, so he never comes here; a man marked «Αποσπασμένος» (`attached`) serves in that office
//   for a time and stays in the strength of the office he came from (L3.7 «Απόσπαση»), so he is a clash only with two other offices.
// Covering test: test/levels-clashes.test.ts.
import { dm } from '../lib/dates';
import { upperKey } from '../lib/text';
import type { ISODate } from '../lib/dates';
import type { Person } from '../model/person';

/** The people of one office as the clash search reads them. `at` = the day its copy was made. */
export interface ClashOffice {
  id: string;
  name: string;
  people: Person[];
  at?: ISODate;
  /** L5.4: set for an office that is NOT a direct child: the direct child it sits under (orders go only to a direct child). */
  via?: { id: string; name: string };
  /** L6.6: an office with no app whose soldiers come from the list of its Excel form (no copy, no orders). */
  noApp?: true;
  /** L6 (gap B3): this is the OWN office (the unit or company that asks): its soldiers are checked too, fixed in the own Στρατιώτες. */
  own?: true;
}

/** One office that has the man in its strength. `name` = rank + last + first name. */
export interface ClashRow {
  officeId: string;
  officeName: string;
  pid: number;
  name: string;
  inOn?: ISODate;
  at?: ISODate;
  /** L3.7: he is seconded to this office («Αποσπασμένος»): not a clash with the office he came from. */
  attached?: boolean;
  /** L5.4: the office is not a direct child: no order goes to it; the direct child `viaName` fixes it. */
  viaId?: string;
  viaName?: string;
  /** L6.6: the office has no app: no order goes to it; its Excel form fixes it. */
  noApp?: true;
  /** The own office: no order goes to it; the user fixes it in the own Στρατιώτες. */
  own?: true;
}

/** One ΑΣΜ in 2+ offices; rows sorted by `inOn` (no date first, newest last). */
export interface AsmClash {
  asm: string;
  rows: ClashRow[];
}

/** The key of an ΑΣΜ, or '' when the person has none. */
export const asmKey = (asm: unknown): string => upperKey(typeof asm === 'string' ? asm.trim() : '');

const nameOf = (p: Person): string => [p.rank, p.last, p.first].filter(Boolean).join(' ');

/**
 * Every ΑΣΜ that is in the strength of two offices or more on `today`, sorted by ΑΣΜ. A man with no ΑΣΜ never clashes; one office
 * that holds the same ΑΣΜ twice is not a clash between offices.
 * @see test/levels-clashes.test.ts
 */
export function asmClashes(offices: readonly ClashOffice[], today: ISODate): AsmClash[] {
  const byAsm = new Map<string, ClashRow[]>();
  for (const o of offices) {
    const seen = new Set<string>();
    for (const p of o.people) {
      const key = asmKey(p.asm);
      if (!key || !p.active || seen.has(key) || (p.inOn && p.inOn > today)) continue;
      seen.add(key);
      const row: ClashRow = { officeId: o.id, officeName: o.name, pid: p.id, name: nameOf(p) };
      if (p.attached) row.attached = true;
      if (p.inOn) row.inOn = p.inOn;
      if (o.at) row.at = o.at;
      if (o.noApp) row.noApp = true;
      if (o.own) row.own = true;
      if (o.via) {
        row.viaId = o.via.id;
        row.viaName = o.via.name;
      }
      byAsm.set(key, [...(byAsm.get(key) ?? []), row]);
    }
  }
  return [...byAsm.entries()]
    .filter(([, rows]) => rows.filter((r) => !r.attached).length > 1)
    .map(([asm, rows]) => ({ asm, rows: [...rows].sort((a, b) => (a.inOn ?? '').localeCompare(b.inOn ?? '')) }))
    .sort((a, b) => a.asm.localeCompare(b.asm, 'el', { numeric: true }));
}

/** The office is named as «στο γραφείο «<name>»», like the other sentences of the levels (no accusative helper needed). */
const officeWord = (r: ClashRow): string =>
  'στο γραφείο «' + (r.officeName || 'χωρίς όνομα') + '»' + (r.inOn ? ' (από ' + dm(r.inOn) + ')' : '');

/** «ΑΣΜ 100222: ΣΤΡ ΠΑΠΑΣ ΓΙΑΝΝΗΣ είναι σε δύναμη στο γραφείο «1ος Λόχος» (από 02/12) και στο γραφείο «3ος Λόχος» (από 14/12).» */
export function clashLine(c: AsmClash): string {
  const words = c.rows.map(officeWord);
  const list = words.length > 1 ? words.slice(0, -1).join(', ') + ' και ' + words[words.length - 1] : words.join('');
  return 'ΑΣΜ ' + c.asm + ': ' + (c.rows[0]?.name ?? '') + ' είναι σε δύναμη ' + list + '.';
}
