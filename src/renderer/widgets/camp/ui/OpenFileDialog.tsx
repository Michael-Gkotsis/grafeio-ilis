// The window «Άνοιξε σχέδιο από αρχείο»: the file, its code, what it has and the services that need an answer.
//
// Purpose: `OpenFileDialog` (markup; the steps are model/openFile.ts).
// Does NOT: show the folder of the file or anything of the drawing except its counts and the names of its services.
// Owner layer: renderer/widgets/camp. Why: a sketch from another office has other services; the user says which is which.
// Covering test: test/camp-open-file.test.ts.
import { campChoices, type CampChoice } from '../../../../core/camp/links';
import type { LinkMatch } from '../../../../core/camp/moveLinks';
import type { CampPeek } from '../../../../shared/ipc/camp';
import { Button, Dialog, Select } from '../../../shared/ui';
import { countsText, importNote, sendLabel, useOpenFile } from '../model/openFile';
import { CodeField } from './CodeDialogs';

interface RowProps {
  match: LinkMatch;
  choices: CampChoice[];
  value: string;
  onChange: (id: string) => void;
}

function Row({ match, choices, value, onChange }: RowProps) {
  return (
    <li className="camp__ask">
      <span className="camp__asked">{match.name}</span>
      <Select aria-label={match.name} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Χωρίς υπηρεσία</option>
        {choices
          .filter((c) => c.t === match.t)
          .map((c) => (
            <option key={c.id} value={c.id}>
              {c.set ? `${c.name} (${c.set})` : c.name}
            </option>
          ))}
      </Select>
      <span className="camp__allseats">{match.partial && value ? 'όλες οι θέσεις' : ''}</span>
    </li>
  );
}

interface FoundProps {
  peek: CampPeek;
  choices: CampChoice[];
  answers: Record<string, string | null>;
  onAnswer: (key: string, id: string) => void;
}

// What the opened file has, and the services the app could not tell by their name.
function Found({ peek, choices, answers, onAnswer }: FoundProps) {
  const ask = peek.matches.filter((m) => !m.here);
  const whole = peek.matches.filter((m) => m.here && m.partial && !m.keeps);
  const note = importNote(peek.here);
  return (
    <>
      <p className="camp__text">{countsText(peek.sketches, peek.places)}</p>
      {ask.length > 0 && (
        <>
          <h3 className="camp__sub">Θέλουν απάντηση</h3>
          <ul className="camp__asks">
            {ask.map((m) => (
              <Row
                key={m.key}
                match={m}
                choices={choices}
                value={answers[m.key] ?? ''}
                onChange={(id) => onAnswer(m.key, id)}
              />
            ))}
          </ul>
        </>
      )}
      {whole.length > 0 && <p className="camp__text">Με όλες τις θέσεις: {whole.map((m) => m.name).join(', ')}.</p>}
      {note && <p className="camp__text">{note}</p>}
    </>
  );
}

export interface OpenFileDialogProps {
  onClose: () => void;
  onDone: (firstId: string | undefined) => void;
}

/** «Άνοιξε από αρχείο…». */
export function OpenFileDialog({ onClose, onDone }: OpenFileDialogProps) {
  const f = useOpenFile(onDone);
  const { busy } = f;
  return (
    <Dialog
      title="Άνοιξε σχέδιο από αρχείο"
      onClose={onClose}
      dirty={false}
      footer={
        <>
          {!f.peek && f.missing && <span className="camp__missing">{f.missing}</span>}
          <Button variant="ghost" onClick={onClose}>
            Άκυρο
          </Button>
          {f.peek ? (
            <Button disabled={busy} onClick={() => void f.bring()}>
              {sendLabel(f.peek.here)}
            </Button>
          ) : (
            <Button disabled={busy || !!f.missing} why={f.missing || undefined} onClick={() => void f.look()}>
              Άνοιξε
            </Button>
          )}
        </>
      }
    >
      <div className="camp__file">
        <Button variant="outline" disabled={busy} onClick={() => void f.pick()}>
          Διάλεξε αρχείο…
        </Button>
        <span className="camp__filename">{f.name}</span>
      </div>
      {f.peek ? (
        <Found peek={f.peek} choices={campChoices(f.settings)} answers={f.answers} onAnswer={f.answer} />
      ) : (
        <form
          className="camp__codes"
          onSubmit={(e) => {
            e.preventDefault();
            void f.look();
          }}
        >
          <CodeField label="Κωδικός του αρχείου" value={f.code} shown={false} current onChange={f.setCode} />
        </form>
      )}
      {f.error && (
        <p className="camp__error" role="alert">
          {f.error}
        </p>
      )}
    </Dialog>
  );
}
