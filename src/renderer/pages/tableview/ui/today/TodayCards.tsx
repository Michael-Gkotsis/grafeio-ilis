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
import { placedOf, movedWidget, removedWidget, storedPage, layoutCmd } from '../../../../shared/lib/todayBoard';
import { viewIdOf, viewWidgetId } from '../../../../shared/lib/todayWidgets';
import { useOrg, useStore } from '../../../../shared/model';
import type { Settings } from '../../../../../core/model/settings';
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

/**
 * On a page with a stored layout the place of a card is among all widgets: «Πιο πάνω» / «Πιο κάτω» pass the widget the
 * user sees next to it, and «Βγάλ' την» takes it out of the page too, all in one command.
 */
function layoutActions(card: Card, st: Settings, seen: readonly string[], run: (cmd: Command) => unknown) {
  const page = storedPage(st);
  if (!page) return {};
  const id = viewWidgetId(card.pick.id);
  const at = seen.indexOf(id);
  const move = (by: -1 | 1) => () =>
    void run(
      layoutCmd(movedWidget(page, seen, id, by), 'Σήμερα: άλλαξε θέση «' + card.view.name + '»'),
    );
  return {
    ...(at > 0 && { up: move(-1) }),
    ...(at >= 0 && at < seen.length - 1 && { down: move(1) }),
    remove: () =>
      void run(
        layoutCmd(
          removedWidget(page, id),
          'Βγήκε από το Σήμερα: «' + card.view.name + '»',
          withoutView(readTodayViews(st.todayViews), card.pick.id),
        ),
      ),
  };
}

/** The card of one chosen view; nothing when the view is gone. The place comes from the layout of the page. */
export function TodayOneCard({ id }: { id: string }) {
  const { state, run } = useStore();
  const { org } = useOrg();
  const { views, hasOffices, problemOf } = useToday();
  const st = state.settings;
  const chosen = readTodayViews(st.todayViews);
  const { cards } = todayPlan(views.list, chosen, problemOf);
  const card = cards.find((c) => c.pick.id === id);
  if (!card) return null;
  const page = storedPage(st);
  const drawn = new Set(cards.map((c) => viewWidgetId(c.pick.id)));
  // a widget that draws nothing is not a neighbour: a view that is gone, the card of an office above with none
  const seen = (page ? placedOf(st, page) : [])
    .map((w) => w.id)
    .filter((w) => (viewIdOf(w) === null ? w !== 'parent' || !!org?.parent : drawn.has(w)));
  return (
    <TodayCard
      card={card}
      views={views}
      hasOffices={hasOffices}
      line={oneLine}
      act={{ ...cardActions(card, chosen, run), ...layoutActions(card, st, seen, run) }}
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
