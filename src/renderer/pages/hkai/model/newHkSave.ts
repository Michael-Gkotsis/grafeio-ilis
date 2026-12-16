// The save of the wizard «Νέα ΗΚΑΙ» (PC.6d2): the template, then ONE command, as plain async functions.
//
// Purpose: `saveNewHk(ctx, draft, day, edit?)` makes the form (`newHkReport`), the template (`repBuild`: ONE file) and then ONE
//   `setSettings` that adds the template and the form, or (edit = a form id) replaces THAT form and its template entry and
//   keeps its other fields (`mergeHkForm`, `replaceHkForm`; one undo). It gives the id of the form or a Greek error.
// Does NOT: ask the user, open the form page (useNewHk does) or count the table (the paper does, on the day it is made).
// Owner layer: renderer/pages/hkai (model). Why: the same two steps as «Βάλ' το σε έντυπο…» of «Αναλύσεις»
//   (features/ana-to-form/model/anaSave.ts); a page may not import a feature's inside, so the short copy is here.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { RepTpl, Report } from '../../../../core/model/reportTypes';
import type { Settings } from '../../../../core/model/settings';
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

/**
 * The old form with only what the wizard owns changed: the table, the name and the columns and place the new template gave.
 * Every other field (signatures, header, folder, daily, out…) stays as the user set it.
 */
export const mergeHkForm = (old: Report, built: Report, tplId: string): Report => ({
  ...old,
  name: built.name,
  hk: built.hk,
  sheet: built.sheet,
  head: built.head,
  cols: built.cols,
  cells: built.cells,
  pick: built.pick,
  tpl: tplId,
});
/** The settings patch of an edit: the form `form.id` replaced and its template entry replaced (same id; a missing one is added). */
export function replaceHkForm(s: Settings, form: Report, tpl: RepTpl): Pick<Settings, 'reports' | 'reportTpls'> {
  const tpls = s.reportTpls || [];
  return {
    reports: (s.reports || []).map((x) => (x.id === form.id ? form : x)),
    reportTpls: tpls.some((t) => t.id === tpl.id) ? tpls.map((t) => (t.id === tpl.id ? tpl : t)) : [...tpls, tpl],
  };
}

/**
 * PC.6d3: the `hkaiOwn` part of the same save: set when the paper comes out instead of the ΗΚΑΙ, cleared when it pointed at THIS
 * form and the user chose «Δεύτερο χαρτί»; nothing for any other case (the key is not written).
 */
export function hkaiOwnPatch(
  s: Settings,
  formId: string,
  instead: boolean,
): Pick<Settings, 'hkaiOwn'> | Record<string, never> {
  if (instead) return { hkaiOwn: formId };
  return s.hkaiOwn === formId ? { hkaiOwn: undefined } : {};
}

/**
 * Makes the template and the form of the draft for `day` and saves them with one command.
 * @param edit the id of the form to replace (edit mode); missing = a new paper
 */
export async function saveNewHk(c: NewHkCtx, d: NewHkDraft, day: ISODate, edit?: string): Promise<NewHkPut> {
  const old = edit ? (c.state.settings.reports || []).find((x) => x.id === edit) : undefined;
  if (edit && !old) return { ok: false, error: 'Το έντυπο δεν υπάρχει πια.' };
  const made = newHkReport(c.state, finalDef(d), { id: old?.id ?? newId(), name: d.name, day, land: d.land });
  if (!made) return { ok: false, error: 'Η ' + (d.word || 'ΗΚΑΙ') + ' δεν μπορεί να γίνει με αυτά.' };
  const bo = forBuild(made.build, made.form);
  const b = await c.build(bo, 'blank');
  if (!b.ok) return { ok: false, error: b.error };
  const s = c.state.settings;
  const tpl: RepTpl = {
    id: old?.tpl || newId(),
    name: made.form.name,
    file: b.file,
    built: made.build,
    mtime: b.mtime,
  };
  const built = { ...withBuilt(made.form, b, bo), tpl: tpl.id };
  const form = old ? mergeHkForm(old, built, tpl.id) : built;
  const base = old
    ? replaceHkForm(s, form, tpl)
    : { reportTpls: [...(s.reportTpls || []), tpl], reports: [...(s.reports || []), form] };
  const settings = { ...base, ...hkaiOwnPatch(s, form.id, d.instead) };
  const done = await c.run(
    { t: 'setSettings', settings, text: (old ? 'Άλλαξε το έντυπο «' : 'Νέο έντυπο «') + form.name + '»' },
    false,
  );
  return done ? { ok: true, id: form.id } : { ok: false, error: 'Δεν αποθηκεύτηκε το έντυπο.' };
}
