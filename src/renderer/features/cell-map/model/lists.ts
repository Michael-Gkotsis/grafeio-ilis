// Name lists and other sheets on the screen «Χάρτης…» (step 5 of the template map): the pure part.
//
// Purpose: `PART_SHORT` (a column of a list in a few letters, for the cells of the picture and the summary), `partsOf`
//   (the columns a list offers) and `NO_ROOMS` (the lists with no settings).
// Does NOT: hold React state, talk to main, or decide what a list holds (core/excel-in/cellMapLists.ts).
// Owner layer: renderer/features/cell-map. Imports core only.
// Why: ported from main (#601, src/renderer/screens/cellMapLists.ts).
// Covering test: test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts.
import { LIST_PARTS, type ListPart } from '../../../../core/excel-in/cellMap';
import { isPlacePart } from '../../../../core/excel-in/cellMapBeds';
import { listGroups } from '../../../../core/excel-in/cellMapLists';

/** The lists «Άτομο λίστας» offers, in groups (with the rooms of the settings). */
export type ListGroups = ReturnType<typeof listGroups>;

/** The lists with no settings (tests, and a body drawn without them): no rooms. */
export const NO_ROOMS: ListGroups = listGroups({ rooms: { n: 0 } } as Parameters<typeof listGroups>[0]);

/** A column of a list in a few letters. */
export const PART_SHORT: Record<ListPart, string> = {
  who: 'βαθμός και όνομα',
  name: 'ονοματεπώνυμο',
  last: 'επώνυμο',
  first: 'όνομα',
  rank: 'βαθμός',
  aa: 'α/α',
  spec: 'Ο/Σ',
  father: 'πατρώνυμο',
  room: 'θάλαμος',
  phone: 'τηλέφωνο',
  asm: 'ΑΣΜ',
  si: 'Σ.Ι.',
  sub: 'ίλη / λόχος',
  from: 'από',
  to: 'έως',
  note: 'παρατηρήσεις',
  ret: 'ώρα επιστροφής',
  bed: 'κρεβάτι',
  locker: 'φοριαμός',
  whoSpec: 'βαθμός (Ο/Σ) και όνομα',
  wpn: 'αριθμός όπλου',
  own: 'δικό μου πεδίο',
};

/**
 * The columns of the list `state`: only a state list has «από» and «έως» (the days of the state); «Κρεβάτι» and
 * «Φοριαμός» are offered only when the office has a κάτοψη (`places`).
 */
export const partsOf = (state: string, places = false): readonly ListPart[] =>
  LIST_PARTS.filter(
    (part) => (state.startsWith('st:') || (part !== 'from' && part !== 'to')) && (places || !isPlacePart(part)),
  );
