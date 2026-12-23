// The cards of «Σήμερα».
//
// Purpose: `TodayCards` draws one card for each chosen view and stores what their menus change.
// Does NOT: draw the heading of the area (app/TodayAnalyses.tsx) or decide which views exist (model/todayPlan.ts).
// Owner layer: renderer/pages/tableview.
// Why: each change is one `setSettings`, so «Αναίρεση» takes it back.
// Covering test: test/tableview-today-screen.test.ts.
import { useState } from 'react';
import { readTodayViews, type TodayView } from '../../../../../core/tableview/todayViews';
import { useStore } from '../../../../shared/model';
import { todayPlan } from '../../model/todayPlan';
import { changedView, swappedViews, todayCmd, withoutView } from '../../model/todayViews';
import { makeLine } from '../../model/useTable';
import { TodayCard } from './TodayCard';
import { useToday } from './useToday';

/** The grid of the cards. */
export function TodayCards() {
  const { state, run } = useStore();
  const { views, hasOffices, problemOf } = useToday();
  // one line for all cards: their questions go to the engine one after the other
  const [line] = useState(makeLine);
  const chosen = readTodayViews(state.settings.todayViews);
  const { cards } = todayPlan(views.list, chosen, problemOf);
  const save = (list: TodayView[], text: string) => void run(todayCmd(list, text));
  return (
    <div className="tvt__grid">
      {cards.map((card, i) => {
        const { id } = card.pick;
        const named = 'στο Σήμερα: «' + card.view.name + '»';
        const move = (to: number) => () => save(swappedViews(chosen, id, cards[to].pick.id), 'Άλλαξε θέση ' + named);
        return (
          <TodayCard
            key={id}
            card={card}
            views={views}
            hasOffices={hasOffices}
            line={line}
            act={{
              show: (show) => save(changedView(chosen, id, { show }), 'Άλλαξε η εμφάνιση ' + named),
              wide: (wide) => save(changedView(chosen, id, { wide }), 'Άλλαξε το πλάτος ' + named),
              ...(i > 0 && { up: move(i - 1) }),
              ...(i < cards.length - 1 && { down: move(i + 1) }),
              remove: () => save(withoutView(chosen, id), 'Βγήκε από το Σήμερα: «' + card.view.name + '»'),
            }}
          />
        );
      })}
    </div>
  );
}
