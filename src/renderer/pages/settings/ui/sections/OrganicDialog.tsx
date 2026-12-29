// «Ποιοι είναι οργανικοί…»: the men of the unit who have the same ΕΣΣΟ as the hosted series (Michael 29/12).
//
// Purpose: `OrganicDialog` = a search and a tick list of the men in strength of the series; a ticked man is organic from the start.
// Does NOT: save (`useCentre.setOwn` runs ONE `setSettings`) or decide who is a guest (core/esso/guests.ts does).
// Owner layer: renderer/pages/settings.
// Why: the app tells a guest by his ΕΣΣΟ, so an organic man of the same series was a guest until «Τέλος ΕΣΣΟ…».
// Covering test: test/hybrid-organic.test.ts.
import { useMemo, useState } from 'react';
import type { GuestEsso } from '../../../../../core/model/documents';
import type { AppState } from '../../../../../core/model/state';
import { guestWord } from '../../../../../core/esso/guests';
import { Button, Dialog } from '../../../../shared/ui';
import { tipProps } from '../../../../shared/lib/fieldTips';
import { seriesMen } from '../../model/essoEnd';
import { stayRooms } from '../../model/essoStay';
import { RoomTicks } from './RoomTicks';

export function OrganicDialog(p: {
  state: AppState;
  g: GuestEsso;
  onClose: () => void;
  onSave: (ids: number[]) => unknown;
}) {
  const { state, g, onClose, onSave } = p;
  const [query, setQuery] = useState('');
  const men = useMemo(() => seriesMen(state.people, { s: g.s, y: g.y }), [state.people, g.s, g.y]);
  // a man of the list who is out of the strength now keeps his mark: he is not in the ticks, he is added at the save
  const away = (g.own ?? []).filter((id) => !men.some((m) => m.id === id));
  const [ticked, setTicked] = useState<ReadonlySet<number>>(
    () => new Set(men.filter((m) => g.own?.includes(m.id)).map((m) => m.id)),
  );
  const save = () => {
    onSave([...ticked, ...away]);
    onClose();
  };
  return (
    <Dialog
      title={'Οργανικοί με ' + guestWord(g)}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={save}>Αποθήκευση</Button>
        </>
      }
    >
      <div className="field">
        <label className="field__label" htmlFor="og-q" {...tipProps('centre.own')}>
          Ποιοι ανήκουν στη μονάδα;
        </label>
        <input
          id="og-q"
          className="ui-input"
          placeholder="Αναζήτηση (όνομα, ΑΣΜ, θάλαμος)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <span className="field__help">
          Όσους τσεκάρεις μετρούν στην οργανική. Οι υπόλοιποι ήρθαν με την ΕΣΣΟ. Τσεκαρισμένοι: {ticked.size} από{' '}
          {men.length}.
        </span>
      </div>
      <RoomTicks rooms={stayRooms(men, query, state.settings)} ticked={ticked} onTick={setTicked} />
    </Dialog>
  );
}
