// Weapons: the second weapons of the register («Μητρώο»), shown as lines under the person on the screen and in the Excel.
//
// Purpose: `secondWeapons` (who has which second weapon), `secondText` (ΕΝΤΟΣ / ΕΚΤΟΣ / ΑΠΩΝ of one), `secondShown` (in
//   which filters it shows) and `weaponMatchX` (the screen shows a person also when only a second weapon fits the filter).
// Does NOT: change a weapon (they change in the register), count them in the strength or write the Excel (weaponSheets.ts).
// Owner layer: core/weapons (no fs, no Electron, no React); imports weaponInfo.ts and weaponKeys.ts.
// Why: a person can hold more than one weapon in the register; the main weapon is the line of the person, the others
//   are read-only lines below it with the same in/out logic (repair, away on duty, armed duty) (Michael 18/11, #367).
// Covering test: test/audit-1811-phase4.test.ts.
import type { Asset } from '../model/assets';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { upper } from '../lib/text';
import { REPAIR_KEY, isWeaponCat, weaponCats, weaponMatch, type WeaponFilter, type WeaponInfo } from './weaponInfo';
import { weaponKey } from './weaponKeys';

const collator = new Intl.Collator('el', { sensitivity: 'base', numeric: true });

/**
 * The second weapons: register entries of a weapon category, charged to a person of the roster, with a number that is
 * nobody's main weapon (those show in the line of the person). Not deleted and not «προς διαγραφή». pid → entries,
 * sorted by type and number.
 */
export function secondWeapons(
  s: Pick<AppState, 'people' | 'settings'> & Partial<Pick<AppState, 'assets' | 'cadreList'>>,
): Map<number, Asset[]> {
  const m = new Map<number, Asset[]>();
  if (!s.assets?.length) return m;
  const cats = weaponCats(s);
  const prim = new Set<string>();
  const ids = new Set<number>();
  for (const p of s.people) {
    ids.add(p.id);
    const k = weaponKey(p.weapon);
    if (k) prim.add(k);
  }
  for (const c of s.cadreList || []) {
    const k = weaponKey(c.weapon);
    if (k) prim.add(k);
  }
  const seen = new Set<string>();
  for (const a of s.assets) {
    if (
      a.gone ||
      a.state === 'writeoff' ||
      !isWeaponCat(cats, a.cat) ||
      a.holder?.k !== 'person' ||
      !ids.has(a.holder.pid)
    )
      continue;
    const k = weaponKey(a.no);
    if (!k || prim.has(k) || seen.has(a.holder.pid + '|' + k)) continue;
    seen.add(a.holder.pid + '|' + k);
    const l = m.get(a.holder.pid);
    if (l) l.push(a);
    else m.set(a.holder.pid, [a]);
  }
  for (const l of m.values()) l.sort((x, y) => collator.compare(x.type, y.type) || collator.compare(x.no, y.no));
  return m;
}
/** ΕΝΤΟΣ / ΕΚΤΟΣ of a second weapon, in the order of the main one: repair, duty outside the camp (ΑΠΩΝ), armed duty (ΕΚΤΟΣ), else ΕΝΤΟΣ. */
export const secondText = (
  p: Pick<Person, 'id' | 'active'>,
  a: Pick<Asset, 'state' | 'why'>,
  info: WeaponInfo,
): string =>
  a.state === 'repair' || a.state === 'immobile'
    ? 'ΕΚΤΟΣ: ' + upper(REPAIR_KEY + (a.why ? ': ' + a.why : ''))
    : info.away.has(p.id)
      ? 'ΑΠΩΝ: ' + info.away.get(p.id)
      : info.out.has(p.id)
        ? 'ΕΚΤΟΣ: ' + info.out.get(p.id)
        : p.active
          ? 'ΕΝΤΟΣ'
          : '';
/**
 * In which filters the second weapons of a person show: all, with a weapon (in the strength), to hand in (out of the
 * strength); «out of the rack» and «away» only those that are there. In the others (without a weapon, unarmed, same
 * number) they do not.
 */
export function secondShown(
  f: WeaponFilter,
  p: Pick<Person, 'id' | 'active'>,
  a: Pick<Asset, 'state' | 'why'>,
  info: WeaponInfo,
): boolean {
  if (f === 'return') return !p.active;
  if (!p.active) return false;
  if (f === 'all' || f === 'with') return true;
  if (f === 'out') return secondText(p, a, info).startsWith('ΕΚΤΟΣ');
  if (f === 'away') return secondText(p, a, info).startsWith('ΑΠΩΝ');
  return false;
}
/**
 * Screen «Οπλισμός»: the line of the person shows also when only a second weapon fits the filter (e.g. the second is
 * in repair → «Εκτός οπλοβαστού»). In the Excel then only the line of the second weapon is written.
 */
export const weaponMatchX = (f: WeaponFilter, p: Person, info: WeaponInfo, sec: Map<number, Asset[]>) =>
  weaponMatch(f, p, info) || (sec.get(p.id) || []).some((a) => secondShown(f, p, a, info));
