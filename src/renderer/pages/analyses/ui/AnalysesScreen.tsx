// The screen «Αναλύσεις»: a question as one sentence, the chart that fits it, and the people behind every number.
//
// Purpose: `AnalysesScreen` opens on the gallery of ready questions («Νέα ανάλυση»). The editor is the kept list or the
//   list of data (left), the head with the name and the buttons «Αποθήκευση», «Μετονομασία», «Διαγραφή…», «Αντιγραφή»,
//   the sentence or the shelves of the list of data, the row of charts and the result.
// Does NOT: run the question (the worker, through useAnalysis.ts) or hold the engine's rules (core/analytics).
// Owner layer: renderer/pages/analyses. Why: one screen for EVERY office, also a single company; in another office or
//   «Όλη η Μονάδα» the data are copies, so the commands leave the head (`<Writable>`) and the question still runs.
// Covering test: test/analyses-screen.test.ts.
import { Button, Dialog, PageHeader } from '../../../shared/ui';
import { Writable } from '../../../shared/model';
import { useAnalysis, type AnalysisModel } from '../model/useAnalysis';
import { useGallery, type GalleryModel } from '../model/useGallery';
import { useKept, type KeptModel } from '../model/useKept';
import { Board } from './Board';
import { ChartPick } from './ChartPick';
import { DataList } from './DataList';
import { EditBar } from './EditBar';
import { Gallery } from './Gallery';
import { KeptList } from './KeptList';
import { NameDialog } from './NameDialog';
import { ReadyPage } from './ReadyPage';
import { Result } from './Result';
import { Sentence } from './Sentence';
import { Shelves } from './Shelves';

const NAME_ASK = {
  save: ['Αποθήκευση ανάλυσης', 'Αποθήκευση'],
  rename: ['Μετονομασία ανάλυσης', 'Μετονομασία'],
  copy: ['Αντιγραφή ανάλυσης', 'Αντιγραφή'],
} as const;

/** The dialogs the head opens: a name, or the question before a delete. */
function Asks({ k }: { k: KeptModel }) {
  const { ask } = k;
  if (ask === 'save' || ask === 'rename' || ask === 'copy')
    return (
      <NameDialog
        title={NAME_ASK[ask][0]}
        button={NAME_ASK[ask][1]}
        start={k.nameStart}
        onOk={k.confirm}
        onClose={() => k.setAsk(null)}
      />
    );
  if (ask !== 'delete') return null;
  return (
    <Dialog
      role="alertdialog"
      title={'Διαγραφή: ' + (k.current?.name ?? '')}
      description="Η ανάλυση θα διαγραφεί από τη λίστα σου. Μπορείς να την πάρεις πίσω με «Αναίρεση»."
      onClose={() => k.setAsk(null)}
      footer={
        <>
          <Button variant="outline" data-autofocus="" onClick={() => k.setAsk(null)}>
            Άκυρο
          </Button>
          <Button variant="destructive" onClick={k.remove}>
            Διαγραφή
          </Button>
        </>
      }
    />
  );
}

/** «Νέα ανάλυση»: the ready questions and «Από την αρχή…». */
function Start({ m, g }: { m: AnalysisModel; g: GalleryModel }) {
  return (
    <div className="an__main">
      <PageHeader title="Νέα ανάλυση" sub="Διάλεξε μια ερώτηση. Μετά την αλλάζεις όπως θέλεις.">
        <Button variant="ghost" onClick={m.blank}>
          Από την αρχή…
        </Button>
      </PageHeader>
      <Gallery m={m} g={g} />
    </div>
  );
}

/** «Αναλύσεις». */
export function AnalysesScreen() {
  const m = useAnalysis();
  const k = useKept(m);
  const g = useGallery(m);
  const editing = m.page === 'edit';
  return (
    <div className="an">
      {editing && m.how === 'list' ? <DataList m={m} /> : <KeptList m={m} k={k} />}
      {editing ? (
        <div className="an__main">
          <PageHeader
            title={k.current?.name ?? 'Νέα ανάλυση'}
            sub="Γράψε την ερώτηση με λόγια ή διάλεξε από τη λίστα, και διάλεξε πώς θα φαίνεται."
          >
            <Writable>
              {k.current && (
                <>
                  <Button variant="outline" onClick={() => k.setAsk('rename')}>
                    Μετονομασία
                  </Button>
                  <Button variant="outline" onClick={() => k.setAsk('copy')}>
                    Αντιγραφή
                  </Button>
                  <Button variant="outline" onClick={() => k.setAsk('delete')}>
                    Διαγραφή…
                  </Button>
                </>
              )}
              <Button disabled={!!k.current && !k.changed} why="Δεν άλλαξε κάτι από την αποθηκευμένη" onClick={k.save}>
                Αποθήκευση
              </Button>
            </Writable>
          </PageHeader>
          <EditBar m={m} />
          {m.how === 'list' ? <Shelves m={m} /> : <Sentence m={m} />}
          <ChartPick m={m} />
          <Result m={m} />
        </div>
      ) : m.page === 'board' ? (
        <Board m={m} />
      ) : m.page === 'ready' ? (
        <ReadyPage m={m} />
      ) : (
        <Start m={m} g={g} />
      )}
      <Asks k={k} />
    </div>
  );
}
