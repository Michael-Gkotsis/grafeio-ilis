// The dialog «Χάρτης προτύπου: Υπηρεσίες» (and «Εξοδούχοι», form `outs`): the user says on a picture of the sheet what
// the app writes in each cell.
//
// Purpose: `CellMapDialog` shows the pickers of the sheet and of the services form (when the file or the app has more than
//   one), the body with the two tabs, and the bar at the bottom (ui/MapFoot.tsx): what is missing, and the two saves:
//   «for later» (the app does not use the map yet) and «save and use» (open only when every seat of the app has a cell
//   or the answer «not on this form»; the Εξοδούχοι file: when the map has one name list). The screen takes the whole
//   window (`size="full"`, Έντυπα redesign step H): the picture of the form needs the room. «Άλλο φύλλο του αρχείου»
//   (step 5): the body shows another sheet of the same file and its cells go into the same map. The general services file
//   (PC.5b) has the switch of its sets on top instead of the select (ui/SetSwitch.tsx).
// Does NOT: hold the state (model/useCellMap.ts does) or read the file (main reads it; the file is never written).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#585). Step 2 of the template map (@decision Michael 4/12).
// Covering test: test/cell-map-screen.test.ts, test/cell-map-lists-screen.test.ts, test/cell-map-outs.test.ts (the
//   dialog flow in jsdom).
import type { FormKind } from '../../../../shared/sources';
import type { PendingCopy } from '../../../shared/model';
import { Alert, Dialog, Select, type ValueEvent } from '../../../shared/ui';
import { useCellMap } from '../model/useCellMap';
import { useSetSwitch } from '../model/useSetSwitch';
import { CellMapBody } from './CellMapBody';
import { SideSelect } from './ListsNote';
import { MapFoot } from './MapFoot';
import { PlacedNote } from './PlacedNote';
import { SetSwitch } from './SetSwitch';
import { liveMarks } from '../model/setSwitch';

/** Props of `CellMapDialog`; `file` empty = the bound template. */
export interface CellMapDialogProps {
  form: FormKind;
  file?: string;
  onClose: () => void;
  onSaved?: () => void;
  /** A new service that waits for its rows (PC.4a): they are copied into the draft when the form is loaded. */
  pending?: PendingCopy;
}

type Hook = ReturnType<typeof useCellMap>;

/** The pickers of the sheet of the map, of the services form and of another sheet; nothing when there is one of each. */
function Pickers({ m }: { m: Hook }) {
  const { model } = m;
  if (!model || (model.sheets.length < 2 && model.phases.length < 2)) return null;
  // PC.5b: the general file has a switch of its own for the sets
  const general = !!model.setMarks && model.phases.length > 1;
  return (
    <div className="field-row">
      {model.sheets.length > 1 && (
        <div className="field cmap__pick">
          <label className="field__label" htmlFor="cm-sh">
            Φύλλο του χάρτη
          </label>
          <Select
            id="cm-sh"
            className="ui-input"
            value={model.sheet}
            onChange={(e: ValueEvent) => m.load({ sheet: e.target.value, phase: model.phase })}
          >
            {model.sheets.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </Select>
        </div>
      )}
      {model.phases.length > 1 && !general && (
        <div className="field cmap__pick">
          <label className="field__label" htmlFor="cm-ph">
            Έντυπο υπηρεσιών
          </label>
          <Select
            id="cm-ph"
            className="ui-input"
            value={model.phase}
            onChange={(e: ValueEvent) => m.load({ sheet: model.sheet, phase: e.target.value })}
          >
            {model.phases.map((phase) => (
              <option key={phase.id} value={phase.id}>
                {phase.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      <SideSelect
        sheets={model.sheets}
        main={model.sheet}
        value={m.side ? m.side.sheet : ''}
        slots={m.d.slots}
        busy={m.sideBusy}
        onChange={m.goSide}
      />
    </div>
  );
}

/** The dialog. */
export function CellMapDialog({ form, file, onClose, onSaved, pending }: CellMapDialogProps) {
  const m = useCellMap(form, file, onSaved, onClose, pending);
  const { model } = m;
  // the save of the switch keeps `done` only while the map is complete
  const sets = useSetSwitch({
    model,
    dirty: m.dirty,
    load: m.load,
    saveStay: (then) => m.save(!!model?.saved?.done && !m.why, then),
  });
  return (
    <Dialog
      size="full"
      title={m.outs ? 'Χάρτης προτύπου: Εξοδούχοι' : 'Χάρτης προτύπου: Υπηρεσίες'}
      description={model ? model.name + ' · φύλλο «' + m.view + '»' : ''}
      onClose={onClose}
      dirty={m.dirty}
      footer={<MapFoot why={m.why} empty={!model || !m.d.slots.length} moved={!!m.moved} save={m.save} />}
    >
      {model?.setMarks && model.phases.length > 1 && (
        <SetSwitch
          marks={liveMarks(model.setMarks, model.phase, m.svcs, m.d)}
          active={model.phase}
          want={sets.want}
          onGo={sets.go}
          onSave={sets.save}
          onDiscard={sets.discard}
          onStay={sets.stay}
        />
      )}
      <Pickers m={m} />
      {m.placed && <PlacedNote note={m.placed} onSee={(refs) => m.onSel(refs, false)} onAcceptAll={m.acceptAll} />}
      {m.err ? (
        <Alert tone="bad">
          <span>{m.err}</span>
        </Alert>
      ) : !model ? (
        <p className="note">Διαβάζεται το αρχείο…</p>
      ) : (
        <CellMapBody
          key={m.view}
          model={m.side || model}
          svcs={m.svcs}
          d={m.vd}
          lists={m.lists}
          setGrow={m.setGrow}
          setDn={m.setDn}
          side={m.side ? { sheet: m.view, main: model.sheet } : undefined}
          tab={m.tab}
          sel={m.sel}
          show={m.show}
          zoom={m.zoom}
          date={m.date}
          values={m.values}
          trial={m.trial}
          trialErr={m.trialErr}
          busy={m.busy}
          onTab={m.onTab}
          onSel={m.onSel}
          onShow={m.onShow}
          onZoom={m.onZoom}
          onDate={m.onDate}
          apply={m.apply}
          accept={m.accept}
          reject={m.reject}
          acceptAll={m.acceptAll}
          setSkip={m.setSkip}
          seeSkip={m.seeSkip}
          rows={m.side ? undefined : m.rows}
          pickSvc={m.pickSvc}
          moved={m.side ? undefined : m.moved}
          old={m.old}
        />
      )}
    </Dialog>
  );
}
