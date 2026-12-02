// The «Λέξεις» step of the roster of another unit: ranks, ΚΑΤΑΣΤΑΣΗ words and ΙΛΗ values the app is not sure about.
//
// Purpose: `WordsStep` lists the ranks that are asked (cadre or soldier?), the status words and the ΙΛΗ values of the
//   file with what the engine understood; the user confirms, picks from the list, creates a new status or a new
//   Λόχος / Ίλα, or ignores the word.
// Does NOT: save anything (the dialog does) or change the file. What stays unknown is never read or written.
// Owner layer: renderer/features/roster-map. Imports shared/ui and core only.
// Why: ported from main (#372, src/renderer/screens/rosterMap.ts).
// Covering test: test/roster-unit.test.ts.
import { useState } from 'react';
import type { Opt, WordView } from '../../../../core/excel-in/rosterUnit';
import type { RosterModel } from '../../../../core/excel-in/rosterUnitModel';
import { Alert, Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import { TONE } from '../model/rosterNow';

/** Props of `WordsStep`. */
export interface WordsStepProps {
  model: RosterModel;
  setStatus(w: WordView, v: string): void;
  setSub(w: WordView, v: string): void;
  createStatus(w: WordView, name: string): void;
  createSub(w: WordView, name: string): void;
  setAsk(key: string, v: string): void;
}

interface WordRowProps {
  w: WordView;
  opts: Opt[];
  set(w: WordView, v: string): void;
  create(w: WordView, name: string): void;
  kind: 'status' | 'sub';
}
/** The box of «Δημιουργία»: the name of a new status or a new Λόχος / Ίλα for this word. */
function CreateBox({ w, kind, create, close }: Pick<WordRowProps, 'w' | 'kind' | 'create'> & { close(): void }) {
  const [name, setName] = useState('');
  return (
    <div className="tm__mini">
      <p className="tm__help">
        {kind === 'sub'
          ? 'Νέος Λόχος / Ίλα στη λίστα των Ρυθμίσεων για το «' + w.text + '»:'
          : 'Νέα κατάσταση στη λίστα των Ρυθμίσεων για το «' + w.text + '»:'}
      </p>
      <input className="ui-input" aria-label="Όνομα" value={name} onChange={(e) => setName(e.target.value)} />
      <Button
        disabled={!name.trim()}
        why="Γράψε πρώτα ένα όνομα"
        onClick={() => {
          create(w, name.trim().replace(/\s+/g, ' '));
          close();
        }}
      >
        Δημιουργία
      </Button>
    </div>
  );
}

/** One word: how many times, its meaning (list), the badge, and the buttons for a proposal or a new item. */
function WordRow({ w, opts, set, create, kind }: WordRowProps) {
  const [open, setOpen] = useState(false);
  const badge = TONE[w.state] || TONE.unknown;
  return (
    <div className="tm__word">
      <div className="tm__wgrid">
        <span>
          <code className="tm__code">{w.text}</code>{' '}
          <small className="muted">
            {w.n} {w.n === 1 ? 'φορά' : 'φορές'}
          </small>
        </span>
        <Select
          className="ui-input"
          aria-label={'Τι σημαίνει ' + w.text}
          value={w.value}
          onChange={(e: ValueEvent) => set(w, e.target.value)}
        >
          <option value="">Διάλεξε…</option>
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
          {w.value.startsWith('own:') && <option value={w.value}>{'Νέα: ' + w.value.slice(4)}</option>}
        </Select>
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>
      {w.why && (w.state === 'suggest' || w.state === 'unknown') && (
        <div className="tm__acts" style={{ margin: '0 12px 6px' }}>
          <small className="muted">{w.why}</small>
        </div>
      )}
      {w.state !== 'sure' && w.state !== 'mine' && (
        <div className="tm__acts" style={{ margin: '0 12px 8px' }}>
          {w.suggest && (
            <Button size="sm" onClick={() => set(w, w.suggest!)}>
              Σωστό: {w.suggestText}
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>
            Δημιουργία…
          </Button>
          <Button size="sm" variant="ghost" onClick={() => set(w, 'ignore')}>
            Αγνόησε
          </Button>
        </div>
      )}
      {open && <CreateBox w={w} kind={kind} create={create} close={() => setOpen(false)} />}
    </div>
  );
}

/** A card with the words of one kind (status or ΙΛΗ); nothing when there are none. */
function WordBlock({
  title,
  list,
  opts,
  set,
  create,
  kind,
}: Omit<WordRowProps, 'w'> & { title: string; list: WordView[] }) {
  if (!list.length) return null;
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>
          {title} ({list.length})
        </h2>
      </div>
      <div className="tm__wgrid tm__wgrid--head">
        <span>Η λέξη του αρχείου</span>
        <span>Τι σημαίνει</span>
        <span />
      </div>
      {list.map((w) => (
        <WordRow key={w.key} w={w} opts={opts} set={set} create={create} kind={kind} />
      ))}
    </section>
  );
}

/** The card of the ranks that the app cannot tell: cadre or soldier. */
function AsksCard({ model, setAsk }: { model: RosterModel; setAsk: WordsStepProps['setAsk'] }) {
  if (!model.asks.length) return null;
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>Βαθμοί που ρωτάω ({model.asks.length})</h2>
      </div>
      {model.asks.map((a) => (
        <div key={a.key} className="tm__word">
          <div className="tm__wgrid">
            <span>
              <code className="tm__code">{a.rank}</code>{' '}
              <small className="muted">
                {a.n} γραμμές · {a.why}
              </small>
            </span>
            <Select
              className="ui-input"
              aria-label={'Ο βαθμός ' + a.rank}
              value={a.value}
              onChange={(e: ValueEvent) => setAsk(a.key, e.target.value)}
            >
              <option value="">Διάλεξε…</option>
              <option value="soldier">Στρατιώτης</option>
              <option value="cadre">Στέλεχος</option>
            </Select>
            <Badge tone={a.value ? 'info' : 'bad'}>{a.value ? 'Το όρισες εσύ' : 'Δεν το ξέρω'}</Badge>
          </div>
          {!a.value && a.proposal && (
            <div className="tm__acts" style={{ margin: '0 12px 8px' }}>
              <Button size="sm" onClick={() => setAsk(a.key, a.proposal!)}>
                Σωστό: {a.proposal === 'cadre' ? 'στέλεχος' : 'στρατιώτης'}
              </Button>
            </div>
          )}
        </div>
      ))}
    </section>
  );
}

/** The step. */
export function WordsStep({ model, setStatus, setSub, createStatus, createSub, setAsk }: WordsStepProps) {
  return (
    <div className="tm">
      <div className="tm__note">
        <Alert tone="info">
          <span>
            Ό,τι δεν ξέρει η εφαρμογή δεν το μαντεύει. Οι βαθμοί που δεν ξεχωρίζουν στέλεχος από στρατιώτη ρωτιούνται
            εδώ· τα στελέχη δεν μπαίνουν στους στρατιώτες.
          </span>
        </Alert>
      </div>
      <AsksCard model={model} setAsk={setAsk} />
      <WordBlock
        title="ΚΑΤΑΣΤΑΣΗ: λέξεις"
        list={model.statusWords}
        opts={model.statusOptions}
        set={setStatus}
        create={createStatus}
        kind="status"
      />
      <WordBlock
        title="ΙΛΗ / ΛΟΧΟΣ: τιμές"
        list={model.subWords}
        opts={model.subOptions}
        set={setSub}
        create={createSub}
        kind="sub"
      />
      {!model.statusWords.length && !model.subWords.length && !model.asks.length && (
        <p className="note">Δεν υπάρχει κάτι να δεις εδώ.</p>
      )}
    </div>
  );
}
