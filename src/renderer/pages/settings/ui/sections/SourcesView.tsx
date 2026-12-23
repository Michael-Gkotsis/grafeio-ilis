// «Ρυθμίσεις › Αρχεία Excel»: for each kind the file, sheet and columns the app reads and where it writes its changes.
// Purpose: `SourcesView`; the rows, the «Έντυπα» card and the dialogs that one click on a row opens.
// Does NOT: hold state (model/useSources.ts) or draw a dialog (one file each in this folder).
// Owner layer: renderer/pages/settings. Why: moved verbatim from screens/sources.ts (Phase 6); the markup, keys and
//   text nodes are exactly what the htm version rendered. Recognition is automatic; what it does not find the sergeant
//   shows by clicking a cell, with the suggestion marked.
// Covering test: test/screens-settings-guide.test.ts, test/screens-dialogs-forms.test.ts.
import type { ListKind, SourceBinding } from '../../../../../shared/sources';
import { KINDS, sheetHost } from '../../../../../shared/sources';
import { DutyMapDialog } from '../../../../features/duty-map';
import { RosterMapDialog } from '../../../../features/roster-map';
import { fnShown } from '../../../../shared/lib/functions';
import { kindShown } from '../../../../shared/lib/sectionRules';
import { useStore } from '../../../../shared/model';
import { Button, Card, Dialog } from '../../../../shared/ui';
import { orderedKinds, newSheetFile } from '../../model/sourcesView';
import { useSources } from '../../model/useSources';
import { FormsCard } from './FormsCard';
import { ImportDialog } from './ImportDialog';
import { MapDialog } from './MapDialog';
import { MatchDialog } from './MatchDialog';
import { NewNameDialog } from './NewNameDialog';
import { RosterPreview } from './RosterPreview';
import { SheetImportDialog } from './SheetImportDialog';
import { UnlinkDialog } from './UnlinkDialog';
import { SourceRow } from './SourceRow';
import { WriteDialog } from './WriteDialog';

/** The dialog open over the section, if any. */
function layerDialogs(m: ReturnType<typeof useSources>) {
  const { layer, setLayer, close, read } = m;
  return (
    <>
      {layer?.kind === 'match' && (
        <MatchDialog
          book={layer.book}
          onClose={close}
          onMap={(list: ListKind, b: SourceBinding) =>
            setLayer({ kind: 'map', list, book: layer.book, b, back: layer })
          }
        />
      )}
      {layer?.kind === 'map' && (
        <MapDialog
          list={layer.list}
          book={layer.book}
          initial={layer.b}
          onClose={() => setLayer(layer.back || null)}
          onSaved={(b: SourceBinding, andRead: boolean) => {
            if (andRead) read(layer.list, b, layer.list === 'people' ? undefined : layer.book);
            else if (layer.list === 'people' && !layer.back) setLayer({ kind: 'write', list: 'people' });
            else setLayer(layer.back || null);
          }}
        />
      )}
      {layer?.kind === 'dutymap' && (
        <DutyMapDialog
          book={layer.book}
          b={layer.b}
          onClose={close}
          onSaved={(b: SourceBinding) => {
            read('duties', b, layer.book);
          }}
        />
      )}
      {layer?.kind === 'rostermap' && (
        <RosterMapDialog
          book={layer.book}
          b={layer.b}
          onClose={close}
          onSaved={(b: SourceBinding) => {
            read('people', b);
          }}
        />
      )}
      {layer?.kind === 'import' && <ImportDialog list={layer.list} book={layer.book} b={layer.b} onClose={close} />}
      {layer?.kind === 'sheet' && <SheetImportDialog list={layer.list} book={layer.book} b={layer.b} onClose={close} />}
      {layer?.kind === 'people' && (
        <Dialog size="lg" title="Ανάγνωση προσωπικού από το Excel" onClose={close}>
          <RosterPreview pv={layer.pv} onDone={close} onCancel={close} />
        </Dialog>
      )}
      {layer?.kind === 'name' && (
        <NewNameDialog
          kind={layer.list}
          st={m.settings}
          sheetIn={newSheetFile(layer.list, m.sources[layer.list])}
          onClose={close}
          onGo={(n: string) => {
            close();
            m.makeFile(layer.list, n);
          }}
        />
      )}
      {layer?.kind === 'unlink' && (
        <UnlinkDialog
          list={layer.list}
          file={m.sources[layer.list]?.file || ''}
          onClose={close}
          onGo={() => m.unlink(layer.list)}
        />
      )}
      {layer?.kind === 'write' && <WriteDialog list={layer.list} onClose={close} />}
    </>
  );
}

/** The «Αρχεία Excel ανά είδος» card, the «Έντυπα» card under it and the open dialog, if any. */
export function SourcesView() {
  const m = useSources();
  const { sources, st, setLayer, busy, saving, pick, edit, read, newFile, remove, toggle } = m;
  const { state } = useStore();
  const examples = [
    fnShown(state.settings, 'guard', 'p') && 'το Σ.Ι. κάποιου',
    fnShown(state.settings, 'records.pun', 'p') && 'μια ποινή',
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <div className="stack">
      <Card
        title="Αρχεία Excel ανά είδος"
        actions={
          <Button disabled={!!busy} onClick={() => pick(null)}>
            {busy === 'new' ? 'Ανάγνωση…' : 'Φέρε νέο Excel…'}
          </Button>
        }
      >
        <p className="note" style={{ marginTop: 0 }}>
          Για κάθε είδος: από ποιο Excel, φύλλο και πίνακα διαβάζει η εφαρμογή, και πού γράφει τις αλλαγές σου. Αλλάζεις
          κάτι εδώ{examples ? ` (π.χ. ${examples})` : ''} και γράφεται στο κελί του στο Excel. Η προηγούμενη έκδοση του
          αρχείου μένει στο <b>_προηγούμενα</b> δίπλα του.
        </p>
        <ul className="srclist">
          {orderedKinds(KINDS)
            .filter((id) => kindShown(state.settings, id))
            .map((id) => (
              <SourceRow
                key={id}
                kind={id}
                b={sources[id]}
                st={st.sources.find((x) => x.kind === id)}
                busy={busy === id}
                saving={!!saving}
                onPick={() => pick(id)}
                onEdit={() => edit(id)}
                onDutyMap={m.mapDuties}
                onRosterMap={m.mapRoster}
                onRead={() => read(id)}
                onWrite={() => setLayer({ kind: 'write', list: id })}
                onNew={() => newFile(id)}
                host={!!(sheetHost(id) && sources[sheetHost(id)!])}
                onRemove={() => remove(id)}
                onToggle={(on: boolean) => toggle(id, { write: on })}
                onAuto={(on: boolean) => toggle(id, { autoRead: on })}
              />
            ))}
        </ul>
      </Card>
      <FormsCard outs={st.forms} />
      {layerDialogs(m)}
    </div>
  );
}
