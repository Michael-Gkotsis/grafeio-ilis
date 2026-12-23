// «Σχέδιο»: the list of headers on the left, and the designer (name, tools, paper, side panel) on the right.
// Purpose: `DesignTab` is the first tab of «Επικεφαλίδες εγγράφων». «Όπως σήμερα» is shown but never changed: you copy it.
// Does NOT: write settings itself (useHeadEdit.ts and useHeadList.ts do).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/docHeads.ts DesignTab) and split into small parts.
// Covering test: test/screens-settings-guide.test.ts.
import { useState } from 'react';
import {
  HEAD_MAX,
  TODAY,
  TODAY_NAME,
  formsDefaulting,
  formsUsing,
  headById,
  headsOf,
  reportsUsing,
  type DocHead,
} from '../../../../../shared/docHead';
import type { SigForm } from '../../../../../shared/sigs';
import { paperShown } from '../../../../shared/lib/sectionRules';
import { useStore } from '../../../../shared/model';
import { Alert, Button, Select } from '../../../../shared/ui';
import { useHeadEdit, type HeadEdit } from '../../model/useHeadEdit';
import { useHeadList } from '../../model/useHeadList';
import { Commit, HEAD_FORMS, HeadPaper, ItemPanel, formLabel, usedBy } from '../../../../entities/doc-head';
import { DeleteDialog, NameDialog } from './NameDialog';

type ListModel = ReturnType<typeof useHeadList>;

/** The list of headers with «+ Νέα», «Αντίγραφο», «Όνομα…» and «Σβήσε». */
function HeadList({ head, setSel, list }: { head: DocHead; setSel: (id: string) => void; list: ListModel }) {
  const { state } = useStore();
  const st = state.settings;
  const isToday = head.id === TODAY;
  const full = (st.heads?.length || 0) >= HEAD_MAX;
  const shown = HEAD_FORMS.filter((f) => paperShown(st, f));
  return (
    <div className="hd-list">
      <b className="hd-list__t">Οι επικεφαλίδες σου</b>
      {/* biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: one header is selected from this list, as in a listbox */}
      <ul role="listbox" aria-label="Οι επικεφαλίδες σου">
        {headsOf(st).map((h) => (
          <li key={h.id}>
            <button
              type="button"
              role="option"
              aria-selected={h.id === head.id}
              className="hd-li"
              onClick={() => setSel(h.id)}
            >
              <b>{h.name}</b>
              <small>
                {usedBy(
                  h.id === TODAY,
                  formsUsing(st, h.id).filter((f) => shown.includes(f)),
                  paperShown(st, 'reports') ? reportsUsing(st, h.id) : [],
                  shown.length,
                )}
              </small>
            </button>
          </li>
        ))}
      </ul>
      <Button
        variant="outline"
        disabled={full}
        why={full ? 'Έφτασες το όριο των ' + HEAD_MAX + ' επικεφαλίδων' : undefined}
        onClick={() => list.setDlg('new')}
      >
        + Νέα επικεφαλίδα…
      </Button>
      <div className="toolbar" style={{ margin: 0 }}>
        <Button size="sm" variant="outline" onClick={list.copy}>
          Αντίγραφο
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={isToday}
          why={isToday ? 'Η «Όπως σήμερα» δεν αλλάζει' : undefined}
          onClick={() => list.setDlg('name')}
        >
          Όνομα…
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={isToday}
          why={isToday ? 'Η «Όπως σήμερα» δεν σβήνεται' : undefined}
          onClick={() => list.setDlg('del')}
        >
          Σβήσε
        </Button>
      </div>
      <p className="note" style={{ margin: 0 }}>
        «{TODAY_NAME}» δεν σβήνεται ούτε αλλάζει.
      </p>
    </div>
  );
}

/** The four «+» buttons that add a piece to the selected box. */
function AddTools({ edit }: { edit: HeadEdit }) {
  const { add, addImg } = edit;
  return (
    <div className="toolbar hd-tools">
      <Button variant="outline" onClick={() => add({ k: 'text', t: '', al: 'c' }, 'νέα γραμμή κειμένου')}>
        + Γραμμή κειμένου
      </Button>
      <Button variant="outline" onClick={addImg}>
        + Εικόνα…
      </Button>
      <Button variant="outline" onClick={() => add({ k: 'date' }, 'τόπος και ημερομηνία')}>
        + Τόπος και ημερομηνία
      </Button>
      <Button variant="outline" onClick={() => add({ k: 'gap' }, 'κενή γραμμή')}>
        + Κενή γραμμή
      </Button>
    </div>
  );
}

/** The right side: the name, the sample choice, the tools, the paper and the panel. */
function Designer({ head, list }: { head: DocHead; list: ListModel }) {
  const { state } = useStore();
  const st = state.settings;
  const edit = useHeadEdit(head);
  const [picked, setSample] = useState<SigForm>('roster');
  const shown = HEAD_FORMS.filter((f) => paperShown(st, f));
  const sample = shown.includes(picked) ? picked : (shown[0] ?? picked);
  const isToday = head.id === TODAY;
  return (
    <div className="hd-main">
      <div className="hd-bar">
        <div className="hd-name">
          <label htmlFor="hd-name" className="field__label">
            Όνομα
          </label>
          {isToday ? (
            <input id="hd-name" className="ui-input ui-input--static" value={TODAY_NAME} readOnly={true} />
          ) : (
            <Commit id="hd-name" value={head.name} maxLength={60} onCommit={list.rename} />
          )}
        </div>
        {/* biome-ignore lint/a11y/noLabelWithoutControl: the Select inside the label is its control */}
        <label className="hd-smp">
          <span className="muted">Δείγμα σε:</span>
          <Select
            className="ui-select"
            value={sample}
            aria-label="Δείγμα σε"
            onChange={(e: { target: { value: string } }) => setSample(e.target.value as SigForm)}
          >
            {shown.map((f) => (
              <option key={f} value={f}>
                {formLabel(f)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {isToday ? (
        <Alert>
          <span>
            Αυτή είναι η σημερινή επικεφαλίδα των εγγράφων και δεν αλλάζει (οι 3 γραμμές της μονάδας από τα «Μονάδα και
            έντυπα»). Για να τη φτιάξεις αλλιώς, πάτα <b>Αντίγραφο</b> και άλλαξε το αντίγραφο.
          </span>
        </Alert>
      ) : (
        <AddTools edit={edit} />
      )}
      <div className="hd-work">
        <HeadPaper head={head} edit={edit} sample={sample} />
        {!isToday && <ItemPanel head={head} edit={edit} />}
      </div>
    </div>
  );
}

/** The tab: list, designer and the three dialogs. */
export function DesignTab({ sel, setSel }: { sel: string; setSel: (id: string) => void }) {
  const { state } = useStore();
  const st = state.settings;
  const head: DocHead = headById(st, sel) || headsOf(st)[0];
  const list = useHeadList(head, setSel);
  const { dlg, setDlg } = list;
  return (
    <div className="hd">
      <HeadList head={head} setSel={setSel} list={list} />
      <Designer head={head} list={list} />
      {dlg === 'new' && (
        <NameDialog
          title="Νέα επικεφαλίδα"
          name=""
          presets={true}
          ok="Φτιάξε"
          onOk={list.create}
          onClose={() => setDlg(null)}
        />
      )}
      {dlg === 'name' && (
        <NameDialog
          title="Όνομα επικεφαλίδας"
          name={head.name}
          presets={false}
          ok="Αποθήκευση"
          onOk={list.rename}
          onClose={() => setDlg(null)}
        />
      )}
      {dlg === 'del' && (
        <DeleteDialog
          head={head}
          users={formsUsing(st, head.id).filter((f) => paperShown(st, f))}
          defs={formsDefaulting(st, head.id).filter((f) => paperShown(st, f))}
          reports={paperShown(st, 'reports') ? reportsUsing(st, head.id) : []}
          onOk={list.remove}
          onClose={() => setDlg(null)}
        />
      )}
    </div>
  );
}
