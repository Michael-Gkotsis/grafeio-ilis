// Shared parts of the section builders: how a section is made from its rows, and the common table shapes.
//
// Purpose: `section` (a list section with one ordinary row), `col`, `kvSection`, `privateSection`.
// Does NOT: know soldiers or cadre.
// Owner layer: core/card (pure).
// Why: every section has the same rule: a row with no data is not in the window, a private row stays and says «empty».
// Covering test: test/person-card-core.test.ts.
import type { CardBlock, CardCol, CardItem, CardPrivate, SectionDef } from './types';

/** A table column: heading, width in 48ths, alignment (centre by default). */
export const col = (head: string, span: number, align: 'l' | 'c' = 'c'): CardCol => ({ head, span, align });

/** What a list section is made of. `on` false = not ticked at the start. */
export interface ListSpec {
  id: string;
  label: string;
  item: string;
  count: number;
  on?: boolean;
  /** The blocks of the list when it is ticked. */
  blocks: () => CardBlock[];
}

/** A section with one row «the list»; null when the list is empty. */
export function listSection(x: ListSpec): SectionDef | null {
  if (!x.count) return null;
  const id = x.id + '.list';
  return {
    id: x.id,
    label: x.label,
    items: [{ id, label: x.item, count: x.count, on: x.on !== false }],
    private: [],
    blocks: (has) => (has(id) ? x.blocks() : []),
  };
}

/** One field of a «label: value» section. `value` '' = no data. */
export interface Field {
  id: string;
  label: string;
  head: string;
  value: string;
  off?: boolean;
}

/** A section of «label: value» pairs: one row in the window for each field that has a value. */
export function kvSection(id: string, label: string, title: string, fields: Field[]): SectionDef | null {
  const full = fields.filter((f) => f.value);
  if (!full.length) return null;
  const items: CardItem[] = full.map((f) => ({ id: f.id, label: f.label, on: !f.off }));
  return {
    id,
    label,
    items,
    private: [],
    blocks: (has) => {
      const pairs = full.filter((f) => has(f.id)).map((f): [string, string] => [f.head, f.value]);
      return pairs.length
        ? [
            { t: 'sec', title },
            { t: 'kv', pairs },
          ]
        : [];
    },
  };
}

/** A section of private fields: every row is listed (empty ones are marked), only the ticked ones with a value are written. */
export function privateSection(id: string, label: string, title: string, fields: Omit<Field, 'off'>[]): SectionDef {
  const priv: CardPrivate[] = fields.map((f) => ({ id: f.id, label: f.label, empty: !f.value }));
  return {
    id,
    label,
    items: [],
    private: priv,
    blocks: (has) => {
      const pairs = fields.filter((f) => f.value && has(f.id)).map((f): [string, string] => [f.head, f.value]);
      return pairs.length
        ? [
            { t: 'sec', title },
            { t: 'kv', pairs },
          ]
        : [];
    },
  };
}
