// People search for the renderer: accent-free, look-alike Latin letters, Latin typing for Greek names.
// Purpose: `searchPeople(people, query)` for Ctrl+K and every person picker; the index is built once per people array.
// Does NOT: touch React, the store or storage, and never returns inactive people.
// Owner layer: renderer/entities/person. Why: it is the person entity's search; pure, so it needs no store or nav.
// Covering test: test/ux-names.test.ts and test/notes.test.ts (Ctrl+K search), test/screens-main.test.ts (pickers).
import { normGreek, translit, collator, norm } from '../../../../shared/text';
import { roomSearch, type Person, type RoomsIn } from '../../../../shared/domain';
import type { OwnField } from '../../../../core/model/ownField';
import { ownHit, ownWords } from '../../../../core/people/ownSearch';

interface Indexed {
  p: Person;
  key: string;
  lat: string;
}

// WeakMap: the index dies with the people array, and an unchanged array (same reference after a sync) reuses it.
// The own room names are in the index (PR 2.29), so it is rebuilt when they change (`sig`).
const indexCache = new WeakMap<Person[], { sig: string; index: Indexed[] }>();

/** The searched words of the card itself (no own fields). */
const baseKey = (p: Person, st?: RoomsIn): string =>
  normGreek(
    [
      p.last,
      p.first,
      p.father,
      p.asm,
      roomSearch(st, p.room),
      p.rank,
      p.origin,
      p.role,
      p.post,
      p.spec,
      p.essos,
      p.sub,
      p.matro,
      p.resid,
      p.momPhone,
      p.dadPhone,
    ]
      .filter(Boolean)
      .join(' '),
  );

/** The own words of a person of the list (a cadre member in a picker list carries `cid`). */
const ownOf = (own: readonly OwnField[] | undefined) => {
  const p = ownWords(own, 'p');
  const c = ownWords(own, 'c');
  return (x: Person): string => (x.cid ? c.get('c:' + x.cid) : p.get('p:' + x.id)) ?? '';
};

function indexOf(people: Person[], st?: RoomsIn): Indexed[] {
  const sig = JSON.stringify(st?.rooms?.names ?? '');
  const cached = indexCache.get(people);
  if (cached && cached.sig === sig) return cached.index;
  // Family fields (PR 2.31: mother's name, residence, parents' phones) too. Rank, role, post, specialty and ESSO are searchable too: «θαλαμαρχ», «ΚΨΜ», «2026 Γ» (for the saved lists).
  const index = people
    .filter((p) => p.active)
    .map((p) => ({ p, key: baseKey(p, st), lat: translit(p.last + ' ' + p.first) }));
  index.sort((a, b) => collator.compare(a.p.last, b.p.last) || collator.compare(a.p.first, b.p.first));
  indexCache.set(people, { sig, index });
  return index;
}

/**
 * Active people matching every word of `q` (accent-free), or whose Latin spelling contains the query.
 * Names that start with the first word come first. An empty query returns everyone, sorted by name.
 * @param people - `state.people`; the same array reference reuses the cached index
 * @param q - what the user typed, any case, Greek or Latin
 * @param st - the settings: a room is found by «Θ4» and by its own name (optional)
 * @param own - `state.ownFields`: the words of the own fields of a person are found too; a man found only by them
 *   comes after the others (optional)
 * @see test/ux-names.test.ts, test/own-fields-find.test.ts
 */
export function searchPeople(people: Person[], q: string, st?: RoomsIn, own?: readonly OwnField[]): Person[] {
  const idx = indexOf(people, st);
  const raw = norm(q.trim());
  const n = normGreek(q.trim());
  if (!n) return idx.map((x) => x.p);
  const parts = n.split(/\s+/);
  const words = ownOf(own);
  return idx
    .flatMap((x) => {
      const plain = x.lat.includes(raw) || parts.every((t) => x.key.includes(t));
      if (!plain) {
        const more = words(x.p);
        if (!more || !parts.every((t) => x.key.includes(t) || more.includes(t))) return [];
      }
      return [{ p: x.p, sc: x.key.startsWith(parts[0]) ? 0 : plain ? 1 : 2 }];
    })
    .sort((a, b) => a.sc - b.sc)
    .map((x) => x.p);
}

/**
 * For a man `searchPeople` found only because of an own field: «Επάγγελμα: Ηλεκτρολόγος», else ''.
 */
export function ownSearchHit(p: Person, q: string, st?: RoomsIn, own?: readonly OwnField[]): string {
  const raw = norm(q.trim());
  const parts = normGreek(q.trim()).split(/\s+/).filter(Boolean);
  if (!own?.length || !parts.length || translit(p.last + ' ' + p.first).includes(raw)) return '';
  const key = baseKey(p, st);
  const rest = parts.filter((t) => !key.includes(t));
  return rest.length ? ownHit(own, p.cid ? 'c:' + p.cid : 'p:' + p.id, rest) : '';
}
