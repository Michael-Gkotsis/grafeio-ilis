// The «Λέξεις» step of the duty check of another unit: what each code of the file means.
//
// Purpose: `WordsStep` lists every code of the day cells with what the engine understood (sure, a proposal, unknown);
//   the user confirms, picks from the list, creates a new service or status, or ignores the code.
// Does NOT: save anything (the dialog does) or change the file. What stays unknown is never read or written.
// Owner layer: renderer/features/duty-map. Imports shared/ui and core only.
// Why: ported from main (#370, src/renderer/screens/dutyMap.ts).
// Covering test: test/duty-unit-grid.test.ts.
import { useState } from 'react';
import type { CodeView, DutyModel, MeaningOpt } from '../../../../core/excel-in/dutyGrid';
import { Alert, Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import { TONE, type DutyCreate } from '../model/dutyNow';

/** Props of `WordsStep`. */
export interface WordsStepProps {
  model: DutyModel;
  now: (v: CodeView) => { state: string; value: string };
  setChoice: (v: CodeView, value: string) => void;
  setCreate: (v: CodeView, kind: 'service' | 'status', name: string) => void;
  creates: Record<string, DutyCreate>;
}

/** The box of «Δημιουργία»: a new service or a new status for this code. */
function CreateBox({
  v,
  setCreate,
  close,
}: {
  v: CodeView;
  setCreate: WordsStepProps['setCreate'];
  close: () => void;
}) {
  const [kind, setKind] = useState<'service' | 'status'>('service');
  const [name, setName] = useState('');
  return (
    <div className="tm__mini">
      <p className="tm__help">Το «{v.text}» είναι:</p>
      <div className="tm__acts">
        <label className="tm__check">
          <input type="radio" name={'k' + v.key} checked={kind === 'service'} onChange={() => setKind('service')} /> Νέα
          υπηρεσία (μπαίνει στις δυνατότητες υπηρεσιών, ανενεργή μέχρι να τη ρυθμίσεις)
        </label>
        <label className="tm__check">
          <input type="radio" name={'k' + v.key} checked={kind === 'status'} onChange={() => setKind('status')} /> Νέα
          κατάσταση (όχι υπηρεσία)
        </label>
      </div>
      <input
        className="ui-input"
        aria-label="Όνομα"
        placeholder={kind === 'service' ? 'π.χ. Πύλη 2' : 'π.χ. Μετάθεση'}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Button
        disabled={!name.trim()}
        why="Γράψε πρώτα ένα όνομα"
        onClick={() => {
          setCreate(v, kind, name.trim().replace(/\s+/g, ' '));
          close();
        }}
      >
        Δημιουργία
      </Button>
    </div>
  );
}

/** The list of meanings, grouped. */
function MeaningList({
  opts,
  value,
  label,
  onChange,
  aria,
}: {
  opts: MeaningOpt[];
  value: string;
  label: string;
  aria: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select className="ui-input" aria-label={aria} value={value} onChange={(e: ValueEvent) => onChange(e.target.value)}>
      <option value="">{label}</option>
      {[...new Set(opts.map((o) => o.group))].map((g) => (
        <optgroup key={g} label={g}>
          {opts
            .filter((o) => o.group === g)
            .map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
        </optgroup>
      ))}
    </Select>
  );
}

interface CodeRowProps {
  v: CodeView;
  opts: MeaningOpt[];
  now: { state: string; value: string };
  setChoice: WordsStepProps['setChoice'];
  setCreate: WordsStepProps['setCreate'];
  create?: DutyCreate;
}
/** One code: how many times, its meaning (list), the badge, and the buttons for a proposal. */
function CodeRow({ v, opts, now, setChoice, setCreate, create }: CodeRowProps) {
  const [open, setOpen] = useState(false);
  const st = now.state;
  const badge = TONE[st] || TONE.unknown;
  const empty = create ? (create.k === 'service' ? 'Νέα υπηρεσία: ' : 'Νέα κατάσταση: ') + create.name : 'Διάλεξε…';
  return (
    <div className="tm__word">
      <div className="tm__wgrid">
        <span>
          <code className="tm__code">{v.text}</code>{' '}
          <small className="muted">
            {v.n} {v.n === 1 ? 'φορά' : 'φορές'}
          </small>
        </span>
        <MeaningList
          opts={opts}
          value={create ? '' : now.value}
          label={empty}
          aria={'Τι σημαίνει ο κωδικός ' + v.text}
          onChange={(value) => setChoice(v, value)}
        />
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>
      {v.why && (st === 'suggest' || st === 'unknown') && (
        <div className="tm__acts" style={{ margin: '0 12px 6px' }}>
          <small className="muted">{v.why}</small>
        </div>
      )}
      {st !== 'sure' && st !== 'mine' && (
        <div className="tm__acts" style={{ margin: '0 12px 8px' }}>
          {v.suggest && (
            <Button size="sm" onClick={() => setChoice(v, v.suggest)}>
              Σωστό: {v.suggestText}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>
            Δημιουργία…
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setChoice(v, 'ignore')}>
            Αγνόησε
          </Button>
        </div>
      )}
      {open && <CreateBox v={v} setCreate={setCreate} close={() => setOpen(false)} />}
    </div>
  );
}

/** The step. */
export function WordsStep({ model, now, setChoice, setCreate, creates }: WordsStepProps) {
  const need = model.codes.filter((c) => ['suggest', 'unknown'].includes(now(c).state) && !creates[c.key]);
  const done = model.codes.filter((c) => !need.includes(c));
  const block = (title: string, list: CodeView[]) =>
    list.length ? (
      <section className="ui-card">
        <div className="ui-card__head">
          <h2>
            {title} ({list.length})
          </h2>
        </div>
        <div className="tm__wgrid tm__wgrid--head">
          <span>Ο κωδικός του αρχείου</span>
          <span>Τι σημαίνει</span>
          <span />
        </div>
        {list.map((v) => (
          <CodeRow
            key={v.key}
            v={v}
            opts={model.options}
            now={now(v)}
            setChoice={setChoice}
            setCreate={setCreate}
            create={creates[v.key]}
          />
        ))}
      </section>
    ) : null;
  return (
    <div className="tm">
      <div className="tm__note">
        <Alert tone="info">
          <span>
            Η εφαρμογή διαβάζει και γράφει <b>μόνο</b> τους κωδικούς που ξέρει τι σημαίνουν. Όταν γράφει υπηρεσίες στο
            αρχείο σου, γράφει τους δικούς σου κωδικούς, μόνο στα κελιά των ημερών και ποτέ πάνω σε κείμενο ή άδεια που
            έχεις γράψει εσύ.
          </span>
        </Alert>
      </div>
      {block('Να τους δεις', need)}
      {block('Έτοιμοι', done)}
      {!model.codes.length && <p className="note">Δεν βρέθηκαν κωδικοί στα κελιά των ημερών.</p>}
      {model.vocab.numbers > 0 && (
        <p className="note">
          {model.vocab.numbers} κελιά έχουν μόνο αριθμό: μένουν όπως είναι και δεν διαβάζονται ως υπηρεσίες.
        </p>
      )}
    </div>
  );
}
