// «Τι σημαίνει»: «Δεν μετρά» names only what is left out, and no column says a sentence twice.
import { describe, expect, it } from 'vitest';
import { catalogueOf, type ColText, type ThingKey } from '../src/core/tableview';
import { THINGS, thingCols } from '../src/core/tableview/things/catalogue';
import { world } from './support/tableview-world';

const s = world();
const cols: ColText[] = [...catalogueOf(s), ...(Object.keys(THINGS) as ThingKey[]).flatMap((of) => thingCols(s, of))];

/** A sentence ends at a full stop before a capital or «; «Σ.Ι.» inside a sentence gives only short pieces. */
const sentences = (c: ColText): string[] =>
  [c.means, c.how, c.not, c.days, c.ahead]
    .flatMap((t) => (t ? t.split(/\.\s+(?=[Α-ΩΆ-Ώ«])/) : []))
    .map((t) => t.replace(/\.$/, ''))
    .filter((t) => t.length > 12);

describe('the texts of the columns', () => {
  it('starts no «Δεν μετρά» with «Δεν» or «Αρνητικός»', () => {
    const bad = cols.filter((c) => /^(Δεν|Αρνητικός)/.test(c.not ?? '')).map((c) => c.id + ': ' + c.not);
    expect(bad).toEqual([]);
  });

  it('says no sentence twice in one column', () => {
    const twice = cols.flatMap((c) => {
      const all = sentences(c);
      return all.filter((t, i) => all.indexOf(t) !== i).map((t) => c.id + ': ' + t);
    });
    expect(twice).toEqual([]);
  });
});
