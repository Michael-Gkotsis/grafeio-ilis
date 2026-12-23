// «Νέα προβολή»: what a line is, which columns to start from or which view, and the name.
//
// Purpose: `NewViewDialog`.
// Does NOT: hold the lists of choices (model/newView.ts) or send the command (model/useViewActions.ts).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-views-screen.test.ts.
import { useState } from 'react';
import { roomCfg } from '../../../../core/model/settingsAccess';
import { THINGS, type LineGroup, type TableDef, type ThingKey } from '../../../../core/tableview';
import { viewNameProblem, VIEW_NAME_MAX, type SavedView } from '../../../../core/tableview/savedView';
import { useStore } from '../../../shared/model';
import { Button, Dialog, Select } from '../../../shared/ui';
import { firstTicks, newDef, otherGroups, rowOf, sectionsFor, tilesFor, type Tile } from '../model/newView';
import type { PageView } from '../model/savedViews';
import { thingTileText } from '../model/shownViews';
import { offeredThings } from '../model/things';

/** Props of `NewViewDialog`. */
export interface NewViewDialogProps {
  list: PageView[];
  mine: readonly SavedView[];
  desk: string;
  hasOffices: boolean;
  /** The table is over the offices below, so columns of one office only cannot be shown. */
  allOffices: boolean;
  /** Offices below, for the count of «Γραφείο». */
  offices: number;
  onCreate: (name: string, def: TableDef, every: boolean) => Promise<boolean>;
  onClose: () => void;
}

function useCounts(offices: number): Partial<Record<Tile['id'], string>> {
  const { state } = useStore();
  return {
    person: String(state.people.filter((p) => p.active).length),
    room: String(roomCfg(state.settings).n),
    group: 'Βαθμός, ΕΣΣΟ…',
    day: 'Ημερολόγιο',
    office: String(offices),
    thing: thingTileText(state),
  };
}

/** The window. */
export function NewViewDialog(p: NewViewDialogProps) {
  const { state } = useStore();
  // why: «Στρατιώτης» is not offered when the soldiers are closed
  const [tile, setTile] = useState<Tile['id']>(() => tilesFor(state, p.hasOffices)[0]?.id ?? 'day');
  const [group, setGroup] = useState<LineGroup | ''>('');
  const [thing, setThing] = useState<ThingKey | ''>('');
  const [ticks, setTicks] = useState<string[]>(() => firstTicks(state, rowOf(state, tile, '')));
  const [from, setFrom] = useState('');
  const [name, setName] = useState('');
  const [tried, setTried] = useState(false);
  const counts = useCounts(p.offices);
  const row = rowOf(state, tile, group, thing);
  const source = p.list.find((v) => v.id === from);
  const problem = viewNameProblem(name, p.mine, p.desk);
  const pick = (id: Tile['id']) => {
    setTile(id);
    setTicks(firstTicks(state, rowOf(state, id, group, thing)));
  };
  const pickThing = (of: ThingKey) => {
    setThing(of);
    setTicks(firstTicks(state, { by: 'thing', of }));
  };
  const done = async () => {
    setTried(true);
    if (problem) return;
    const def = source ? source.def : newDef(state, row, ticks, p.allOffices);
    const every = source ? source.every && p.hasOffices : tile === 'office';
    if (await p.onCreate(name.trim(), def, every)) p.onClose();
  };
  return (
    <Dialog
      title="Νέα προβολή"
      size="lg"
      onClose={p.onClose}
      footer={
        <>
          <Button variant="outline" onClick={p.onClose}>
            Άκυρο
          </Button>
          <Button onClick={done}>Φτιάξε τον πίνακα</Button>
        </>
      }
    >
      <fieldset className="tv__new-part" disabled={!!source}>
        <legend className="field__label">Τι είναι μια γραμμή του πίνακα</legend>
        <div className="tv__tiles">
          {tilesFor(state, p.hasOffices).map((t) => (
            <button
              key={t.id}
              type="button"
              className="tv__tile"
              aria-pressed={tile === t.id}
              onClick={() => pick(t.id)}
            >
              <b>{t.label}</b>
              <span>{counts[t.id]}</span>
            </button>
          ))}
        </div>
        {tile === 'group' && (
          <div className="field tv__new-group">
            <span className="field__label">Ομάδα</span>
            <Select
              aria-label="Ομάδα"
              value={row.by === 'group' ? row.key : ''}
              onChange={(e) => setGroup(e.target.value as LineGroup)}
            >
              {otherGroups(state).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </Select>
          </div>
        )}
        {row.by === 'thing' && (
          <div className="field tv__new-group">
            <span className="field__label">Είδος</span>
            <Select aria-label="Είδος" value={row.of} onChange={(e) => pickThing(e.target.value as ThingKey)}>
              {offeredThings(state).map((of) => (
                <option key={of} value={of}>
                  {THINGS[of].head}
                </option>
              ))}
            </Select>
          </div>
        )}
      </fieldset>
      <fieldset className="tv__new-part" disabled={!!source}>
        <legend className="field__label">Ξεκίνα με στήλες από</legend>
        <div className="tv__ticks">
          {sectionsFor(state, row).map((s) => (
            <label key={s.id} className="tv__tick">
              <input
                type="checkbox"
                checked={ticks.includes(s.id)}
                onChange={(e) => setTicks(e.target.checked ? [...ticks, s.id] : ticks.filter((x) => x !== s.id))}
              />
              <span>{s.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <span className="field__label">Ή ξεκίνα από μια προβολή που υπάρχει</span>
        <Select
          aria-label="Ή ξεκίνα από μια προβολή που υπάρχει"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        >
          <option value="">Καμία</option>
          {p.list
            .filter((v) => v.readable)
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
        </Select>
      </div>
      <div className="field">
        <label className="field__label" htmlFor="tv-new-name">
          Όνομα
        </label>
        <input
          id="tv-new-name"
          className="ui-input"
          data-autofocus
          maxLength={VIEW_NAME_MAX}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && done()}
        />
        {tried && problem && (
          <p className="tv__err" role="alert">
            {problem}
          </p>
        )}
      </div>
    </Dialog>
  );
}
