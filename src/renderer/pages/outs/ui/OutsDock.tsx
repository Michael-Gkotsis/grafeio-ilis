// The dock «Το χαρτί» of the «Εξοδούχοι» screen and its preview (UX v2 step 3).
// Purpose: `OutsDock` (counters in words, «Δες το χαρτί», «Εκτύπωση», «Αποθήκευση σε Excel», «Υπογραφές στο χαρτί…», and the
//   format of the Excel) and `OutsPreview` (the real file of the day as pages).
// Does NOT: make the file (the export context does) or hold state (the screen passes the preview flag and the header pick).
// Owner layer: renderer/pages/outs. Why: replaces the old counters + Excel bar; the three buttons are the same on every paper.
// Covering test: test/screens-main.test.ts, test/outs-page-view.test.ts.
import { Button, Dialog } from '../../../shared/ui';
import { ExportDock, PrintButton } from '../../../widgets/export';
import type { HeadPickState } from '../../../entities/doc-head';
import { RealPreview } from '../../../widgets/real-preview';
import { dm, dow } from '../../../../shared/dates';
import { isOutsAll } from '../../../../shared/domain';
import type { Outs } from '../model/useOuts';
import { OutsFmtSelect } from './OutsFmtSelect';

/** The counters in words: «2 έξοδοι · 1 ΔΝ · 174 μένουν». */
export const outsStatus = (o: Outs) =>
  [
    o.cnt('OUT') + (o.cnt('OUT') === 1 ? ' έξοδος' : ' έξοδοι') + (o.autoN ? ' (' + o.autoN + ' αυτόματα)' : ''),
    o.cnt('DN') + ' ΔΝ',
    o.sat ? o.cnt('DNSK') + ' ΔΝ ΣΚ' : '',
    o.stayN + ' μένουν',
    o.awayN ? o.awayN + ' σε άδεια' : '',
  ]
    .filter(Boolean)
    .join(' · ');

/** The dock; the format select of the Excel is its first item. With unsaved changes the Excel is shut, and the dock says why. */
export function OutsDock({ o, pick, onView }: { o: Outs; pick: HeadPickState; onView: () => void }) {
  const unsaved = o.nChanges > 0;
  return (
    <ExportDock
      kind="outs"
      date={o.date}
      label={isOutsAll(o.state.settings) ? 'η δύναμη (όλη)' : 'οι εξοδούχοι και παραμένοντες'}
      title={
        <>
          ΕΞΟΔΟΥΧΟΙ {dow(o.date)} {dm(o.date)}
        </>
      }
      printName={'ΕΞΟΔΟΥΧΟΙ ' + dow(o.date) + ' ' + dm(o.date)}
      status={unsaved ? 'Αποθήκευσε πρώτα για να βγει το Excel' : outsStatus(o)}
      tone={unsaved ? 'warn' : undefined}
      disabled={unsaved}
      onView={unsaved ? undefined : onView}
      pick={pick}
      extra={<OutsFmtSelect />}
    />
  );
}

/** «Το χαρτί · …»: the same file the export writes, as pages. */
export function OutsPreview({ o, pick, onClose }: { o: Outs; pick: HeadPickState; onClose: () => void }) {
  return (
    <Dialog
      size="xl"
      title={'Το χαρτί · ΕΞΟΔΟΥΧΟΙ ' + dm(o.date)}
      description="Είναι το ίδιο αρχείο που βγαίνει στο Excel."
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Κλείσε
          </Button>
          <PrintButton kind="outs" date={o.date} label="οι εξοδούχοι" variant="outline" take={pick.take} />
        </>
      }
    >
      <RealPreview req={{ kind: 'outs', date: o.date, headId: pick.headId }} watch={o.state} />
    </Dialog>
  );
}
