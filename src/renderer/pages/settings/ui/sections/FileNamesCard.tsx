// «Ρυθμίσεις › Ονόματα αρχείων» card: own name, separator and date format per file, and one date format for all.
// Purpose: `FileNamesCard`, with a preview of each name; unsaved changes ask before leaving.
// Does NOT: rename old files or hold the rules (model/fileNamesView.ts).
// Owner layer: renderer/pages/settings. Why: Michael 13/11, the files of the day get the names the office uses.
// Covering test: test/file-names.test.ts.
import { type ChangeEvent, useState } from 'react';
import type { Settings } from '../../../../../shared/domain';
import {
  DATE_FMTS,
  FILE_ROWS,
  FILE_SEPS,
  TEXT_TAIL,
  defaultStem,
  fmtDate,
  sameNames,
  type FileId,
} from '../../../../../shared/fileNames';
import { fnShown } from '../../../../shared/lib/functions';
import { paperShown } from '../../../../shared/lib/sectionRules';
import { usePending } from '../../../../shared/lib/pending';
import { useStore } from '../../../../shared/model';
import { Button, Card, Select, useToast, type ValueEvent } from '../../../../shared/ui';
import {
  BLANK_ROW,
  fileNamesForm,
  fileNamesSaved,
  sampleName,
  type NameRow,
  type NamesDraft,
} from '../../model/fileNamesView';

/** The rows of the files of the open functions (the saved choices of the others stay). */
const shownRows = (st: Settings) => FILE_ROWS(st).filter((r) => paperShown(st, r.id));

/** The table of the files: name, separator, date format and the preview. */
function namesTable(st: Settings, d: NamesDraft, set: (id: FileId, p: Partial<NameRow>) => void, day: string) {
  const draft = fileNamesSaved(d);
  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="legend">
        <thead>
          <tr>
            <th>Αρχείο</th>
            <th>Όνομα</th>
            <th>Ανάμεσα</th>
            <th>Ημερομηνία</th>
            <th>Θα λέγεται</th>
          </tr>
        </thead>
        <tbody>
          {shownRows(st).map((r) => {
            const x = d.per[r.id] || BLANK_ROW;
            return (
              <tr key={r.id}>
                <td>{r.label}</td>
                <td>
                  <input
                    className="ui-input"
                    style={{ minWidth: '150px' }}
                    aria-label={'Όνομα: ' + r.label}
                    placeholder={defaultStem(st, r.id)}
                    maxLength={80}
                    value={x.name}
                    onChange={(e: ChangeEvent<HTMLInputElement>) => set(r.id, { name: e.target.value })}
                  />
                </td>
                <td>
                  <Select
                    className="ui-input"
                    aria-label={'Ανάμεσα: ' + r.label}
                    value={x.sep}
                    onChange={(e: ValueEvent) => set(r.id, { sep: e.target.value as NameRow['sep'] })}
                  >
                    {FILE_SEPS.map(([v, l]) => (
                      <option key={v} value={v === ' ' ? '' : v}>
                        {l}
                      </option>
                    ))}
                  </Select>
                </td>
                <td>
                  <Select
                    className="ui-input"
                    aria-label={'Ημερομηνία: ' + r.label}
                    disabled={TEXT_TAIL.includes(r.id)}
                    title={TEXT_TAIL.includes(r.id) ? 'Αυτό το αρχείο γράφει μήνα ή χρονιά, όχι ημερομηνία' : undefined}
                    value={x.date}
                    onChange={(e: ValueEvent) => set(r.id, { date: e.target.value as NameRow['date'] })}
                  >
                    <option value="">Όπως όλα</option>
                    {DATE_FMTS.map((f) => (
                      <option key={f} value={f}>
                        {fmtDate(day, f)}
                      </option>
                    ))}
                  </Select>
                </td>
                <td>
                  <code>{sampleName(st, draft, r.id, r.ext, day)}</code>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** The card; a change applies from the next file. */
export function FileNamesCard() {
  const { state, run, today: day } = useStore();
  const toast = useToast();
  const st = state.settings;
  const [d, setD] = useState(() => fileNamesForm(st.fileNames));
  const hkai = fnShown(st, 'hkai');
  const guard = fnShown(st, 'guard');
  const labels = new Set(shownRows(st).map((r) => r.label));
  const twins = sameNames({ ...st, fileNames: fileNamesSaved(d) }, day).filter(
    ([, a, b]) => labels.has(a) && labels.has(b),
  );
  const dirty = JSON.stringify(fileNamesSaved(d) || null) !== JSON.stringify(st.fileNames || null);
  const save = async () => {
    const ok = await run(
      { t: 'setSettings', settings: { fileNames: fileNamesSaved(d) }, text: 'ονόματα αρχείων' },
      false,
    );
    if (ok) toast({ text: 'Αποθηκεύτηκαν τα ονόματα αρχείων. Ισχύουν από το επόμενο αρχείο.' });
    return ok;
  };
  usePending(dirty, { label: 'Ονόματα αρχείων', save, discard: () => setD(fileNamesForm(st.fileNames)) });
  const set = (id: FileId, p: Partial<NameRow>) =>
    setD({ ...d, per: { ...d.per, [id]: { ...(d.per[id] || BLANK_ROW), ...p } } });
  return (
    <Card title="Ονόματα αρχείων">
      <p className="note" style={{ marginTop: 0 }}>
        Πώς ονομάζονται τα αρχεία που βγάζει η εφαρμογή κάθε μέρα. Γράψε δικό σου όνομα (με ό,τι γράμματα θέλεις) και
        διάλεξε πώς γράφεται η ημερομηνία. Κενό = το προκαθορισμένο. Τα παλιά αρχεία δεν αλλάζουν.
      </p>
      <div className="field" style={{ maxWidth: '360px' }}>
        <label className="field__label" htmlFor="fn-date">
          Ημερομηνία σε όλα
        </label>
        <Select
          id="fn-date"
          className="ui-input"
          value={d.date}
          onChange={(e: ValueEvent) => setD({ ...d, date: e.target.value as NamesDraft['date'] })}
        >
          <option value="">{fmtDate(day, 'd-m-Y')} (όπως ήταν)</option>
          {DATE_FMTS.filter((f) => f !== 'd-m-Y').map((f) => (
            <option key={f} value={f}>
              {fmtDate(day, f)}
            </option>
          ))}
        </Select>
      </div>
      {(hkai || guard) && (
        <p className="note">
          {hkai &&
            `Η ΗΚΑΙ γράφει ως τώρα την ημερομηνία με τελείες (${fmtDate(day, 'd.m.y')}): αν διαλέξεις μορφή για όλα ή για την ΗΚΑΙ, αλλάζει. `}
          {guard && 'Στο ΠΣΚ η αρχή του διαστήματος γράφεται χωρίς χρονιά.'}
        </p>
      )}
      {namesTable(st, d, set, day)}
      {twins.map(([n, a, b]) => (
        <p key={n} className="note is-warn" role="status">
          Ίδιο όνομα: «{a}» και «{b}». Αν πάνε στον ίδιο φάκελο, το ένα αρχείο γράφει πάνω στο άλλο.
        </p>
      ))}
      <p className="note">
        {fnShown(st, 'reports') &&
          'Τα έντυπα από τα «Έντυπα» παίρνουν το όνομα του εντύπου τους και την ημερομηνία «Ημερομηνία σε όλα». '}
        {guard &&
          `Το Σαββατοκύριακο γράφεται «ΦΡΟΥΡΑ ΠΣΚ ${fmtDate(day, 'd-m-Y', false)} έως ${fmtDate(day, 'd-m-Y')}» με το δικό σου όνομα μπροστά. `}
        Το «Ανάμεσα» μπαίνει ανάμεσα στο όνομα και την ημερομηνία.
      </p>
      <div>
        <Button disabled={!dirty} why="Δεν άλλαξε κάτι" onClick={save}>
          Αποθήκευση
        </Button>
      </div>
    </Card>
  );
}
