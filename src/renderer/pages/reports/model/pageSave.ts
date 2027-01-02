// Έντυπα › form page: what a step still needs (`missingText`), the name of a form with no name (`formName`), the
// save (`saveForm`) and the delete of a value table with its undo (`dropValueTable`).
// Purpose: those functions.
// Does NOT: write any Excel (main makes the template of a form the app makes: IPC `repBuild`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`ReportPage`) with the same logic.
// Covering test: test/rep-page.test.ts, test/reports-flow.test.ts.
import { cleanOwn } from '../../../../core/reports/ownConds';
import { cleanVals } from '../../../../core/reports/valueOwn';
import { dropSigMoves } from '../../../../shared/layout';
import { autoName } from '../../../../shared/repPage';
import { forBuild, withBuilt, type RepTpl, type Report } from '../../../../shared/reports';
import { sigsClean } from '../../../../shared/sigs';
import { hasVals, type ValueTable } from '../../../../shared/values';
import { NO_OFFICE } from './flow';
import type { PageCtx } from './pageTpl';
import { repsOf, uid } from './text';

/** Is the form only value tables (a form the app makes, with no people table)? */
export const onlyValues = ({ r, mode, build }: Pick<PageCtx, 'r' | 'mode' | 'build'>): boolean =>
  hasVals(r) && (mode === 'build' ? !!build?.nopeople && !(build.more || []).length : false);

/** What is missing before step `i` can open ('' = nothing). Step 6 = the save. */
export function missingText(c: Pick<PageCtx, 'r' | 'mode' | 'build'>, i: number): string {
  const { r, mode, build } = c;
  if (i >= 1 && !mode) return 'Διάλεξε πρότυπο.';
  if (i >= 3 && mode === 'build' && !build?.cols.length && !onlyValues(c)) return 'Βάλε τουλάχιστον μία στήλη.';
  if (i >= 3 && mode === 'upload' && !r.cols.length && !hasVals(r))
    return 'Δείξε ποια στήλη παίρνει τι (τουλάχιστον μία).';
  if (i >= 3 && [r, ...(r.more || [])].some((t) => t.rec?.offices?.ids?.length === 0)) return NO_OFFICE;
  if (i >= 3) {
    const n = (
      mode === 'build' ? (build?.more || []).map((t) => t.cols.length) : (r.more || []).map((t) => t.cols.length)
    ).findIndex((x) => !x);
    if (n >= 0) return 'Ο πίνακας ' + (n + 2) + ' δεν έχει στήλες.';
  }
  return '';
}

/**
 * The name of the form. With no name (e.g. from «Κενό») it takes the title or the name of the template, so the save
 * is never closed for the name alone. @decision Michael 29/10: «δεν μου αποθήκευσε».
 */
export const formName = ({ r, mode, build, tpl }: Pick<PageCtx, 'r' | 'mode' | 'build' | 'tpl'>): string =>
  r.name.trim() || autoName(mode === 'build' ? build?.title : tpl?.name);

// The form as it is saved: its own signatures clean; with another number of signatures than before, the places the
// user dragged for the signatures do not fit any more.
function cleanForm(c: PageCtx): Report {
  const rr: Report = { ...c.r, name: formName(c) };
  if (rr.sigs) rr.sigs = sigsClean(rr.sigs);
  else delete rr.sigs;
  if (rr.layout && c.sigN(rr) !== c.layN.current) {
    const l = dropSigMoves({ main: rr.layout })?.main;
    if (l) rr.layout = l;
    else delete rr.layout;
  }
  // a condition on an own field with no value yet is not kept
  rr.pick = cleanOwn(c.state, rr.pick);
  if (rr.vals) rr.vals = cleanVals(c.state, rr.vals);
  if (rr.more) rr.more = rr.more.map((t) => ({ ...t, pick: cleanOwn(c.state, t.pick) }));
  return rr;
}

// A form the app makes: main writes its template file (over the old one, unless another form shares it). Gives the
// form with the places of its tables and the new list of templates, or null when the file was not made.
async function buildTpl(c: PageCtx, rr: Report, list: RepTpl[]) {
  const { r, tpl, state } = c;
  const build = c.build!;
  const shared = tpl && repsOf(state).some((x) => x.id !== r.id && x.tpl === tpl.id);
  const file = tpl && !shared ? tpl.file : undefined;
  const bo = forBuild(build, rr);
  const b = await window.api.repBuild(bo, r.kind, file);
  if (!b.ok) {
    c.toast({ tone: 'bad', title: 'Δεν αποθηκεύτηκε.', text: b.error });
    return null;
  }
  const t: RepTpl = { id: file && tpl ? tpl.id : uid(), name: rr.name, file: b.file, built: build, mtime: b.mtime };
  return { rr: { ...withBuilt(rr, b, bo), tpl: t.id }, list: [...list.filter((x) => x.id !== t.id), t] };
}

// one command: the templates, the forms and (when they changed) the two names of the signatures
function writeForm(c: PageCtx, rr: Report, list: RepTpl[]) {
  const { state, signers } = c;
  const reps = repsOf(state);
  const exists = reps.some((x) => x.id === rr.id);
  const sg = state.settings.signers || { sergeant: '', commander: '' };
  const sChanged = sg.sergeant !== signers.sergeant || sg.commander !== signers.commander;
  return c.run(
    {
      t: 'setSettings',
      settings: {
        reportTpls: list,
        reports: exists ? reps.map((x) => (x.id === rr.id ? rr : x)) : [...reps, rr],
        ...(sChanged ? { signers: { sergeant: signers.sergeant.trim(), commander: signers.commander.trim() } } : {}),
      },
      text: (exists ? 'Αλλαγή' : 'Νέο') + ' έντυπο «' + rr.name + '»',
    },
    (exists ? 'Αποθηκεύτηκε' : 'Έτοιμο') + ' το έντυπο «' + rr.name + '».',
  );
}

/**
 * «Αποθήκευση» / «Αποθήκευση και Βγάλε» (`andRun`: the people `ids` on view come out for the day `d`). Resolves
 * true when the form was saved; the page then closes.
 */
export async function saveForm(c: PageCtx, andRun: boolean, ids: (number | string)[], d: string): Promise<boolean> {
  const why = missingText(c, 6);
  if (why) {
    c.toast({ text: why });
    return false;
  }
  c.setBusy(true);
  try {
    let rr = cleanForm(c);
    let list = [...c.tpls];
    if (c.mode === 'build' && c.build) {
      const made = await buildTpl(c, rr, list);
      if (!made) return false;
      ({ rr, list } = made);
    } else if (c.tpl) {
      const tpl = c.tpl;
      if (!list.some((x) => x.id === tpl.id)) list.push(tpl);
      rr = { ...rr, tpl: tpl.id };
      // the file brought in place of an older one with the same name (P-188): the old row goes, unless another form uses it
      const gone = c.replaces.current;
      if (gone && gone !== tpl.id && !repsOf(c.state).some((x) => x.id !== rr.id && x.tpl === gone))
        list = list.filter((x) => x.id !== gone);
    }
    const next = await writeForm(c, rr, list);
    if (!next) return false;
    c.props.onClose();
    if (andRun) c.props.onRun(rr, next, ids, d, c.runHead);
    return true;
  } finally {
    c.setBusy(false);
  }
}

/**
 * «Σβήσε τον πίνακα» of the value table `i`, with «Αναίρεση» that puts it back in its place (its places in the
 * layout of the tables are not dropped).
 */
export function dropValueTable(c: PageCtx, i: number) {
  const vals: ValueTable[] = c.r.vals || [];
  const v = vals[i];
  const rest = vals.filter((_, j) => j !== i);
  c.upd({ vals: rest.length ? rest : undefined });
  c.setVi(-1);
  if (!v) return;
  c.toast({
    text: 'Σβήστηκε ο πίνακας με αριθμούς',
    actions: [
      {
        label: 'Αναίρεση',
        fn: () => {
          c.setR((o) => {
            const a = [...(o.vals || [])];
            if (!a.some((y) => y.id === v.id)) a.splice(Math.min(i, a.length), 0, v);
            return { ...o, vals: a };
          });
          c.setVi(i);
        },
      },
    ],
  });
}
