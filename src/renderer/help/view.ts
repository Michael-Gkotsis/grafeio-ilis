// What of «Βοήθεια» shows, and how a job text reads.
// Purpose: `jobOpen` (closed functions), `openGroups`, `openRefs`, `areaShown`, `jobSteps` (body → steps, result,
//   warnings) and `hkText` (ΗΚΑΙ → ΗΚΑΛ / ΗΚΑΠ).
// Does NOT: hold a text (areas/*.ts) or decide the rule of a function (guideShown.ts, shared/lib).
// Owner layer: renderer, next to guideText.ts. Why: the page, the steps card and Ctrl+K must give the same answer.
// Covering test: test/help-tasks.test.ts, test/help-screen.test.ts.
import type { Settings } from '../../core/model/settings';
import { HK } from '../../shared/unit';
import { guideView } from '../guideShown';
import { settingShown } from '../shared/lib/sectionRules';
import { HELP_TASKS } from './index';
import type { HelpArea, HelpTask } from './types';

type Hide = Pick<Settings, 'hide'>;

/** The unit's own word for «ΗΚΑΙ» in any help text. */
export const hkText = (s: string): string => (HK() === 'ΗΚΑΙ' ? s : s.replace(/ΗΚΑΙ/g, HK()));

/** The job shows: its functions are open and the page it opens is shown. */
export function jobOpen(task: HelpTask, st: Hide): boolean {
  const view = guideView(st);
  if (task.needs && !task.needs.split('+').every((any) => view.line(any))) return false;
  const go = task.go;
  if (!go) return true;
  return view.place(go.view, go.params) && (go.view !== 'templates' || settingShown(st, go.params?.tab ?? ''));
}

/** The jobs of the ids that exist and show, in the order of the ids. */
export const openJobs = (ids: readonly string[], st: Hide): HelpTask[] =>
  ids.flatMap((id) => {
    const task = HELP_TASKS.get(id);
    return task && jobOpen(task, st) ? [task] : [];
  });

/** The groups of an area that still have a job. */
export const openGroups = (area: HelpArea, st: Hide): { title: string; tasks: HelpTask[] }[] =>
  area.groups.flatMap((g) => {
    const tasks = openJobs(g.tasks, st);
    return tasks.length ? [{ title: g.title, tasks }] : [];
  });

/** The reference topics of an area that show. */
export const openRefs = (area: HelpArea, st: Hide): string[] => area.refs.filter(guideView(st).topic);

/** An area with no job and no topic is left out. */
export const areaShown = (area: HelpArea, st: Hide): boolean =>
  openGroups(area, st).length > 0 || openRefs(area, st).length > 0;

/** A job text in parts. */
export interface JobText {
  steps: string[];
  result: string[];
  warnings: string[];
}

/** Splits a job body by the marks of its lines. */
export function jobSteps(body: string): JobText {
  const out: JobText = { steps: [], result: [], warnings: [] };
  hkText(body)
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const step = /^\d+\. (.*)$/.exec(line);
      if (step) return out.steps.push(step[1]);
      if (line.startsWith('! ')) return out.warnings.push(line.slice(2));
      return out.result.push(line);
    });
  return out;
}
