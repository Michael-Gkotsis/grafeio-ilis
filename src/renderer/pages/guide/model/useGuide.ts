// State of the «Βοήθεια» screen: which page shows (front, area, job, reference topic), the search box and its hits.
// Purpose: `useGuide`, the hooks of `GuideScreen`, and `pageOf`, the page of the route params.
// Does NOT: draw anything (ui/) or parse the texts (model/view.ts, help/view.ts).
// Owner layer: renderer/pages/guide. Why: the route params `area`, `task` and the older `topic` (FekLink, `[[id]]`
//   links) pick the page in one place, so a closed function gives the same answer everywhere.
// Covering test: test/help-screen.test.ts, test/screens-settings-guide.test.ts.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { fekRule } from '../../../../core/fek/rules';
import type { Settings } from '../../../../core/model/settings';
import { normGreek } from '../../../../shared/text';
import { guideView } from '../../../guideShown';
import { GUIDE, type GuideTopic } from '../../../guideText';
import { helpRoute } from '../../../guideTopic';
import { areaOfTask, areaOfTopic, HELP_AREAS, HELP_TASKS, type HelpArea, type HelpTask } from '../../../help';
import { searchTasks, searchWords } from '../../../help/search';
import { areaShown, jobOpen, openJobs, openRefs } from '../../../help/view';
import { type RouteParams, useNav, useStore } from '../../../shared/model';
import { byId, searchGuide } from './view';

/** What the right side shows. `area` of a job page = where «back» leads («day» = the front page). */
export type HelpPage =
  | { kind: 'front' }
  | { kind: 'area'; area: HelpArea }
  | { kind: 'task'; task: HelpTask; area: HelpArea | undefined }
  | { kind: 'topic'; topic: GuideTopic; area: HelpArea | undefined };

/** Most jobs a search lists. */
const MAX_HITS = 25;

const areaById = (id: string | undefined) => HELP_AREAS.find((a) => a.id === id);

/**
 * @param params - the route params; a job comes before a topic, a topic before an area
 * @param st - the settings (closed functions)
 * @returns the page; a closed job falls to the rest, a closed topic gives «Βασικά», an unknown or hidden area the front
 */
export function pageOf(params: RouteParams, st: Pick<Settings, 'hide'>): HelpPage {
  const view = guideView(st);
  const task = HELP_TASKS.get(params.task);
  if (task && jobOpen(task, st)) {
    const back = params.area === 'day' ? undefined : (areaById(params.area) ?? areaOfTask(task.id));
    return { kind: 'task', task, area: back };
  }
  if (params.topic) {
    const asked = byId.get(params.topic);
    const topic = (asked && (view.topic(asked.id) ? asked : byId.get('basics'))) || byId.get('about') || GUIDE[0];
    return { kind: 'topic', topic, area: areaOfTopic(topic.id) };
  }
  const area = areaById(params.area);
  return area && areaShown(area, st) ? { kind: 'area', area } : { kind: 'front' };
}

/**
 * Everything the screen reads and calls.
 * @returns the store and navigation, the typed text `q` (and its deferred `dq`), the `page`, the search `jobs` and
 *   `hits` (reference topics), the `first` search word and `open` (goes to a page and clears the search)
 */
export function useGuide() {
  const nav = useNav();
  const { boot, state } = useStore();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const view = useMemo(() => guideView(state.settings), [state.settings]);
  const page = pageOf(nav.params, state.settings);
  // the rule a «ΦΕΚ» link asked for: its row is marked and scrolled to
  const mark = page.kind === 'topic' && page.topic.id === 'fek' ? fekRule(nav.params.fek)?.topic : undefined;
  const open = (to: { area?: string; task?: string; topic?: string }) => {
    setQ('');
    nav.set(helpRoute(to));
  };
  const key = [nav.params.area, nav.params.task, nav.params.topic].join('|');
  // a link from outside (Ctrl+K, F1) must not stay under an old search
  useEffect(() => setQ(''), [key]);
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector?.('.guide__mark')?.scrollIntoView({ block: 'center' });
  }, [key, mark]);
  const found = useMemo(() => {
    const jobs = openJobs([...HELP_TASKS.keys()], state.settings);
    // the report's name as this unit says it finds the texts, which say «ΗΚΑΙ»
    const words = dq.replace(/ηκα[λπ]/giu, 'ηκαι');
    return { jobs: searchTasks(dq, jobs).slice(0, MAX_HITS), hits: searchGuide(words, view) };
  }, [dq, view, state.settings]);
  // a question of stop words only («πως να») keeps the open page
  const searching = searchWords(dq).length > 0;
  const first = normGreek(dq).split(/\s+/).filter(Boolean)[0] || '';
  const areas = HELP_AREAS.filter((a) => areaShown(a, state.settings));
  const refs = (a: HelpArea) => openRefs(a, state.settings).flatMap((id) => byId.get(id) ?? []);
  return { nav, boot, state, q, setQ, page, mark, searching, ...found, first, open, view, areas, refs };
}

/** The shape `useGuide` returns. */
export type GuideModel = ReturnType<typeof useGuide>;
