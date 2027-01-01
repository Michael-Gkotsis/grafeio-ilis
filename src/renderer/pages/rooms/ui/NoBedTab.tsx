// The tab «Χωρίς κρεβάτι»: who has none, and «Βρες κρεβάτι».
//
// Purpose: `NoBedTab` = search and a list with the θάλαμος of each; the button opens a drawing with the man chosen.
// Does NOT: give a bed (the drawing does).
// Owner layer: renderer/pages/rooms. Covering test: test/rooms-people.test.ts.
import { useState } from 'react';
import { useNav, useReadOnly, useStore } from '../../../shared/model';
import { Button } from '../../../shared/ui';
import type { Kinds } from '../model/kinds';
import { noBedRows } from '../model/overview';

export function NoBedTab({ kinds }: { kinds: Kinds }) {
  const { state } = useStore();
  const nav = useNav();
  const ro = useReadOnly('order');
  const [query, setQuery] = useState('');
  const rows = noBedRows(state, query, kinds);
  const card = (who: string) => (who.startsWith('p:') ? nav.openPerson(+who.slice(2)) : nav.openCadre(who.slice(2)));
  return (
    <div className="rooms__nobed">
      <input
        className="ui-input rooms__find"
        type="search"
        placeholder="Όνομα, βαθμός ή ΑΣΜ"
        aria-label="Αναζήτηση"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {rows.length ? (
        <table className="rooms__table">
          <thead>
            <tr>
              <th>Όνομα</th>
              <th>Θάλαμος</th>
              <th aria-label="Ενέργεια" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.who}>
                <td>
                  <button type="button" className="rooms__link" onClick={() => card(r.who)}>
                    {r.name}
                  </button>
                </td>
                <td>{r.room}</td>
                <td>
                  {!ro && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={r.go === undefined}
                      why="Δεν υπάρχει ελεύθερο κρεβάτι σε σχέδιο"
                      onClick={() => nav.set({ rmId: r.go, rmWho: r.who, rmTab: undefined })}
                    >
                      Βρες κρεβάτι
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>{query ? 'Δεν βρέθηκε κανείς.' : 'Όλοι έχουν κρεβάτι.'}</p>
      )}
    </div>
  );
}
