// The tab «Χωρίς κρεβάτι» of a total: who has none, with his office.
//
// Purpose: `TotalNoBedTab` = search and the list, drawn in parts.
// Does NOT: give a bed (the total is read only) or count (model/total.ts).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-total.test.ts.
import { OfficeTag } from '../../../entities/person';
import type { OfficeState } from '../../../../core/outs/homeStates';
import { useNav } from '../../../shared/model';
import { TotalList, type TotalRow } from '../../../widgets/office-table';
import type { Kinds } from '../model/kinds';
import { totalNoBed } from '../model/total';

interface Props {
  offices: OfficeState[];
  kinds: Kinds;
  query: string;
  onQuery: (q: string) => void;
}

export function TotalNoBedTab({ offices, kinds, query, onQuery }: Props) {
  const nav = useNav();
  const card = (who: string) => (who.startsWith('p:') ? nav.openPerson(+who.slice(2)) : nav.openCadre(who.slice(2)));
  const rows: TotalRow[] = totalNoBed(offices, query, kinds).map((r) => ({
    key: r.who,
    cells: [
      <>
        <button type="button" className="rooms__link" onClick={() => card(r.who)}>
          {r.name}
        </button>
        <OfficeTag sub={r.office} />
      </>,
      r.room,
    ],
  }));
  return (
    <div className="rooms__nobed">
      <input
        className="ui-input rooms__find"
        type="search"
        placeholder="Όνομα, βαθμός ή ΑΣΜ"
        aria-label="Αναζήτηση"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
      />
      <TotalList
        key={query + kinds.s + kinds.c}
        heads={['Όνομα', 'Θάλαμος']}
        rows={rows}
        step={50}
        empty={query ? 'Δεν βρέθηκε κανείς.' : 'Όλοι έχουν κρεβάτι.'}
      />
    </div>
  );
}
