// The panel of one row of the unit's template: which ranks it counts, and how to make a new ΗΚΑΙ row.
//
// Purpose: `RowPanel` shows the answer of the engine for the selected row and lets the user pick the ΗΚΑΙ row it counts,
//   leave it alone, or create a new row.
// Does NOT: save anything (the dialog saves the choices) or change the file. A total row is never mapped: the formulas of
//   the form, or the app, make the totals.
// Owner layer: renderer/features/tpl-map. Imports shared/ui and core only.
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts). A row that is not understood is never written.
// Covering test: test/tpl-map-screen.test.ts.
import { useEffect, useState } from 'react';
import type { RowView, TplCreate } from '../../../../core/excel-in/tplMap';
import { HK } from '../../../../core/model/unit';
import { Badge, Button, Select } from '../../../shared/ui';
import { rowNow } from '../model/tplNow';
import type { PanelProps, RowPick } from './panelProps';

/** Props of `RowPanel`. */
export interface RowPanelProps extends Omit<PanelProps, 'setCol'> {
  v: RowView;
  setRow: (r: number, x: RowPick | null) => void;
  rowLabel: (k: string) => string;
}

/** The «Δημιουργία» block of a row: a new ΗΚΑΙ row below an existing one. */
function NewRow({ v, model, setRow, setCreate }: Pick<RowPanelProps, 'v' | 'model' | 'setRow' | 'setCreate'>) {
  const [open, setOpen] = useState(false);
  const [grp, setGrp] = useState('nco');
  const [after, setAfter] = useState('');
  useEffect(() => setOpen(false), [v.r]);
  const name = v.text.replace(/\s+/g, ' ').trim();
  return (
    <div className="tm__new">
      <h3>Δημιουργία</h3>
      <div className="tm__acts">
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setOpen(!open);
            setAfter(model.rowOptions[model.rowOptions.length - 1]?.value || '');
          }}
        >
          Νέα γραμμή «{name}»
        </Button>
      </div>
      {open && (
        <div className="tm__mini">
          <p className="tm__help">
            Η γραμμή «{name}» μπαίνει στις γραμμές της {HK()} (Ρυθμίσεις › Γραμμές της {HK()}). Μετά την ορίζεις στους
            βαθμούς που θέλεις εκεί.
          </p>
          <Select className="ui-input" aria-label="Ομάδα" value={grp} onChange={(e) => setGrp(e.target.value)}>
            <option value="off">Αξιωματικοί</option>
            <option value="nco">Υπαξιωματικοί και οπλίτες</option>
          </Select>
          <Select className="ui-input" aria-label="Κάτω από" value={after} onChange={(e) => setAfter(e.target.value)}>
            {model.rowOptions.map((o) => (
              <option key={o.value} value={o.value}>
                Κάτω από: {o.label}
              </option>
            ))}
          </Select>
          <Button
            disabled={!name}
            why="Η γραμμή δεν έχει όνομα"
            onClick={() => {
              setCreate('r:' + v.r, { k: 'hkRow', name, grp: grp === 'off' ? 'off' : 'nco', after });
              setRow(v.r, { k: 'row', key: name });
              setOpen(false);
            }}
          >
            Δημιουργία
          </Button>
        </div>
      )}
    </div>
  );
}

/** The panel of the selected row. */
export function RowPanel({ model, v, ch, setRow, setCreate, creates, rowLabel }: RowPanelProps) {
  const cur = ch.rows[v.r];
  const now = rowNow(v, ch, rowLabel);
  const made = Object.values(creates).filter((x): x is Extract<TplCreate, { k: 'hkRow' }> => x.k === 'hkRow');
  const opts = [...model.rowOptions, ...made.map((m) => ({ value: m.name, label: m.name }))];
  const val = cur ? (cur.k === 'ignore' ? 'ignore' : cur.key) : v.state === 'sure' && !v.total ? v.value : '';
  return (
    <section className="ui-card tm__panel">
      <div className="ui-card__head">
        <h2>Γραμμή «{v.text}»</h2>
        <Badge tone={now.badge.tone}>{now.badge.label}</Badge>
      </div>
      <div className="ui-card__body tm__body">
        {v.total && !cur ? (
          <p className="tm__help">
            Είναι γραμμή συνόλου. Τα σύνολα τα βγάζουν οι τύποι του εντύπου· όπου λείπουν, τα γράφει η εφαρμογή.
          </p>
        ) : (
          <>
            {v.state === 'suggest' && !cur && (
              <p className="tm__help">
                Η εφαρμογή νομίζει ότι είναι η γραμμή <b>{v.suggestText}</b>. Αν είναι σωστό, πάτα «Σωστό».
              </p>
            )}
            {v.state === 'unknown' && !cur && (
              <p className="tm__help">
                Η εφαρμογή δεν ξέρει ποιους βαθμούς μετράει αυτή η γραμμή. Διάλεξε από τη λίστα ή φτιάξε νέα γραμμή. Όσο
                μένει άγνωστη δεν γράφεται, και τα σύνολα που την περιέχουν δεν γράφονται.
              </p>
            )}
            <div className="field">
              <label className="field__label" htmlFor="tm-row">
                Τι σημαίνει (ποιους βαθμούς μετράει)
              </label>
              <Select
                id="tm-row"
                className="ui-input"
                value={val}
                onChange={(e) => {
                  const x = e.target.value;
                  setRow(v.r, !x ? null : x === 'ignore' ? { k: 'ignore' } : { k: 'row', key: x });
                }}
              >
                <option value="">Διάλεξε…</option>
                {opts.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
                <option value="ignore">Την αφήνω όπως είναι (δεν γράφεται)</option>
              </Select>
            </div>
            <div className="tm__acts">
              {v.state === 'suggest' && !cur && (
                <Button onClick={() => setRow(v.r, { k: 'row', key: v.suggest })}>Σωστό</Button>
              )}
              {!!cur && (
                <Button variant="outline" onClick={() => setRow(v.r, null)}>
                  Άκυρο, όπως το κατάλαβε η εφαρμογή
                </Button>
              )}
              {(!cur || cur.k !== 'ignore') && (
                <Button variant="ghost" onClick={() => setRow(v.r, { k: 'ignore' })}>
                  Αγνόησε
                </Button>
              )}
            </div>
            <NewRow v={v} model={model} setRow={setRow} setCreate={setCreate} />
          </>
        )}
      </div>
    </section>
  );
}
