// The window «Προβολές στο Σήμερα».
//
// Purpose: `TodayViewsDialog`: tick the views and say «Πίνακας» or «Γράφημα» for each; «Αποθήκευση» is one command.
// Does NOT: order the cards (their menu does).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-today-screen.test.ts.
import { useState } from 'react';
import { readTodayViews, TODAY_MAX, type TodayView } from '../../../../../core/tableview/todayViews';
import { normGreek } from '../../../../../shared/text';
import { useStore } from '../../../../shared/model';
import { Button, Dialog } from '../../../../shared/ui';
import { matches } from '../../../../shared/ui/dropdown';
import { openLookOf } from '../../model/openLook';
import type { PageView } from '../../model/savedViews';
import { todayPlan } from '../../model/todayPlan';
import { pickedList, todayCmd } from '../../model/todayViews';
import { useToday } from './useToday';

type Picks = Record<string, TodayView['show']>;

const SHOWS = [
  ['table', 'Πίνακας'],
  ['chart', 'Γράφημα'],
] as const;

interface LineProps {
  view: PageView;
  show: TodayView['show'] | undefined;
  off: boolean;
  onShow: (show: TodayView['show'] | undefined) => void;
  opens: TodayView['show'];
}

function Line({ view, show, off, onShow, opens }: LineProps) {
  return (
    <li className="tvt__line">
      <label className="tvt__tick">
        <input
          type="checkbox"
          checked={!!show}
          disabled={off && !show}
          onChange={(e) => onShow(e.target.checked ? opens : undefined)}
        />
        <span>{view.name}</span>
      </label>
      {show && (
        <span className="tvt__shows">
          {SHOWS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className="tv__type"
              aria-pressed={show === value}
              onClick={() => onShow(value)}
            >
              {label}
            </button>
          ))}
        </span>
      )}
    </li>
  );
}

/** The window. */
export function TodayViewsDialog({ onClose }: { onClose: () => void }) {
  const { state, run } = useStore();
  const { views, problemOf } = useToday();
  const chosen = readTodayViews(state.settings.todayViews);
  const { cards, offered } = todayPlan(views.list, chosen, problemOf);
  const [picks, setPicks] = useState<Picks>(() => Object.fromEntries(cards.map((c) => [c.pick.id, c.pick.show])));
  const [query, setQuery] = useState('');
  const listed = new Set(views.every.filter((v) => v.section !== 'copy').map((v) => v.id));
  const next = pickedList(chosen, {
    picks,
    listed,
    offered: offered.map((v) => ({ id: v.id, byDay: v.def.row.by === 'day' })),
  });
  const full = next.length >= TODAY_MAX;
  const found = offered.filter((v) => !normGreek(query) || matches(v.name, query));
  const groups = [
    { name: 'Οι δικές μου', list: found.filter((v) => v.section !== 'ready') },
    { name: 'Έτοιμες', list: found.filter((v) => v.section === 'ready') },
  ];
  const set = (id: string, show: TodayView['show'] | undefined) => {
    const { [id]: _old, ...rest } = picks;
    setPicks(show ? { ...rest, [id]: show } : rest);
  };
  const save = () => {
    void run(todayCmd(next, 'Άλλαξαν οι προβολές στο Σήμερα'));
    onClose();
  };
  return (
    <Dialog
      title="Προβολές στο Σήμερα"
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
      <input
        type="search"
        className="ui-input tvt__find"
        aria-label="Βρες προβολή"
        placeholder="Βρες προβολή…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {full && <p className="tvt__say">Στο Σήμερα χωράνε ως {TODAY_MAX} προβολές.</p>}
      {!found.length && <p className="tvt__say">Καμία προβολή με αυτό το όνομα.</p>}
      {groups.map(
        (g) =>
          g.list.length > 0 && (
            <section key={g.name}>
              <h3 className="tvt__group-name">{g.name}</h3>
              <ul className="tvt__lines">
                {g.list.map((v) => (
                  <Line
                    key={v.id}
                    view={v}
                    show={picks[v.id]}
                    off={full}
                    opens={openLookOf(v, views.tvLook) ? 'chart' : 'table'}
                    onShow={(show) => set(v.id, show)}
                  />
                ))}
              </ul>
            </section>
          ),
      )}
    </Dialog>
  );
}
