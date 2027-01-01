// «Δήλωσε κατάσταση» when only the cadre is open («Στρατιώτες» closed): who, then the cadre status window.
//
// Purpose: `CadreDeclare` lists the active στελέχη with a search box; a press (or Enter when one is left) opens the
//   `StatusDialog` of that member.
// Does NOT: write anything itself (StatusDialog does, with the command the card uses) or decide when it opens
//   (app/Overlays.tsx does).
// Owner layer: renderer/features/cadre-edit. Why: `nav.declare` asks for a soldier; with that side closed it asks for a
//   cadre member instead.
// Covering test: test/closed-settings.test.ts.
import { useState } from 'react';
import { cadreSearch, cadreStateOn } from '../../../../core/cadre/cadre';
import { screenCadre } from '../../../../core/cadre/rankOrder';
import type { Cadre } from '../../../../core/model/cadreRecord';
import { rankTxt } from '../../../../core/people/ranks';
import { upper } from '../../../../core/lib/text';
import { useStore } from '../../../shared/model';
import { Dialog } from '../../../shared/ui';
import { StatusDialog } from './StatusDialog';
import './cadreDeclare.css';

/** One cadre member: rank, name and what they are today. */
function CadreOption({ c, status, onPick }: { c: Cadre; status: string | undefined; onPick: () => void }) {
  return (
    <li>
      <button type="button" className="picker__opt cdeclare__opt" onClick={onPick}>
        <div>
          {[rankTxt(c), upper(c.last), upper(c.first)].filter(Boolean).join(' ')}
          {status && <small>{status}</small>}
        </div>
      </button>
    </li>
  );
}

/** The list of στελέχη, then the status window of the one picked. */
export function CadreDeclare({ onClose }: { onClose: () => void }) {
  const { state, today } = useStore();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<Cadre | null>(null);
  if (picked) return <StatusDialog c={picked} onClose={onClose} />;
  const list = screenCadre(
    state.cadreList.filter((c) => c.active),
    state.settings.lists,
  ).filter((c) => cadreSearch(c, q, state.ownFields));
  return (
    <Dialog title="Δήλωσε κατάσταση" onClose={onClose} dirty={false}>
      <input
        type="search"
        className="ui-input"
        aria-label="Αναζήτηση"
        placeholder="Όνομα ή βαθμός"
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && list.length === 1) {
            e.preventDefault();
            setPicked(list[0]);
          }
        }}
      />
      <ul className="cdeclare">
        {list.map((c) => (
          <CadreOption key={c.id} c={c} status={cadreStateOn(state, c.id, today)?.label} onPick={() => setPicked(c)} />
        ))}
      </ul>
    </Dialog>
  );
}
