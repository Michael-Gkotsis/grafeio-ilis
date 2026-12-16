// The list of sources: «what you count», with the fields each one offers.
//
// Purpose: `SOURCES` (every source by id), `sourceList`, `fieldIn` (a field of a source by key, the allowed list).
// Does NOT: make rows (srcPeople.ts, srcStatus.ts, srcDuty.ts, srcRegister.ts, srcDays.ts) or run a query (query.ts).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: one table that the engine, the registry test and (later) the screen all read, so a field is offered in one
//   place. A key that is not in `fields` (or in the `extra` fields the data made) is refused: a key from the user
//   is never used to read an object before it passes `fieldIn`.
// Covering tests: test/analytics-registry.test.ts, test/analytics-query.test.ts.
import { PEOPLE, CADRE } from './srcPeople';
import { STATUS, EXITS, CADRE_ABS_SRC, REQUESTS } from './srcStatus';
import { DUTIES, CADRE_DUTIES, CAPS } from './srcDuty';
import { ASSETS, ASSET_EVENTS, WEAPON_MOVES, NOTES } from './srcRegister';
import { HKAI, PAPERS, METRICS } from './srcDays';
import type { Source } from './srcCommon';
import type { FieldDef, SourceId } from './types';

/** Every source by id. */
export const SOURCES: Record<SourceId, Source> = {
  people: PEOPLE,
  cadre: CADRE,
  status: STATUS,
  cadreAbs: CADRE_ABS_SRC,
  requests: REQUESTS,
  duties: DUTIES,
  cadreDuties: CADRE_DUTIES,
  caps: CAPS,
  exits: EXITS,
  hkai: HKAI,
  assets: ASSETS,
  assetEvents: ASSET_EVENTS,
  weaponMoves: WEAPON_MOVES,
  notes: NOTES,
  papers: PAPERS,
  metrics: METRICS,
};
/** The sources in the order of the menu. */
export const sourceList = (): Source[] => Object.values(SOURCES);

/** The person behind a row as a group (L25.13b): never offered in a list, so a name is never a group; the screen maps the key to a name. */
const WHO_GROUP: FieldDef = { key: '$who', label: 'Άτομο', type: 'cat' };
const NUM_CELL = (key: string): FieldDef => ({ key, label: key, type: 'num' });
/**
 * The field `key` of `src`, or undefined. The static fields first, then the `extra` ones the rows brought (the ΗΚΑΙ
 * cells), then a key that starts with the source's `dynPrefix` (a number, empty when the data has no such cell).
 */
export function fieldIn(src: Source, key: string, extra?: FieldDef[]): FieldDef | undefined {
  return (
    src.fields.find((f) => f.key === key) ||
    (key === WHO_GROUP.key ? WHO_GROUP : undefined) ||
    extra?.find((f) => f.key === key) ||
    (src.dynPrefix && key.startsWith(src.dynPrefix) ? NUM_CELL(key) : undefined)
  );
}
