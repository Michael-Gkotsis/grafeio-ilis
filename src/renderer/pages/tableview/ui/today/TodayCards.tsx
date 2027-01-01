// The cards of «Σήμερα».
//
// Purpose: `TodayCards` draws one card for each chosen view and `TodayOneCard` one card by its view id (a page with a
//   stored layout); both store what the menus change.
// Does NOT: draw the heading of the area (app/TodayAnalyses.tsx) or decide which views exist (model/todayPlan.ts).
// Owner layer: renderer/pages/tableview.
// Why: each change is one `setSettings`, so «Αναίρεση» takes it back.
// Covering test: test/tableview-today-screen.test.ts.
import { useState } from 'react';
import { readTodayViews, type TodayView } from '../../../../../core/tableview/todayViews';
import { useStore } from '../../../../shared/model';
import { todayPlan, type TodayCard as Card } from '../../model/todayPlan';
import { changedView, swappedViews, todayCmd, withoutView } from '../../model/todayViews';
import { makeLine } from '../../model/useTable';
import type { Command } from '../../../../../shared/commands';
import { TodayCard } from './TodayCard';
import { useToday } from './useToday';

/** «Πίνακας», «Γράφημα», width and remove: what every card can do. */
function cardActions(card: Card, chosen: TodayView[], run: (cmd: Command) => unknown) {
  const { id } = card.pick;
  const named = 'στο Σήμερα: «' + card.view.name + '»';
  const save = (list: TodayView[], text: string) => void run(todayCmd(list, text));
  return {
    show: (show: 'table' | 'chart') => save(changedView(chosen, id, { show }), 'Άλλαξε η εμφάνιση ' + named),
    wide: (wide: boolean) => save(changedView(chosen, id, { wide }), 'Άλλαξε το πλάτος ' + named),
    remove: () => save(withoutView(chosen, id), 'Βγήκε από το Σήμερα: «' + card.view.name + '»'),
  };
}

// why one for all: the single cards are apart on the page, and their questions still go to the engine one after the other
const oneLine = makeLine();

/** The card of one chosen view; nothing when the view is gone. The place comes from the layout of the page. */
export function TodayOneCard({ id }: { id: string }) {
  const { state, run } = useStore();
  const { views, hasOffices, problemOf } = useToday();
  const chosen = readTodayViews(state.settings.todayViews);
  const card = todayPlan(views.list, chosen, problemOf).cards.find((c) => c.pick.id === id);
  if (!card) return null;
  return (
    <TodayCard
      card={card}
      views={views}
      hasOffices={hasOffices}
      line={oneLine}
      act={{ ...cardActions(card, chosen, run), fixed: true }}
    />
  );
}

/** The grid of the cards. */
export function TodayCards() {
  const { state, run } = useStore();
  const { views, hasOffices, problemOf } = useToday();
  // one line for all cards: their questions go to the engine one after the other
  const [line] = useState(makeLine);
  const chosen = readTodayViews(state.settings.todayViews);
  const { cards } = todayPlan(views.list, chosen, problemOf);
  return (
    <div className="tvt__grid">
      {cards.map((card, i) => {
        const { id } = card.pick;
        const named = 'στο Σήμερα: «' + card.view.name + '»';
        const move = (to: number) => () =>
          void run(todayCmd(swappedViews(chosen, id, cards[to].pick.id), 'Άλλαξε θέση ' + named));
        return (
          <TodayCard
            key={id}
            card={card}
            views={views}
            hasOffices={hasOffices}
            line={line}
            act={{
              ...cardActions(card, chosen, run),
              ...(i > 0 && { up: move(i - 1) }),
              ...(i < cards.length - 1 && { down: move(i + 1) }),
            }}
          />
        );
      })}
    </div>
  );
}
