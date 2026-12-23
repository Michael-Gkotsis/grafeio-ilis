// State of the «Οδηγός χρήσης» screen: the open topic, the search box and the search hits.
// Purpose: `useGuide`, the hooks of `GuideScreen`, in the order the screen always called them.
// Does NOT: draw anything (ui/) or parse the texts (model/view.ts).
// Owner layer: renderer/pages/guide. Why: moved verbatim from screens/guide.ts (Phase 6); hook order is unchanged.
// Covering test: test/screens-settings-guide.test.ts.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { fekRule } from '../../../../core/fek/rules';
import { normGreek } from '../../../../shared/text';
import { guideView } from '../../../guideShown';
import { GUIDE } from '../../../guideText';
import { useNav, useStore } from '../../../shared/model';
import { byId, searchGuide } from './view';

/**
 * Everything the screen reads and calls.
 * @returns the navigation, the store, the typed text `q` (and its deferred `dq`), the open `topic`, `open`
 *   (clears the search and goes to a topic), the `hits`, the `first` search word and `group` (topics of a group)
 */
export function useGuide() {
  const nav = useNav();
  const { boot, state } = useStore();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const view = useMemo(() => guideView(state.settings), [state.settings]);
  const topics = GUIDE.filter((t) => view.topic(t.id));
  // a topic of a closed function gives «Βασικά»
  const asked = byId.get(nav.params.topic);
  const topic = (asked && (view.topic(asked.id) ? asked : byId.get('basics'))) || byId.get('about') || GUIDE[0];
  // the rule a «ΦΕΚ» link asked for: its row is marked and scrolled to
  const mark = topic.id === 'fek' ? fekRule(nav.params.fek)?.topic : undefined;
  const open = (id: string) => {
    setQ('');
    nav.set({ topic: id, fek: undefined });
  };
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector?.('.guide__mark')?.scrollIntoView({ block: 'center' });
  }, [topic.id, mark]);
  const hits = useMemo(() => searchGuide(dq, view), [dq, view]);
  const first = normGreek(dq).split(/\s+/).filter(Boolean)[0] || '';
  const group = (g: string) => topics.filter((t) => t.group === g);
  return { nav, boot, state, q, setQ, dq, topic, open, mark, hits, first, group, view, topics };
}

/** The shape `useGuide` returns. */
export type GuideModel = ReturnType<typeof useGuide>;
