// Έντυπα › form page: the paper pane at the right («Το χαρτί σου», how much of it shows, «Περισσότερα ▾» with the
// sample, the Excel, the places on the paper and the header of this time; the group on view, the picture itself, the
// pages and «Μεγάλωσε το χαρτί») and the dialogs of the page (the question before changes are lost, «Θέσεις στο
// χαρτί…», the header of this time, the large paper).
// Purpose: `previewPane`, `pageDialogs`.
// Does NOT: make the picture (model/usePreview.ts asks main).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`ReportPage`); htm became TSX with the same
//   markup.
// Covering test: test/rep-page.test.ts.
import { TODAY, headName, headPickOf, headPickShown } from '../../../../shared/docHead';
import type { Layout } from '../../../../shared/layout';
import { PV_MAX, PV_SAMPLES, pageText, sampleName } from '../../../../shared/repPage';
import { cellOf } from '../../../../shared/reports';
import { whichStep } from '../../../../core/tableview/things/words';
import { sigsClean, sigsSaved } from '../../../../shared/sigs';
import { LayoutDialog, type LayExtra } from '../../../features/layout-edit';
import { HeadPick } from '../../../entities/doc-head';
import { Alert, Button, Dialog, DiscardAsk, MoreMenu, Segmented, type MoreSection } from '../../../shared/ui';
import { paperQuery } from '../model/colRows';
import { STEP } from '../model/flow';
import { recOf } from '../model/recPage';
import { colAt, openHeads, sheetLetter } from '../model/mapRows';
import type { PickModel } from '../model/usePick';
import type { ReportPageModel } from '../model/useReportPage';
import { Preview } from './Preview';
import { SameFileDialog } from './SameFileDialog';
import { PickList, RecList } from './PickList';
import { layHead } from './RepHeadRow';

// «Περισσότερα ▾» of the paper: how many rows the sample shows, the Excel of the form, the places on the paper and
// the header of this output
function paperMenu(m: ReportPageModel): MoreSection[] {
  const { raw, sample, pickSample, mode, tpl, openExcel, setLay, r, state, runHead, setHeadAsk } = m;
  const heads = headPickOf(state.settings, 'reports', r.hdId);
  const moved = !!r.layout && Object.keys(r.layout).length > 0;
  return [
    ...(raw
      ? []
      : [
          {
            key: 'sample',
            title: 'Πόσες γραμμές δείχνει το δείγμα',
            rows: PV_SAMPLES.map((n) => ({
              key: 's' + n,
              label: n ? n + ' γραμμές' : sampleName(n),
              checked: sample === n,
              tip: n
                ? 'Κάθε πίνακας δείχνει ως ' + n + ' γραμμές εδώ. Το έντυπο βγαίνει πάντα με όλους.'
                : 'Κάθε πίνακας δείχνει όλες τις γραμμές του (ως ' + PV_MAX + ')',
              onClick: () => pickSample(n),
            })),
          },
        ]),
    {
      key: 'paper',
      title: 'Το χαρτί',
      rows: [
        {
          key: 'excel',
          label: 'Άνοιξέ το στο Excel',
          tip:
            mode === 'build'
              ? 'Φτιάχνει το Excel και το ανοίγει, για λογότυπο, άλλη γραμματοσειρά ή ό,τι δεν έχει εδώ. Από εκεί και πέρα το αρχείο είναι το πρότυπο.'
              : 'Ανοίγει το αρχείο σου στο Excel.',
          onClick: () => (mode === 'build' ? openExcel() : tpl && window.api.repOpenTpl(tpl.file)),
        },
        {
          key: 'lay',
          label: 'Θέσεις στο χαρτί…',
          value: moved ? 'έχει αλλαγές' : undefined,
          tip: 'Σύρε κεφαλίδα, ημερομηνία, τίτλο και υπογραφές όπου θέλεις πάνω στο χαρτί. Ισχύει και στο Excel και στην εκτύπωση.',
          onClick: () => setLay(true),
        },
        ...(headPickShown(heads)
          ? [
              {
                key: 'head',
                label: 'Επικεφαλίδα αυτή τη φορά…',
                value: headName(state.settings, runHead ?? heads.def),
                tip: 'Μόνο για το «Αποθήκευση και Βγάλε» αυτής της φοράς.',
                onClick: () => setHeadAsk(true),
              },
            ]
          : []),
      ],
    },
  ];
}

// «Πού γράφει» of a form on a file of the user, with a table with rows open: the paper has two tabs, marks the
// heading of the open column, and a press on a cell opens the row of its column
const mapOn = ({ step, mode, vsel, insp }: ReportPageModel) =>
  step === STEP.cols && mode === 'upload' && vsel < 0 && !!insp;

// the heading cell of the open column (in the filled paper only the first table keeps its row number)
function mapMarks(m: ReportPageModel): string[] {
  if (!mapOn(m)) return [];
  const t = openHeads(m, m.cti);
  const h = t.headers?.[m.cv.open];
  return h && (m.raw || !t.id) ? [sheetLetter(h.c) + t.head] : [];
}

// a press on a cell of the paper: the cell the step waits for, else the row of the column of that cell
function paperPick(m: ReportPageModel, addr: string) {
  if (m.picking) return m.onPick(addr);
  if (!mapOn(m)) return;
  const i = (openHeads(m, m.cti).headers || []).findIndex((h) => h.c === colAt(addr));
  if (i >= 0) m.cv.openCol(i);
}

// on «Ποιοι μπαίνουν» the pane also has the list of the people of the open table, or of the rows of its records
const whoList = ({ step, nop, open, recNames, r, cti }: ReportPageModel) => {
  // a table of many offices has no list and no number until main has answered
  if (step !== STEP.pick || nop || (!recNames && (cti ? r.more?.[cti - 1] : r)?.rec?.offices)) return null;
  return recNames ? { n: recNames.length, p: null } : open.p && { n: open.p.rows.length, p: open.p };
};

// «Ποια οχήματα μπαίνουν» for a table of records, else «Ποιοι μπαίνουν»
const tabWord = (m: ReportPageModel) => {
  const of = recOf(m.r, m.cti);
  return of ? whichStep(of) : 'Ποιοι μπαίνουν';
};

// «Το χαρτί σου», how much of it shows, and «Περισσότερα ▾»; on «Ποιοι μπαίνουν» two tabs: the paper, the people
function paperHead(m: ReportPageModel) {
  const { raw, lbls, r, tname, pvTab, setPvTab } = m;
  const who = whoList(m);
  const list = !!who && pvTab === 'who';
  return (
    <div className="repflow__ph">
      {mapOn(m) ? (
        <Segmented
          small={true}
          label="Τι δείχνει το χαρτί"
          value={raw ? 'tpl' : 'filled'}
          onChange={m.setView}
          items={[
            { value: 'filled', label: 'Το χαρτί με στοιχεία' },
            { value: 'tpl', label: 'Το άδειο πρότυπο' },
          ]}
        />
      ) : who ? (
        <Segmented
          small={true}
          label="Τι δείχνει η δεξιά στήλη"
          value={pvTab}
          onChange={setPvTab}
          items={[
            { value: 'paper', label: 'Το χαρτί σου' },
            { value: 'who', label: tabWord(m) + ' (' + who.n + ')' },
          ]}
        />
      ) : (
        <b>Το χαρτί σου</b>
      )}
      <span className="repflow__phn" role="status">
        {!raw &&
          !list &&
          !mapOn(m) &&
          lbls.map((x) => <span key={x.i}>{(r.more?.length ? x.i + 1 + ' · ' + tname(x.i) + ': ' : '') + x.t}</span>)}
      </span>
      {!list && <MoreMenu small={true} name="Περισσότερα: το χαρτί" sections={paperMenu(m)} />}
    </div>
  );
}

// the tab «Ποιοι μπαίνουν»: the people of the open table («Ποτέ», another one, out, one by name), or the rows of its
// records as the paper names them
function whoPane(m: ReportPageModel, p: PickModel | null) {
  const { tr, upd } = m.open;
  const pk = tr.pick;
  return (
    <div className="rep-page__pv">
      {paperHead(m)}
      {p ? (
        <PickList
          p={p}
          kind={tr.kind}
          fill={true}
          onNever={(id: number) =>
            upd({ pick: { ...pk, never: [...(pk.never || []), id], always: (pk.always || []).filter((x) => x !== id) } })
          }
        />
      ) : (
        <RecList names={m.recNames || []} label={tabWord(m)} />
      )}
    </div>
  );
}

// the pages and «Μεγάλωσε το χαρτί», under the paper
function paperFoot(m: ReportPageModel) {
  const { pages, pg, setPage, prev, setBig } = m;
  return (
    <div className="repflow__pf">
      {mapOn(m) && !m.picking && <span className="note">Πάτα ένα κελί στο χαρτί για να ανοίξεις τη στήλη του.</span>}
      {pages > 1 && (
        <span className="rep-pvbar__pg">
          <Button
            size="icon"
            variant="ghost"
            aria-label="Προηγούμενη σελίδα"
            data-tip="Προηγούμενη σελίδα"
            disabled={pg <= 1}
            onClick={() => setPage(pg - 1)}
          >
            ‹
          </Button>
          <span role="status">{pageText(pg, prev.pv!.pages)}</span>
          <Button
            size="icon"
            variant="ghost"
            aria-label="Επόμενη σελίδα"
            data-tip="Επόμενη σελίδα"
            disabled={pg >= pages}
            onClick={() => setPage(pg + 1)}
          >
            ›
          </Button>
        </span>
      )}
      <Button
        size="sm"
        variant="ghost"
        className="repflow__big"
        disabled={!prev.pv}
        why="Το χαρτί δεν είναι έτοιμο ακόμα"
        onClick={() => setBig(true)}
      >
        Μεγάλωσε το χαρτί
      </Button>
    </div>
  );
}

// «Στήλες» of a form the app makes: the paper marks the open column, and a press on a column of the paper opens it
function colMark({ step, mode, build, nop, vsel, r, ti, cv, prev }: ReportPageModel) {
  if (step !== STEP.cols || mode !== 'build' || !build || nop || vsel >= 0) return {};
  const shown = (prev.pv?.counts || []).map((c) => c.shown);
  const t = Math.min(ti, (build.more || []).length);
  return { col: paperQuery(build, r.kind, t, cv.open, shown), onCol: cv.openCol };
}

/** The right column of the page. */
export function previewPane(m: ReportPageModel) {
  const { raw, r, prev, picking, setPicking, groups, g, setPvG, setPage } = m;
  const { pg, src, insp } = m;
  const who = whoList(m);
  if (who && m.pvTab === 'who') return whoPane(m, who.p);
  return (
    <div className="rep-page__pv">
      {paperHead(m)}
      {prev.err && <Alert tone="bad">{prev.err}</Alert>}
      {picking && (
        <div className="rep-pickhint" role="status">
          <b>Κάνε κλικ σε ένα κελί</b>{' '}
          {picking === '#head'
            ? 'της γραμμής με τις επικεφαλίδες'
            : picking.startsWith('#head:')
              ? 'της γραμμής με τις επικεφαλίδες του ' + (picking === '#head:+' ? 'νέου πίνακα' : 'πίνακα')
              : 'για «' + (cellOf(picking)?.label || '') + '»'}{' '}
          <Button size="sm" variant="ghost" onClick={() => setPicking(null)}>
            Άκυρο
          </Button>
        </div>
      )}
      {groups.length > 1 && !raw && (
        // biome-ignore lint/a11y/useSemanticElements: frozen DOM, the same markup and keys as before the move
        <div className="rep-chips rep-pvgroups" role="group" aria-label="Ποια ομάδα δείχνει η προεπισκόπηση">
          {groups.map((x) => (
            <button
              key={x.key}
              type="button"
              className="ui-chip ui-chip--sm"
              aria-pressed={x === g}
              onClick={() => {
                setPvG(x.key);
                setPage(1);
              }}
            >
              {x.short}
              {' ('}
              {x.rows.length})
            </button>
          ))}
        </div>
      )}
      <Preview
        pv={prev.pv}
        busy={prev.busy}
        page={pg}
        none={src ? undefined : 'Διάλεξε από πού ξεκινάς και το χαρτί φαίνεται εδώ.'}
        picking={!!picking}
        heads={raw ? [r.head, ...(r.more || []).map((t) => t.head)] : []}
        marks={[
          ...(raw ? [...r.cells.map((c) => c.ref), ...(insp?.tags || []).map((t) => t.ref)] : []),
          ...mapMarks(m),
        ]}
        onPick={(addr) => paperPick(m, addr)}
        {...colMark(m)}
      />
      {paperFoot(m)}
    </div>
  );
}

// «Θέσεις στο χαρτί…» of the form on the page
function layoutDialog(m: ReportPageModel, src: NonNullable<ReportPageModel['src']>) {
  const { r, mode, state, setLay, layN, sigN, upd, pvIds, d } = m;
  return (
    <LayoutDialog
      title={r.name || 'Νέο έντυπο'}
      sigs={r.sigs ? sigsClean(r.sigs) : mode === 'build' ? sigsSaved(state.settings, 'reports') : undefined}
      initial={r.layout ? { main: r.layout } : undefined}
      onClose={() => setLay(false)}
      onSave={(l: Layout | undefined, x?: LayExtra) => {
        layN.current = sigN(r);
        upd({ layout: l?.main, hdId: x?.hdId, images: x?.images?.length ? x.images : undefined });
      }}
      {...layHead(r, state.settings)}
      req={(l: Layout, x?: LayExtra) => ({
        headId: x?.hdId ?? TODAY,
        report: {
          ...r,
          ...(r.sigs ? { sigs: sigsClean(r.sigs) } : {}),
          layout: l.main,
          hdId: x?.hdId,
          images: x?.images,
        },
        ...('build' in src ? { build: src.build } : { file: src.file }),
        ids: pvIds,
        date: d,
      })}
    />
  );
}

// «Επικεφαλίδα αυτή τη φορά»: the picker every export uses, for the «Αποθήκευση και Βγάλε» of this time
function headDialog({ r, runHead, setRunHead, setHeadAsk }: ReportPageModel) {
  return (
    <Dialog
      title="Επικεφαλίδα αυτή τη φορά"
      description="Ισχύει μόνο για το «Αποθήκευση και Βγάλε» αυτής της φοράς. Μετά ισχύει ξανά η αρχική (★)."
      onClose={() => setHeadAsk(false)}
      footer={
        <Button data-autofocus="" onClick={() => setHeadAsk(false)}>
          Εντάξει
        </Button>
      }
    >
      <HeadPick form="reports" own={r.hdId} value={runHead} onChange={setRunHead} id="wiz-run-head" />
    </Dialog>
  );
}

// «Μεγάλωσε το χαρτί»: the same picture in a large window
function bigDialog({ prev, pg, setBig }: ReportPageModel) {
  return (
    <Dialog
      title="Το χαρτί σου"
      size="xl"
      onClose={() => setBig(false)}
      footer={
        <Button data-autofocus="" onClick={() => setBig(false)}>
          Κλείσε
        </Button>
      }
    >
      <div className="repflow__bigpv">
        <Preview pv={prev.pv} busy={prev.busy} page={pg} />
      </div>
    </Dialog>
  );
}

/** The question before unsaved changes are lost, «Θέσεις στο χαρτί…», the header of this time and the large paper. */
export function pageDialogs(m: ReportPageModel) {
  const { leaving, editing, setLeaving, onClose, lay, src, headAsk, big } = m;
  return (
    <>
      {leaving && (
        <DiscardAsk
          text={
            editing
              ? 'Οι αλλαγές στο έντυπο δεν αποθηκεύτηκαν. Αν κλείσεις, μένει όπως ήταν.'
              : 'Το έντυπο δεν αποθηκεύτηκε. Αν κλείσεις, χάνονται όσα διάλεξες.'
          }
          onStay={() => setLeaving(false)}
          onLeave={onClose}
        />
      )}
      {lay && src && layoutDialog(m, src)}
      {headAsk && headDialog(m)}
      {big && bigDialog(m)}
      {m.same && <SameFileDialog old={m.same.old} hasForm={m.r.cols.length > 0} onAnswer={m.answerSame} />}
    </>
  );
}
