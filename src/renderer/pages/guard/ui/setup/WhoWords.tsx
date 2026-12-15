// «Ποιος μπαίνει πού» in words: a sentence per Σ.Ι. or status, and one dialog with the duties of the row.
// Purpose: `WhoWords` (the list of sentences) and `WhoDialog` (the choices of one row, the quick buttons).
// Does NOT: read or save a setting (the cards pass the rows and the handlers) or know the rules of a Σ.Ι. or a status.
// Owner layer: renderer/pages/settings. Why: UX v2 step 4 (plan section 11): «17 από 24» in place of a grid of boxes; the
//   grid stays behind the switch «Πίνακας» of each card, with the same cells.
// Covering test: test/ux-who-words.test.ts, test/screens-settings-guide.test.ts.
import { useState, type ReactNode } from 'react';
import { Badge, Button, Dialog, Segmented, SettingList, SettingRow } from '../../../../shared/ui';
import type { StatCell } from '../../../../../shared/stat';
import { whoSentence, type WhoBulk, type WhoCell } from '../../model/setup/whoWords';

/** The choices of a duty: «Ναι» · «Αν δεν υπάρχει άλλος» · «Όχι» (a Σ.Ι. has only the first and the last). */
export const WHO_CHOICES: [StatCell, string][] = [
  ['yes', 'Ναι'],
  ['last', 'Αν δεν υπάρχει άλλος'],
  ['no', 'Όχι'],
];

/** One row: what the person sees and what the buttons do. */
export interface WhoRowView {
  key: string;
  title: string;
  /** A small word after the title, e.g. «δική σου». */
  tag?: string;
  /** People in this row today (`0`: no count). */
  people: number;
  cells: WhoCell[];
  /** The row has own values: «Όπως τα έφερε η εφαρμογή» is useful. */
  custom: boolean;
  /** What «Όπως τα έφερε η εφαρμογή» gives back, in the tip. */
  resetTip: string;
  /** One more sentence of the row (the exit), after the duties. */
  note?: string;
  /** Controls of the row that are not a duty (the exit switch, the ΗΚΑΙ column); shown in the dialog. */
  extra?: ReactNode;
  /** A red button of the dialog (e.g. «Σβήσε τη γραμμή»); missing = none. */
  remove?: { label: string; run: () => void };
}

/** A titled group of rows (the sections of the status card); a card with one group passes no title. */
export interface WhoGroup {
  title?: string;
  /** Said when the group has no row. */
  empty?: ReactNode;
  rows: WhoRowView[];
}

/** What the card does with a choice. */
export interface WhoActions {
  /** The choices a duty has. */
  choices: [StatCell, string][];
  set: (row: WhoRowView, id: string, v: StatCell) => void;
  bulk: (row: WhoRowView, mode: WhoBulk) => void;
  reset: (row: WhoRowView) => void;
}

/** The dialog of one row: every duty with its choices, and the quick buttons. */
function WhoDialog({ row, a, onClose }: { row: WhoRowView; a: WhoActions; onClose: () => void }) {
  return (
    <Dialog
      size="lg"
      title={'Ποιος μπαίνει πού: ' + row.title}
      description="Κάθε αλλαγή αποθηκεύεται αμέσως και ισχύει στην επιλογή ατόμου και στην αυτόματη συμπλήρωση."
      onClose={onClose}
      footer={
        <>
          {row.remove && (
            <Button variant="destructive" onClick={row.remove.run}>
              {row.remove.label}
            </Button>
          )}
          <Button onClick={onClose}>Κλείσε</Button>
        </>
      }
    >
      <div className="who-quick">
        <Button size="sm" variant="outline" onClick={() => a.bulk(row, 'yes')}>
          Όλες «Ναι»
        </Button>
        <Button size="sm" variant="outline" onClick={() => a.bulk(row, 'allNo')}>
          Όλες «Όχι»
        </Button>
        <Button size="sm" variant="outline" onClick={() => a.bulk(row, 'armedNo')}>
          Όλες οι ένοπλες «Όχι»
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!row.custom}
          why={row.custom ? undefined : 'Είναι ήδη όπως τα έφερε η εφαρμογή'}
          data-tip={row.resetTip}
          onClick={() => a.reset(row)}
        >
          Όπως τα έφερε η εφαρμογή
        </Button>
      </div>
      {row.extra && <div className="who-extra">{row.extra}</div>}
      <ul className="who-list">
        {row.cells.map((c) => (
          <li key={c.id} className="who-list__row">
            <span className="who-list__name">
              {c.name} {c.armed && <Badge tone="outline">ένοπλη</Badge>}
            </span>
            <Segmented
              small
              label={row.title + ': ' + c.name}
              value={c.v}
              onChange={(v: StatCell) => a.set(row, c.id, v)}
              items={a.choices.map(([value, label]) => ({ value, label }))}
            />
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

/** The list of sentences with «Άλλαξε» on each row. */
export function WhoWords({ groups, actions }: { groups: WhoGroup[]; actions: WhoActions }) {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const all = groups.flatMap((g) => g.rows);
  const open = all.find((r) => r.key === openKey);
  return (
    <div className="stack who-words">
      {groups.map((g) => (
        <section key={g.title ?? 'all'} className="who-words__grp">
          {g.title && <h3 className="who-words__title">{g.title}</h3>}
          {!g.rows.length && g.empty ? <p className="note">{g.empty}</p> : null}
          <SettingList>
            {g.rows.map((r) => (
              <SettingRow
                key={r.key}
                title={r.title + (r.tag ? ' (' + r.tag + ')' : '')}
                text={
                  (r.people ? r.people + (r.people === 1 ? ' άτομο. ' : ' άτομα. ') : '') +
                  whoSentence(r.cells).text +
                  (r.note ? ' ' + r.note : '')
                }
                action="Άλλαξε"
                onClick={() => setOpenKey(r.key)}
              />
            ))}
          </SettingList>
        </section>
      ))}
      {open && <WhoDialog row={open} a={actions} onClose={() => setOpenKey(null)} />}
    </div>
  );
}

/** The two ways to see the rows of a card: sentences or the grid of boxes. */
export function WhoViewSwitch({ view, onChange }: { view: 'words' | 'grid'; onChange: (v: 'words' | 'grid') => void }) {
  return (
    <Segmented
      small
      label="Πώς τις βλέπεις"
      value={view}
      onChange={onChange}
      items={[
        { value: 'words', label: 'Με λόγια' },
        { value: 'grid', label: 'Πίνακας' },
      ]}
    />
  );
}
