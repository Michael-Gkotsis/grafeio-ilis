// The save of the wizard «Νέα ΗΚΑΙ» (PC.6d2): the template, then ONE command, as plain async functions.
//
// Purpose: `saveNewHk(ctx, draft, day)` makes the form (`newHkReport`), the template (`repBuild`: ONE file) and then ONE
//   `setSettings` that adds the template and the form (one undo). It gives the id of the form or a Greek error.
// Does NOT: ask the user, open the form page (useNewHk does) or count the table (the paper does, on the day it is made).
// Owner layer: renderer/pages/hkai (model). Why: the same two steps as «Βάλ' το σε έντυπο…» of «Αναλύσεις»
//   (features/ana-to-form/model/anaSave.ts); a page may not import a feature's inside, so the short copy is here.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { RepTpl } from '../../../../core/model/reportTypes';
import type { AppState } from '../../../../core/model/state';
import { forBuild, withBuilt } from '../../../../core/reports/builder';
import { newHkReport } from '../../../../core/reports/hkForm';
import type { Command } from '../../../../shared/commands';
import { finalDef, type NewHkDraft } from './newHk';

/** What the save needs from the screen. */
export interface NewHkCtx {
  state: AppState;
  run: (cmd: Command, okText?: string | false) => Promise<AppState | null>;
  build: typeof window.api.repBuild;
}
/** The result: the id of the new form, or the Greek error. */
export type NewHkPut = { ok: true; id: string } | { ok: false; error: string };

/** A new id for a form or a template (the same shape as the form page makes). */
const newId = (): string => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

/** Makes the template and the form of the draft for `day` and saves them with one command. */
export async function saveNewHk(c: NewHkCtx, d: NewHkDraft, day: ISODate): Promise<NewHkPut> {
  const made = newHkReport(c.state, finalDef(d), { id: newId(), name: d.name, day, land: d.land });
  if (!made) return { ok: false, error: 'Η ' + (d.word || 'ΗΚΑΙ') + ' δεν μπορεί να γίνει με αυτά.' };
  const bo = forBuild(made.build, made.form);
  const b = await c.build(bo, 'blank');
  if (!b.ok) return { ok: false, error: b.error };
  const tpl: RepTpl = { id: newId(), name: made.form.name, file: b.file, built: made.build, mtime: b.mtime };
  const form = { ...withBuilt(made.form, b, bo), tpl: tpl.id };
  const s = c.state.settings;
  const done = await c.run(
    {
      t: 'setSettings',
      settings: { reportTpls: [...(s.reportTpls || []), tpl], reports: [...(s.reports || []), form] },
      text: 'Νέο έντυπο «' + form.name + '»',
    },
    false,
  );
  return done ? { ok: true, id: form.id } : { ok: false, error: 'Δεν αποθηκεύτηκε το έντυπο.' };
}
