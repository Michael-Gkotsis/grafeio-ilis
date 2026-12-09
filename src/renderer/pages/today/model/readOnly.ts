// What «Σήμερα» keeps while a child office is shown read only (Office levels PR 1.4).
//
// Purpose: `childTasks` and `childDone` drop the jobs and the «Έγινε» lines that are about THIS PC (USB copy, maintenance,
//   the paper of tomorrow) and keep the ones that describe the company's own day in words (empty seats, requests, cadre
//   duties); `READ_ONLY_TASKS` is the decision per job.
// Does NOT: read the scope (the screen passes `readOnly`) or draw anything.
// Owner layer: renderer/pages/today. Why: pure, so each job has a test. The notices about this PC (Excel files, the data
//   folder, a restore) and the tiles that declare or make papers are left out in `TodayScreen`.
// Covering test: test/levels-scope.test.ts.

/** Jobs that stay in a child office: words about the company's own day. Everything else is about this PC or the own settings. */
export const READ_ONLY_TASKS: readonly string[] = ['empty', 'req', 'cduty'];
/** «Έγινε» lines that are about this PC or a paper this PC made. */
const OWN_DONE: readonly string[] = ['usbDone', 'frouraDone'];

/** The jobs to show. */
export const childTasks = <T extends { key: string }>(readOnly: boolean, tasks: T[]): T[] =>
  readOnly ? tasks.filter((t) => READ_ONLY_TASKS.includes(t.key)) : tasks;

/** The «Έγινε» lines to show. */
export const childDone = <T extends { key: string }>(readOnly: boolean, done: T[]): T[] =>
  readOnly ? done.filter((d) => !OWN_DONE.includes(d.key)) : done;
