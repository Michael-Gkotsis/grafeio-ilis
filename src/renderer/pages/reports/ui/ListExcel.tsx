// Έντυπα › «Τα Excel που έφερα»: how an own Excel works in three steps, one row for each file (its name, where it came
// from and the forms that use it, «Νέο έντυπο από αυτό» and «Περισσότερα ▾»), and where the forms of the unit are.
// Purpose: `ExcelTab`.
// Does NOT: hold state or run anything (model/useReportsList.ts), read a file, or set the forms of the unit for ΦΡΟΥΡΑ,
//   ΗΚΑΙ and Εξοδούχους (Ρυθμίσεις › Αρχεία Excel).
// Owner layer: renderer/pages/reports. Why: the old table of templates becomes rows with one main button (Έντυπα
//   redesign, plan section 5, picture 20).
// Covering test: test/screens-main.test.ts, test/reports-list.test.ts.
import { newForm } from '../../../../shared/repPage';
import type { Report, RepTpl } from '../../../../shared/reports';
import { Button, GoLink, MoreMenu, NextStep, type MoreSection } from '../../../shared/ui';
import { broughtTpls, tplWords } from '../model/listView';
import { unitPapers, usedWhy } from '../model/repShown';
import type { ReportsList } from '../model/useReportsList';

const unitFormsLink = (
  <GoLink view="templates" params={{ tab: 'files' }}>
    Ρυθμίσεις › Αρχεία Excel
  </GoLink>
);

const HOW: [title: string, text: string][] = [
  ['Φέρνεις το Excel σου', 'Το έντυπο όπως το έχει η μονάδα, άδειο.'],
  ['Λες πού γράφει τι', 'Σε ποια στήλη μπαίνει το όνομα, ο βαθμός και τα άλλα στοιχεία.'],
  ['Το βγάζεις όποτε θέλεις', 'Η εφαρμογή γεμίζει ένα αντίγραφο. Το αρχείο σου δεν αλλάζει.'],
];

// «Πώς δουλεύει»: the three steps of an own Excel
function howCard() {
  return (
    <ol className="replist-how" aria-label="Πώς δουλεύει ένα δικό σου Excel">
      {HOW.map(([title, text], i) => (
        <li key={title} className="replist-how__step">
          <span className="replist-how__n" aria-hidden="true">
            {i + 1}
          </span>
          <span className="replist-how__txt">
            <b>{title}</b>
            {text}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** The rare actions of a file, for its «Περισσότερα ▾». A file that forms use cannot be deleted, and says why. */
function fileMenu({ setDelAsk, state }: ReportsList, t: RepTpl, used: Report[]): MoreSection[] {
  return [
    {
      key: 'file',
      rows: [
        {
          key: 'open',
          label: 'Άνοιξέ το στο Excel',
          tip: 'Αλλάζεις μορφή, λογότυπο, στήλες στο Excel. Οι αλλαγές ισχύουν από το επόμενο έντυπο.',
          onClick: () => window.api.repOpenTpl(t.file),
        },
      ],
    },
    {
      key: 'del',
      rows: [
        {
          key: 'del',
          label: 'Σβήσε το αρχείο…',
          danger: true,
          disabled: used.length > 0,
          why: usedWhy(state.settings, used),
          onClick: () => setDelAsk({ t }),
        },
      ],
    },
  ];
}

function fileRow(m: ReportsList, t: RepTpl) {
  const used = m.usedBy(t);
  return (
    <li key={t.id} className="replist-row">
      <span className="replist-row__ic" aria-hidden="true">
        XLS
      </span>
      <div className="replist-row__txt">
        <div className="replist-row__top">
          <b className="replist-row__name">{t.name}</b>
          <span className="replist-row__acts">
            <Button size="sm" onClick={() => m.openForm(newForm({ start: 'tpl', tpl: t.id }))}>
              Νέο έντυπο από αυτό
            </Button>
            <MoreMenu small={true} name={'Περισσότερα: ' + t.name} sections={fileMenu(m, t, used)} />
          </span>
        </div>
        <span className="replist-row__say">{tplWords(t, used, m.state.settings)}</span>
      </div>
    </li>
  );
}

/** The tab «Τα Excel που έφερα»: the three steps, the rows of the files (or a note with none) and the unit's forms. */
export function ExcelTab({ m }: { m: ReportsList }) {
  const own = broughtTpls(m.tpls);
  const unit = unitPapers(m.state.settings);
  return (
    <div className="replist">
      {howCard()}
      {own.length ? (
        <ul className="replist-box" aria-label="Τα Excel που έφερα">
          {own.map((t) => fileRow(m, t))}
        </ul>
      ) : (
        <div className="ui-card empty">
          Δεν έχεις φέρει ακόμα κανένα Excel. Πάτα «Φέρε ένα Excel που έχω…», πάνω δεξιά.
        </div>
      )}
      {unit && (
        <NextStep tone="info" title={'Τα έντυπα της μονάδας για ' + unit + ' δεν είναι εδώ.'}>
          Τα ορίζεις, και τον «Χάρτη…» τους, στις {unitFormsLink}.
        </NextStep>
      )}
    </div>
  );
}
