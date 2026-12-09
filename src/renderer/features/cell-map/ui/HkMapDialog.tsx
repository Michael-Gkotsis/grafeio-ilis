// The dialog «Χάρτης προτύπου: ΗΚΑΙ»: the user says on a picture of the sheet what every heading of the form means.
//
// Purpose: `HkMapDialog` shows the picker of the sheet of the front page and «Άλλο φύλλο του αρχείου» (when the file has
//   more than one sheet; the back side of the form is often on its own sheet, step 5c), the body with the two tabs,
//   and the bar at the bottom (ui/MapFoot.tsx): what is missing, and the two saves: «for later» (the app does not use
//   the map yet) and «save and use» (open only when no label wants an answer and every ΗΚΑΙ row and state has a cell or
//   the answer «not on this form»). The screen takes the whole window (`size="full"`, Έντυπα redesign step H).
// Does NOT: hold the state (model/useHkMap.ts does) or read the file (main reads it; the file is never written).
// Owner layer: renderer/features/cell-map.
// Why: ported from main (#594; #603 the back page). Step 3b of the template map (@decision Michael 4/12).
// Covering test: test/cell-map-hk-screen.test.ts, test/cell-map-back.test.ts (the dialog flow in jsdom).
import { HK } from '../../../../core/model/unit';
import { Alert, Dialog, Select, type ValueEvent } from '../../../shared/ui';
import { useHkMap } from '../model/useHkMap';
import { HkMapBody } from './HkMapBody';
import { HkSideBody } from './HkSideBody';
import { SideSelect } from './ListsNote';
import { MapFoot } from './MapFoot';

/** Props of `HkMapDialog`; `file` empty = the bound ΗΚΑΙ template. */
export interface HkMapDialogProps {
  file?: string;
  onClose: () => void;
  onSaved?: () => void;
}

type Hook = ReturnType<typeof useHkMap>;

/** The picker of the sheet of the front page and «Άλλο φύλλο του αρχείου»; nothing when the file has one sheet. */
function SheetPick({ m }: { m: Hook }) {
  const { model, hb } = m;
  if (!model || model.sheets.length < 2) return null;
  return (
    <div className="field-row">
      <div className="field cmap__pick">
        <label className="field__label" htmlFor="hm-sh">
          Φύλλο της μπροστινής σελίδας
        </label>
        <Select
          id="hm-sh"
          className="ui-input"
          value={model.sheet}
          onChange={(e: ValueEvent) => m.load(e.target.value)}
        >
          {model.sheets.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </Select>
      </div>
      <SideSelect
        sheets={model.sheets}
        main={model.sheet}
        value={hb.view}
        slots={hb.side}
        busy={hb.busy}
        onChange={hb.go}
      />
    </div>
  );
}

/** The screen of the other sheet the user picked; null = the sheet of the front page is on the screen. */
function sideBody(m: Hook) {
  const { model, hb } = m;
  if (!model || !hb.sideModel) return null;
  return (
    <HkSideBody
      model={hb.sideModel}
      main={model.sheet}
      slots={hb.viewSlots}
      props={hb.viewProps}
      note={hb.bk.note}
      sel={m.sel}
      zoom={m.zoom}
      date={m.date}
      onSel={m.onSel}
      onZoom={m.onZoom}
      put={hb.put}
      drop={hb.drop}
      old={m.old}
    />
  );
}

/** The dialog. */
export function HkMapDialog({ file, onClose, onSaved }: HkMapDialogProps) {
  const m = useHkMap(file, onSaved, onClose);
  const { model, hb } = m;
  return (
    <Dialog
      size="full"
      title={'Χάρτης προτύπου: ' + HK()}
      description={model ? model.name + ' · φύλλο «' + model.sheet + '»' : ''}
      onClose={onClose}
      dirty={m.dirty}
      footer={<MapFoot why={m.why} empty={!model || !m.slotsN} moved={!!m.moved} save={m.save} />}
    >
      <SheetPick m={m} />
      {m.err ? (
        <Alert tone="bad">
          <span>{m.err}</span>
        </Alert>
      ) : !model ? (
        <p className="note">Διαβάζεται το αρχείο…</p>
      ) : (
        <HkMapBody
          model={model}
          st={m.settings}
          d={m.d}
          props={m.props}
          tab={m.tab}
          sel={m.sel}
          zoom={m.zoom}
          date={m.date}
          values={m.values}
          trial={m.trial}
          trialErr={m.trialErr}
          busy={m.busy}
          onTab={m.onTab}
          onSel={m.onSel}
          onZoom={m.onZoom}
          onDate={m.onDate}
          setHead={m.setHead}
          setOwn={m.setOwn}
          back={m.back}
          acceptAll={m.acceptAll}
          setSkip={m.setSkip}
          setZero={m.setZero}
          moved={m.moved}
          grow={m.grow}
          bk={hb.bk}
          side={sideBody(m)}
          old={m.old}
        />
      )}
    </Dialog>
  );
}
