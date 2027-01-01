// The dialog «Στείλε κοινές ρυθμίσεις…» of «Ανταλλαγή» (L3.5b): holidays, lists, duty rules and own fields go down as orders.
// Purpose: `CommonDialog` ticks the parts and the offices below (all on; one with no copy is off) and sends one order to each.
// Does NOT: merge the settings (the office below does, command `takeCommon`) or show in a read-only office (`<Writable>` outside).
// Owner layer: renderer/pages/exchange. Covering test: test/levels-orders-ui.test.ts.
import { useState } from 'react';
import type { OrgFile } from '../../../../core/org';
import type { CommonPart } from '../../../../core/org/common';
import { useStore } from '../../../shared/model';
import { Button, Dialog } from '../../../shared/ui';
import {
  childChoices,
  commonChoices,
  commonFieldChoices,
  sendCommon,
  startFields,
  type CommonLine,
} from '../model/common';

/** `only` = one office and the parts that differ there (from «Δες…»): the other offices are not offered. */
type CommonProps = { org: OrgFile; only?: { id: string; parts: CommonPart[] }; onClose: () => void };

/** The dialog; the result lines stay on the screen after «Στείλε». */
export function CommonDialog({ org, only, onClose }: CommonProps) {
  const { state } = useStore();
  const kids = childChoices(org).filter((k) => !only || k.id === only.id);
  const choices = commonChoices(state.settings, state.ownFields);
  const fields = commonFieldChoices(state.ownFields);
  const [fieldIds, setFieldIds] = useState<string[]>(() =>
    startFields(fields, only && org.children.find((c) => c.id === only.id)),
  );
  const [parts, setParts] = useState<CommonPart[]>(only?.parts ?? choices.map((c) => c.part));
  const [offs, setOffs] = useState<string[]>(kids.filter((k) => !k.off).map((k) => k.id));
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<CommonLine[] | null>(null);
  const flip = <T,>(list: T[], x: T): T[] => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const sentNow = fields.filter((f) => fieldIds.includes(f.id));
  const nothing = !parts.length || (parts.join() === 'fields' && !sentNow.length);
  const go = async () => {
    setBusy(true);
    try {
      setLines(
        await sendCommon(
          kids.filter((k) => offs.includes(k.id)),
          state.settings,
          state.rules,
          parts,
          org.self.name,
          sentNow,
        ),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title="Στείλε κοινές ρυθμίσεις"
      description={
        (fields.length ? 'Οι αργίες, οι λίστες, οι κανόνες και τα πεδία σου' : 'Οι αργίες, οι λίστες και οι κανόνες σου') +
        ' πάνε στα γραφεία κάτω από εσένα. Ό,τι είναι δικό τους μένει.'
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {lines ? 'Κλείσε' : 'Άκυρο'}
          </Button>
          {!lines && (
            <Button
              disabled={busy || nothing || !offs.length}
              why={nothing ? 'Διάλεξε τι να στείλεις' : !offs.length ? 'Διάλεξε σε ποιους' : undefined}
              onClick={go}
            >
              Στείλε
            </Button>
          )}
        </>
      }
    >
      {lines ? (
        <ul className="tasks">
          {lines.map((l) => (
            <li key={l.id}>
              <b>{l.text}</b>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <fieldset className="field ex-common__group">
            <legend className="field__label">Τι να στείλεις</legend>
            {choices.map((c) => (
              <label key={c.part} className="ui-checkrow ex-common__row">
                <input
                  type="checkbox"
                  className="ui-check"
                  checked={parts.includes(c.part)}
                  onChange={() => setParts(flip(parts, c.part))}
                />
                <span>
                  {c.label}
                  {c.note && <small className="field__help ex-common__note">{c.note}</small>}
                </span>
              </label>
            ))}
            {parts.includes('fields') &&
              fields.map((f) => (
                <label key={f.id} className="ui-checkrow ex-common__row ex-common__sub">
                  <input
                    type="checkbox"
                    className="ui-check"
                    checked={fieldIds.includes(f.id)}
                    onChange={() => setFieldIds(flip(fieldIds, f.id))}
                  />
                  <span>{f.name}</span>
                </label>
              ))}
          </fieldset>
          <fieldset className="field ex-common__group">
            <legend className="field__label">Σε ποιους</legend>
            {kids.map((k) => (
              <label key={k.id} className="ui-checkrow ex-common__row">
                <input
                  type="checkbox"
                  className="ui-check"
                  disabled={k.off}
                  checked={offs.includes(k.id)}
                  onChange={() => setOffs(flip(offs, k.id))}
                />
                <span>
                  {k.name}
                  {k.why && <small className="field__help ex-common__note">{k.why}</small>}
                </span>
              </label>
            ))}
          </fieldset>
        </>
      )}
    </Dialog>
  );
}
