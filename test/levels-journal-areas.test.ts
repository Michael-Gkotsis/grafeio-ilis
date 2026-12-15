// L2.5: every table and every kv key has an area of the journal; the labels are Greek.
import { describe, expect, it } from 'vitest';
import { AREAS, AREA_OF_KV, AREA_OF_TABLE } from '../src/core/org/journalAreas';
import { KV_KEYS } from '../src/main/shared/db/kv';

describe('journal areas', () => {
  it('every kv key has an area, and no area is for a key that does not exist', () => {
    expect(Object.keys(AREA_OF_KV).sort()).toEqual([...KV_KEYS].sort());
  });
  it('every record table has an area, and every area is a known one', () => {
    expect(Object.keys(AREA_OF_TABLE).sort()).toEqual(['cap', 'guard', 'person', 'request', 'status']);
    for (const a of [...Object.values(AREA_OF_TABLE), ...Object.values(AREA_OF_KV)]) expect(AREAS).toHaveProperty(a);
  });
  it('the labels are Greek and every area is used', () => {
    for (const label of Object.values(AREAS)) expect(label).toMatch(/[Α-Ωα-ωά-ώ]/);
    const used = new Set([...Object.values(AREA_OF_TABLE), ...Object.values(AREA_OF_KV)]);
    expect([...used].sort()).toEqual(Object.keys(AREAS).sort());
  });
});
