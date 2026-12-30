// Έντυπα › form page, «Αρχή»: where a new form starts from. Three groups: a ready example (the fastest: it opens on
// «Έλεγχος»), from zero («Απλή λίστα», «Κενός πίνακας»), and an Excel of the user (a new file, or one he brought before).
// Purpose: `StepStart`.
// Does NOT: start anything by itself (model/pageTpl.ts `startBuild`, `uploadTpl`, `takeTpl`) or read a file (main).
// Owner layer: renderer/pages/reports. Why: Έντυπα redesign, plan section 4.1 (picture 01): the three starts of the
//   old step «Πρότυπο» as three groups with a title and one sentence each.
// Covering test: test/reports-flow-frame.test.ts, test/screens-main.test.ts.
import { useShownUnit } from '../../../../shared/model';
import { blankBuild, type RepTpl } from '../../../../../shared/reports';
import { Alert, Button } from '../../../../shared/ui';
import { tplWords } from '../../model/listView';
import { shownPresets } from '../../model/repShown';
import { repsOf } from '../../model/text';
import type { ReportPageModel } from '../../model/useReportPage';

// a small drawing of a sheet with a table
const sheetSign = (
  <span className="repstart__sheet" aria-hidden="true">
    <i className="repstart__sheet-t"></i>
    <i></i>
    <i></i>
    <i></i>
    <i></i>
  </span>
);

interface Tile {
  key: string;
  name: string;
  help: string;
  go: () => void;
}

function tile(t: Tile) {
  return (
    <button key={t.key} type="button" className="repstart__tile" onClick={t.go}>
      {sheetSign}
      <span className="repstart__txt">
        <b>{t.name}</b>
        <small>{t.help}</small>
      </span>
    </button>
  );
}

function group(title: string, lead: string, tiles: Tile[]) {
  return (
    <section className="repstart__grp" aria-label={title}>
      <h3 className="repstart__h">
        {title}
        <small>{lead}</small>
      </h3>
      <div className="repstart__tiles">{tiles.map(tile)}</div>
    </section>
  );
}

// an Excel the user brought before (or a file the app made for a form): a new form on the same file
function fileRow(m: ReportPageModel, t: RepTpl) {
  const used = repsOf(m.state).filter((x) => x.tpl === t.id);
  return (
    <li key={t.id} className="replist-row">
      <span className="replist-row__ic" aria-hidden="true">
        XLS
      </span>
      <div className="replist-row__txt">
        <div className="replist-row__top">
          <b className="replist-row__name">{t.name}</b>
          <span className="replist-row__acts">
            <Button size="sm" variant="outline" aria-pressed={m.tpl?.id === t.id} onClick={() => m.startTpl(t)}>
              Νέο έντυπο από αυτό
            </Button>
          </span>
        </div>
        <span className="replist-row__say">{tplWords(t, used, m.state.settings)}</span>
      </div>
    </li>
  );
}

function excelGroup(m: ReportPageModel) {
  return (
    <section className="repstart__grp" aria-label="Έχω ήδη το έντυπο σε Excel">
      <h3 className="repstart__h">
        Έχω ήδη το έντυπο σε Excel
        <small>Η εφαρμογή γράφει τα στοιχεία μέσα στο δικό σου αρχείο. Το αρχείο σου δεν αλλάζει.</small>
      </h3>
      <ul className="replist-box">
        <li className="replist-row">
          <span className="replist-row__ic" aria-hidden="true">
            XLS
          </span>
          <div className="replist-row__txt">
            <div className="replist-row__top">
              <b className="replist-row__name">Φέρε ένα Excel που έχω…</b>
              <span className="replist-row__acts">
                <Button size="sm" variant="outline" onClick={m.upload}>
                  Διάλεξε αρχείο…
                </Button>
              </span>
            </div>
            <span className="replist-row__say">Διαλέγεις το αρχείο (.xlsx) και λες σε ποια στήλη μπαίνει τι.</span>
          </div>
        </li>
        {m.tpls.map((t) => fileRow(m, t))}
      </ul>
    </section>
  );
}

/** «Αρχή»: «Από πού θέλεις να ξεκινήσεις;» */
export function StepStart({ m }: { m: ReportPageModel }) {
  const { mode, tpl, build, startBuild } = m;
  const unit = useShownUnit();
  const cur = mode === 'build' && !tpl ? build?.title || 'Απλή λίστα' : tpl?.name;
  const ready: Tile[] = shownPresets(m.state.settings).map((p) => ({
    key: p.id,
    name: p.name,
    help: p.help,
    go: () => startBuild(p.opts, p.name, true, false, p),
  }));
  const zero: Tile[] = [
    {
      key: 'list',
      name: 'Απλή λίστα',
      help: 'Α/Α, βαθμός, ονοματεπώνυμο. Προσθέτεις όσες στήλες θέλεις.',
      go: () => startBuild(blankBuild(), ''),
    },
    {
      key: 'blank',
      name: 'Κενός πίνακας',
      help: 'Δικές σου στήλες και γραμμές, χωρίς άτομα. Γράφεις ό,τι θέλεις στα κελιά ή τον αφήνεις για το χέρι.',
      go: () => startBuild(blankBuild(), '', false, true),
    },
  ];
  return (
    <div className="repstart">
      {cur && (
        <Alert tone="info">
          {'Ξεκίνησες από: '}
          <b>{cur}</b>. Διάλεξε άλλο, ή πάτα «Συνέχισε».
        </Alert>
      )}
      {group('Από ένα έτοιμο υπόδειγμα', 'Το πιο γρήγορο: βγαίνει έτοιμο με τα στοιχεία ' + unit.of + '.', ready)}
      {group('Από την αρχή', 'Διαλέγεις εσύ τις στήλες, με 5 ερωτήσεις.', zero)}
      {excelGroup(m)}
    </div>
  );
}
