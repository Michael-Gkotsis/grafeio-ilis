// «Βάλ' το σε έντυπο…»: the steps that put a table of «Αναλύσεις» into a form, as plain async functions.
//
// Purpose: `putInForm(ctx, a, heads, target)` makes the template (`repBuild`: ONE file) and then ONE `setSettings` (templates and
//   forms together, one undo); it gives the id of the form or an error text. `newId` makes an id.
// Does NOT: ask the user (ui/AnaToFormDialog.tsx), open the form page (the dialog does, through the route) or make the numbers (they come
//   when the paper is made).
// Owner layer: renderer/features/ana-to-form. Why: the form page does the same two steps on «Αποθήκευση»; here the table is added
//   without opening the page first, and the page then opens on the saved form.
// Covering test: test/analytics-paper-screen.test.ts.
import type { AnaTable } from '../../../../core/analytics/anaTable';
import { anaAdd, anaNewBuilt, anaNewForm, anaNewOpts } from '../../../../core/reports/anaForm';
import { forBuild, withBuilt } from '../../../../core/reports/builder';
import type { RepTpl, Report } from '../../../../core/model/reportTypes';
import type { AppState } from '../../../../core/model/state';
import type { Command } from '../../../../shared/commands';

/** What the steps need from the page. */
export interface SaveCtx {
  state: AppState;
  run: (cmd: Command, okText?: string | false) => Promise<AppState | null>;
  build: typeof window.api.repBuild;
}
/** Where the table goes: a new form, or a saved one (its id). */
export type Target = { t: 'new' } | { t: 'form'; id: string };
/** The result: the id of the form that holds the table, or the Greek error. */
export type Put = { ok: true; id: string } | { ok: false; error: string };

/** A new id for a form or a template (the same shape as the form page makes). */
export const newId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

async function intoNew(c: SaveCtx, a: AnaTable, heads: string[]): Promise<Put> {
  const opts = anaNewOpts(a, heads);
  const form = anaNewForm(a, newId());
  const b = await c.build(opts, 'blank');
  if (!b.ok) return { ok: false, error: b.error };
  const tpl: RepTpl = { id: newId(), name: a.name, file: b.file, built: opts, mtime: b.mtime };
  const rr = anaNewBuilt(form, b, opts, tpl.id);
  const s = c.state.settings;
  const done = await c.run(
    {
      t: 'setSettings',
      settings: { reportTpls: [...(s.reportTpls || []), tpl], reports: [...(s.reports || []), rr] },
      text: 'Νέο έντυπο «' + rr.name + '»',
    },
    false,
  );
  return done ? { ok: true, id: rr.id } : { ok: false, error: 'Δεν αποθηκεύτηκε το έντυπο.' };
}
async function intoForm(c: SaveCtx, a: AnaTable, heads: string[], id: string): Promise<Put> {
  const s = c.state.settings;
  const reps = s.reports || [];
  const form = reps.find((r) => r.id === id);
  const tpl = (s.reportTpls || []).find((t) => t.id === form?.tpl);
  if (!form || !tpl?.built) return { ok: false, error: 'Αυτό το έντυπο δεν μπορεί να πάρει πίνακα από ανάλυση.' };
  const { form: next, build } = anaAdd(form, tpl.built, a, heads, newId());
  // a template that another form shares is not changed: the form gets a file of its own (as the form page does)
  const shared = reps.some((r) => r.id !== form.id && r.tpl === tpl.id);
  const bo = forBuild(build, next);
  const b = await c.build(bo, next.kind, shared ? undefined : tpl.file);
  if (!b.ok) return { ok: false, error: b.error };
  const t: RepTpl = { id: shared ? newId() : tpl.id, name: form.name, file: b.file, built: build, mtime: b.mtime };
  const rr: Report = { ...withBuilt(next, b, bo), tpl: t.id };
  const done = await c.run(
    {
      t: 'setSettings',
      settings: {
        reportTpls: [...(s.reportTpls || []).filter((x) => x.id !== t.id), t],
        reports: reps.map((r) => (r.id === rr.id ? rr : r)),
      },
      text: 'Νέος πίνακας στο έντυπο «' + rr.name + '»',
    },
    false,
  );
  return done ? { ok: true, id: rr.id } : { ok: false, error: 'Δεν αποθηκεύτηκε το έντυπο.' };
}

/** Puts the table `a` (with the heads of its columns) in a new form or in the form `target.id`. */
export function putInForm(c: SaveCtx, a: AnaTable, heads: string[], target: Target): Promise<Put> {
  return target.t === 'new' ? intoNew(c, a, heads) : intoForm(c, a, heads, target.id);
}
