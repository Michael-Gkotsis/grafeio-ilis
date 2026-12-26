// The job texts of «Βοήθεια» (src/renderer/help): the ids and links between areas, jobs and topics are whole, every «Άνοιξε»
// goes to a place that exists, each body has the agreed shape, and every «name» in a job is a word of the app.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SCREEN_IDS } from '../src/renderer/app/screenId';
import { AREA_REFS, TAB_TOPIC } from '../src/renderer/guideTopic';
import { GUIDE } from '../src/renderer/guideText';
import { DAILY, HELP_AREAS, HELP_TASKS } from '../src/renderer/help';
import { jobSteps } from '../src/renderer/help/view';
import { SCREEN_TABLE } from '../src/renderer/shared/lib/shown';

const ROOT = join(__dirname, '..', 'src');
const areaFiles = readdirSync(join(ROOT, 'renderer/help/areas'));

const jobs = [...HELP_TASKS.values()];
const listed = HELP_AREAS.flatMap((a) => a.groups.flatMap((g) => g.tasks));

describe('the jobs and their areas', () => {
  it('ids are unique over all area files', async () => {
    const all: string[] = [];
    for (const f of areaFiles) {
      const mod: Record<string, unknown> = await import('../src/renderer/help/areas/' + f.replace(/\.ts$/, ''));
      for (const [name, list] of Object.entries(mod))
        if (name.endsWith('Tasks')) all.push(...(list as { id: string }[]).map((t) => t.id));
    }
    expect(all.filter((id, i) => all.indexOf(id) !== i)).toEqual([]);
    expect(all.length).toBe(HELP_TASKS.size);
    expect(new Set(HELP_AREAS.map((a) => a.id)).size).toBe(HELP_AREAS.length);
  });
  it('job titles do not repeat each other or a topic title (the rows of Ctrl+K are told apart by their words)', () => {
    const titles = [...jobs.map((t) => t.title), ...GUIDE.map((t) => t.title)];
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
  });
  it('every job is in exactly one group, and every listed id exists', () => {
    expect([...listed].sort()).toEqual([...HELP_TASKS.keys()].sort());
    expect(DAILY.filter((id) => !HELP_TASKS.has(id))).toEqual([]);
  });
  it('every old topic is in exactly one area, and guideTopic has the same lists', () => {
    const refs = HELP_AREAS.flatMap((a) => a.refs);
    expect([...refs].sort()).toEqual(GUIDE.map((t) => t.id).sort());
    expect(AREA_REFS).toEqual(Object.fromEntries(HELP_AREAS.map((a) => [a.id, a.refs])));
  });
});

/** The values a route param of a job may have. */
const PARAMS: Record<string, (view: string, value: string) => boolean> = {
  tab: (view, v) => view === 'templates' && v in TAB_TOPIC,
  stTab: (view, v) => view === 'records' && !!SCREEN_TABLE.find(([id]) => id === 'records')![3]?.some(([t]) => t === v),
  srcGo: (view, v) => view === 'templates' && (v === 'cadres' || v === 'month'),
  tvnew: (view, v) => view === 'analyses' && v === '1',
  tvs: (view, v) => view === 'analyses' && v === '1',
};

describe('«Άνοιξε»', () => {
  it('goes to a screen that exists, with params it reads', () => {
    for (const { id, go } of jobs) {
      if (!go) continue;
      expect(SCREEN_IDS, id).toContain(go.view);
      expect(go.label.trim(), id).not.toBe('');
      for (const [key, value] of Object.entries(go.params ?? {}))
        expect(PARAMS[key]?.(go.view, value), `${id}: ${key}=${value}`).toBe(true);
    }
  });
});

describe('the body of a job', () => {
  it('has steps 1 to n (2 to 9), then at most one result paragraph and warnings', () => {
    for (const t of jobs) {
      const lines = t.body.split('\n').filter((l) => l.trim());
      const numbers = lines.flatMap((l) => /^(\d+)\. /.exec(l.trim())?.[1] ?? []).map(Number);
      expect(numbers, t.id).toEqual(numbers.map((_, i) => i + 1));
      expect(numbers.length, t.id).toBeGreaterThanOrEqual(2);
      expect(numbers.length, t.id).toBeLessThanOrEqual(9);
      expect(jobSteps(t.body).result.length, t.id).toBeLessThanOrEqual(1);
      expect(t.body, t.id).not.toContain('[[');
    }
  });
});

/** The source text of the app without comments and without the help texts themselves. */
function appText(dir: string): string {
  return readdirSync(dir, { withFileTypes: true })
    .map((e) => {
      const path = join(dir, e.name);
      if (e.isDirectory()) return e.name === 'help' ? '' : appText(path);
      if (!/\.(ts|tsx|html)$/.test(e.name) || /^guide/.test(e.name)) return '';
      return readFileSync(path, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '$1');
    })
    .join('\n');
}

/** Names that are not one fixed text of the app, with the reason. */
const ALLOW: Record<string, string> = {
  'Εισαγωγή N ατόμων': 'the button says the number of people of the file',
  'Πέρασε N αλλαγές': 'the button says the number of changes of the file',
  'N από M': 'the button says how many rows are in (two numbers)',
  Ουλαμούς: 'accusative of the heading «Ουλαμοί»',
  αντιγραφο: 'a word the clerk types as an example',
  'Πού αλλάζει': 'column heading of the ΦΕΚ topic (guideFek.ts, a help text)',
  'ο τρέχων μήνας': 'words of the text, not a button (the app says «Αυτός ο μήνας»)',
  'Οδηγό χρήσης': 'the older name of the help page, in the job text as given',
};

describe('the names in the job texts', () => {
  it('are words the app shows', () => {
    const app = ['renderer', 'core', 'main']
      .map((d) => appText(join(ROOT, d)))
      .join('\n')
      .replace(/\s+/g, ' ');
    const missing = jobs.flatMap((t) =>
      [...(t.title + '\n' + t.body + '\n' + (t.go?.label ?? '')).matchAll(/«([^«»]*)»/g)]
        // a path, or the two halves of a switch
        .flatMap((m) => m[1].split(/ › | \| /))
        // without the number of a tab, a count and the dots of a button that opens a window
        .map((n) =>
          n
            .replace(/^\d+\. /, '')
            .replace(/\s*\((?:\d+|N)\)$/, '')
            .replace(/…$/, '')
            .trim(),
        )
        .filter((n) => n && !(n in ALLOW) && !app.includes(n))
        .map((n) => `${t.id}: «${n}»`),
    );
    expect(missing).toEqual([]);
  });
});
