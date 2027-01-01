// «Ρυθμίσεις › Υπηρεσίες και αργίες › Υπηρεσίες» card: the services of a ΦΡΟΥΡΑ form, active or not, armed or not.
// Purpose: `BlocksCard` (Michael, 20/10 and 22/10): the forms as tabs, one line per service with badges (main #531,
//   Michael 3/12), turn a service on or off, edit it, and in its «⋯» menu move it up or down, a new version, delete it;
//   the Λ/Υ and Δ/Υ one by one, «Κρύψε» ΣΒΕΝ/ΣΠΕΝ (Michael, 1/12: parts in BlockExtras.tsx).
// Does NOT: hold state (model/useBlocks.ts) or the texts (model/blocksView.ts); the dialogs are in
//   features/duty-blocks.
// Owner layer: renderer/pages/settings. Why: moved from screens/settings.ts (Phase 6, S4); main #531 redrew the rows
//   and the form picker, here in BEM (blocks.css) with the shared Badge and the registry-kit MenuBtn. The service row is
//   a plain function.
// Covering test: test/screens-settings-guide.test.ts, test/settings-blocks-view.test.ts.
import type { ChangeEvent } from 'react';
import { PHASE_NAME, phaseList, type BlockDef, type Phase } from '../../../../../shared/domain';
import { AddBlockDialog, EditBlockDialog, PhaseDialog } from '../../../../features/duty-blocks';
import { Alert, Badge, Button, Card, Switch } from '../../../../shared/ui';
import { MenuBtn } from '../../../../widgets/registry-kit';
import {
  VERSION_TIP,
  activeTip,
  blockRows,
  lyPosts,
  moveOf,
  phaseTip,
  rowBadges,
  rowLine,
} from '../../model/setup/blocksView';
import { dutyShows } from '../../../../shared/lib/dutyShows';
import { useBlocks } from '../../model/setup/useBlocks';
import { DelBlockDialog, DelPhaseDialog, baseFormBar, goneLine, lyRow } from './BlockExtras';
import { VersionDialog } from './VersionDialog';

type BlocksModel = ReturnType<typeof useBlocks>;

/** «Να μένει στο έντυπο» of an inactive duty: its block stays on the form, empty (Michael 24/11). */
function keepBox(m: BlocksModel, b: BlockDef) {
  const { run, phase } = m;
  return (
    <label
      className="ui-checkrow"
      data-tip="Η ανενεργή υπηρεσία δεν μπαίνει στο πρόγραμμα, αλλά το μπλοκ της μένει στο έντυπο (άγραφο, χωρίς ονόματα). Ξετσέκαρε για να φεύγει από το έντυπο."
    >
      <input
        type="checkbox"
        className="ui-check"
        aria-label={'Να μένει στο έντυπο: ' + b.name}
        checked={!!b.keep}
        onChange={(e: ChangeEvent<HTMLInputElement>) =>
          run({ t: 'setBlock', phase, id: b.id, patch: { keep: e.target.checked } })
        }
      />
      {' Να μένει στο έντυπο'}
    </label>
  );
}

/** The «⋯» menu of a service: «Νέα έκδοση από…» and «Διαγραφή…» (main #531; ▲ ▼ are on the row, UX v2 step 4). */
function rowMenu(m: BlocksModel, b: BlockDef) {
  const { setVer, setDl } = m;
  return (
    <MenuBtn
      variant="ghost"
      size="sm"
      glyph="⋯"
      caretOnly
      label={'Περισσότερα: ' + b.name}
      tip="Νέα έκδοση, διαγραφή"
      items={[
        { label: 'Νέα έκδοση από…', disabled: !!b.hidden, tip: VERSION_TIP, fn: () => setVer(b.id) },
        { sep: true },
        { label: 'Διαγραφή…', fn: () => setDl({ id: b.id, name: b.name }) },
      ]}
    />
  );
}

/**
 * One service on one line (main #531, Michael 3/12): its number, name and badges, the grey line, «Ενεργή»,
 * «Επεξεργασία» and the «⋯» menu. «Ένοπλη» and «Όπλο» change only in the window.
 */
function blockRow(m: BlocksModel, b: BlockDef, n: number) {
  const { run, phase, list, setEd } = m;
  const line = rowLine(b);
  const move = (x: BlockDef, d: number) =>
    run({ t: 'editBlock', phase, id: x.id, name: x.name, n: 0, hrs: {}, move: d });
  return (
    <div key={b.id} className={'svc-row' + (b.hidden ? ' svc-row--dim' : '')}>
      <span className="svc-row__n">{n + 1}</span>
      <span className="svc-row__main">
        <span className="svc-row__top">
          <b className="svc-row__name">{b.name}</b>
          {rowBadges(b, dutyShows(m.state.settings).weapons, m.state.ownFields).map((x) => (
            <Badge key={x.text} tone={x.tone} data-tip={x.tip}>
              {x.text}
            </Badge>
          ))}
        </span>
        <small className="svc-row__meta" data-tip={line}>
          {line}
        </small>
        {b.hidden && keepBox(m, b)}
      </span>
      <span className="svc-row__acts">
        <Switch
          label={'Ενεργή: ' + b.name}
          tip={activeTip(b, dutyShows(m.state.settings).hkai)}
          checked={!b.hidden}
          onChange={(on) => run({ t: 'setBlock', phase, id: b.id, patch: { hidden: !on } })}
        >
          {b.hidden ? 'Κλειστή' : 'Ενεργή'}
        </Switch>
        <Button
          size="sm"
          variant="ghost"
          aria-label={'Πιο πάνω: ' + b.name}
          data-tip="Μπαίνει νωρίτερα στην αυτόματη συμπλήρωση"
          disabled={!moveOf(list, b.id, -1)}
          onClick={() => move(b, moveOf(list, b.id, -1))}
        >
          ▲
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={'Πιο κάτω: ' + b.name}
          data-tip="Μπαίνει αργότερα στην αυτόματη συμπλήρωση"
          disabled={!moveOf(list, b.id, 1)}
          onClick={() => move(b, moveOf(list, b.id, 1))}
        >
          ▼
        </Button>
        <Button size="sm" variant="outline" aria-label={'Άλλαξε: ' + b.name} onClick={() => setEd(b.id)}>
          Άλλαξε
        </Button>
        {rowMenu(m, b)}
      </span>
    </div>
  );
}

/** The toolbar of an own form: its description, «Μετονομασία…» and «Διαγραφή». */
function ownFormBar(m: BlocksModel) {
  const { cur, delWhy, setAskDel, setRen } = m;
  return (
    <div className="toolbar" style={{ marginBottom: '8px' }}>
      <span className="muted" style={{ fontSize: '13px' }}>
        Δικό σου σετ υπηρεσιών · βγαίνει στο Excel με το έντυπο της {PHASE_NAME[cur.base]}
      </span>
      <Button size="sm" variant="ghost" style={{ marginLeft: 'auto' }} onClick={() => setRen(true)}>
        Μετονομασία…
      </Button>
      <Button size="sm" variant="ghost" disabled={!!delWhy} why={delWhy} onClick={() => setAskDel(true)}>
        Διαγραφή
      </Button>
    </div>
  );
}

/** The forms as tabs (main #531): ΣΒΕΝ, ΣΠΕΝ and the own ones, the one in force marked, and «+ Νέο σετ υπηρεσιών…». */
function formTabs(m: BlocksModel) {
  const { state, phase, setPick, setNewPh } = m;
  const now = state.settings.phase || 'sven';
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling
    <div className="svc-forms" role="group" aria-label="Σετ υπηρεσιών">
      <small className="muted">Σετ υπηρεσιών</small>
      {phaseList(state.settings).map((x) => (
        <button
          key={x.id}
          type="button"
          className="ui-chip"
          aria-pressed={x.id === phase}
          data-tip={phaseTip(x)}
          onClick={() => setPick(x.id)}
        >
          ΦΡΟΥΡΑ {x.name}
          {x.id === now && <small className="svc-forms__now">ισχύει τώρα</small>}
        </button>
      ))}
      <Button variant="outline" size="sm" onClick={() => setNewPh(true)}>
        + Νέο σετ υπηρεσιών…
      </Button>
    </div>
  );
}

/** «Υπηρεσίες». */
export function BlocksCard() {
  const m = useBlocks();
  const { cur, phase, list, bad, setPick, add, setAdd, ed, setEd, ren, setRen, ver, setVer, newPh, setNewPh, setDl } =
    m;
  return (
    <Card title="Υπηρεσίες">
      {formTabs(m)}
      {newPh && (
        <PhaseDialog
          from={phase}
          onClose={(nid?: Phase) => {
            setNewPh(false);
            if (nid) setPick(nid);
          }}
        />
      )}
      {bad.length > 0 && (
        <Alert tone="warn">
          <span>
            <b>Κωδικοί που θέλουν διόρθωση</b> (Άλλαξε στην υπηρεσία τους): {bad.join(' · ')}
          </span>
        </Alert>
      )}
      <p className="note" style={{ marginTop: 0 }}>
        Διάλεξε πάνω ποιου σετ τις υπηρεσίες βλέπεις (η ΦΡΟΥΡΑ που ισχύει αλλάζει από τις Θέσεις). Σε ένοπλη θέση δεν
        μπαίνει όποιος έχει ΕΑ, ΕΥ, ΕΟ, ΝΟΣ ή ΣΤΕΠ.
      </p>
      {cur.custom && ownFormBar(m)}
      {!cur.custom && baseFormBar(m)}
      {lyPosts(list).map(({ b, x }) => lyRow(m, b, x))}
      {blockRows(list).map((b, n) => blockRow(m, b, n))}
      {goneLine(m)}
      <div style={{ marginTop: '8px' }}>
        <Button variant="outline" size="sm" onClick={() => setAdd(true)}>
          + Νέα υπηρεσία στη ΦΡΟΥΡΑ {cur.name}
        </Button>
      </div>
      {add && <AddBlockDialog phase={phase} onClose={() => setAdd(false)} />}
      <DelBlockDialog m={m} />
      <DelPhaseDialog m={m} />
      {ren && <PhaseDialog edit={phase} onClose={() => setRen(false)} />}
      {ed && (
        <EditBlockDialog
          phase={phase}
          b={list.find((x) => x.id === ed)!}
          onClose={() => setEd(null)}
          onDelete={() => {
            const x = list.find((y) => y.id === ed)!;
            setEd(null);
            setDl({ id: x.id, name: x.name });
          }}
          onCopy={() => {
            setVer(ed);
            setEd(null);
          }}
        />
      )}
      {ver && <VersionDialog phase={phase} b={list.find((x) => x.id === ver)!} onClose={() => setVer(null)} />}
    </Card>
  );
}
