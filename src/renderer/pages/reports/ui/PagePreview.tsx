// Έντυπα › form page: the picture pane at the right (the sample, the pages, the group on view, the layout of the
// tables, the picture itself) and the two dialogs of the page (the question before changes are lost, «Θέσεις στο
// χαρτί…»).
// Purpose: `previewPane`, `pageDialogs`.
// Does NOT: make the picture (model/usePreview.ts asks main).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts (`ReportPage`); htm became TSX with the same
//   markup.
// Covering test: test/rep-page.test.ts.
import { TODAY } from '../../../../shared/docHead';
import type { Layout } from '../../../../shared/layout';
import { keepBands } from '../../../../shared/repBands';
import { PV_MAX, PV_SAMPLES, pageText, sampleName } from '../../../../shared/repPage';
import { cellOf } from '../../../../shared/reports';
import { sigsClean, sigsSaved } from '../../../../shared/sigs';
import { LayoutDialog, type LayExtra } from '../../../features/layout-edit';
import { Alert, Button, DiscardAsk, Segmented } from '../../../shared/ui';
import type { ReportPageModel } from '../model/useReportPage';
import { BandsPanel } from './BandsPanel';
import { Preview } from './Preview';
import { layHead } from './RepHeadRow';

// «Δείγμα», the buttons of step 3 of a made form, and the pages
function pvBar(m: ReportPageModel) {
  const { raw, sample, pickSample, mode, build, step, openExcel, setLay, r, pages, pg, setPage, prev } = m;
  return (
    <div className="rep-pvbar">
      {!raw && (
        <>
          <span className="rep-pvbar__lbl">Δείγμα:</span>
          <Segmented
            small={true}
            value={String(sample)}
            onChange={(v) => pickSample(+v)}
            items={PV_SAMPLES.map((n) => ({
              value: String(n),
              label: sampleName(n),
              tip: n
                ? 'Κάθε πίνακας δείχνει ως ' + n + ' γραμμές στην προεπισκόπηση. Το έντυπο βγαίνει πάντα με όλους.'
                : 'Κάθε πίνακας δείχνει όλες τις γραμμές του (ως ' + PV_MAX + ')',
            }))}
          />
        </>
      )}
      {mode === 'build' && build && step === 3 && (
        <span className="rep-pvbar__acts">
          <Button
            size="sm"
            variant="outline"
            onClick={openExcel}
            data-tip="Φτιάχνει το Excel και το ανοίγει, για λογότυπο, άλλη γραμματοσειρά ή ό,τι δεν έχει εδώ. Από εκεί και πέρα το αρχείο είναι το πρότυπο."
          >
            Άνοιξέ το στο Excel
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setLay(true)}
            data-tip="Σύρε κεφαλίδα, ημερομηνία, τίτλο και υπογραφές όπου θέλεις πάνω στο χαρτί. Ισχύει και στο Excel και στην εκτύπωση."
          >
            Θέσεις στο χαρτί…{r.layout && Object.keys(r.layout).length ? ' •' : ''}
          </Button>
        </span>
      )}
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
    </div>
  );
}

/** The right column of the page. */
export function previewPane(m: ReportPageModel) {
  const { raw, lbls, r, tname, prev, picking, setPicking, groups, g, setPvG, setPage, mode, nop } = m;
  const { bandItems, bands, bandIds, upd, pg, src, insp, onPick } = m;
  return (
    <div className="rep-page__pv">
      {pvBar(m)}
      {!raw && lbls.length > 0 && (
        <div className="rep-pvbar__cnt" role="status">
          {lbls.map((x) => (
            <span key={x.i}>{(r.more?.length ? x.i + 1 + ' · ' + tname(x.i) + ': ' : '') + x.t}</span>
          ))}
        </div>
      )}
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
      {mode === 'build' && !nop && !raw && bandItems.length > 1 && (
        <BandsPanel items={bandItems} bands={bands} set={(b) => upd({ bands: keepBands(bandIds, b) })} />
      )}
      <Preview
        pv={prev.pv}
        busy={prev.busy}
        page={pg}
        none={src ? undefined : 'Διάλεξε πρότυπο (βήμα 1) και η προεπισκόπηση φαίνεται εδώ.'}
        picking={!!picking}
        heads={raw ? [r.head, ...(r.more || []).map((t) => t.head)] : []}
        marks={raw ? [...r.cells.map((c) => c.ref), ...(insp?.tags || []).map((t) => t.ref)] : []}
        onPick={onPick}
      />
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

/** The question before unsaved changes are lost, and «Θέσεις στο χαρτί…». */
export function pageDialogs(m: ReportPageModel) {
  const { leaving, editing, setLeaving, onClose, lay, src } = m;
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
    </>
  );
}
