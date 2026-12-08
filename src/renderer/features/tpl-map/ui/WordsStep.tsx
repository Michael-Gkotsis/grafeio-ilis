// The «Λέξεις» step: the words of the data sheet of a ΗΚΑΛ whose numbers are counted by formulas on another sheet.
//
// Purpose: `WordsStep` lists the ranks and the states the file uses in its formulas and lists, with what the engine
//   understood of each; the user confirms, picks, creates or ignores a word.
// Does NOT: save anything (the dialog saves the choices) or change a formula of the file.
// Owner layer: renderer/features/tpl-map. Imports shared/ui and core only.
// Why: ported from main (#349–#351, src/renderer/screens/tplMap.ts). The app writes one person per row on the data
//   sheet, with the words of the file, and touches no formula.
// Covering test: test/tpl-map-screen.test.ts.
import { useState } from 'react';
import { phraseKey } from '../../../../core/excel-in/lexicon';
import {
  stateLabel,
  type Choices,
  type ModelRes,
  type Sureness,
  type TplCreate,
  type WordView,
} from '../../../../core/excel-in/tplMap';
import { Alert, Badge, Button, Select } from '../../../shared/ui';
import { MINE, TONE } from '../model/tplNow';

/** Props of `WordsStep`. */
export interface WordsStepProps {
  model: ModelRes;
  ch: Choices;
  setWord: (w: string, id: string) => void;
  setSkip: (w: string, on: boolean) => void;
  setCreate: (k: string, x: TplCreate | null) => void;
}

/** The box that creates a new state from a word: the user picks the column of the app it counts in. */
function WordCreate({
  w,
  free,
  setCreate,
  setWord,
  close,
}: Pick<WordsStepProps, 'setCreate' | 'setWord'> & { w: WordView; free: string[]; close: () => void }) {
  const [key, setKey] = useState(free[0] || ''); // the box mounts on each open, so the pick starts again
  return (
    <div className="tm__mini">
      <p className="tm__help">
        Η κατάσταση «{w.text}» μπαίνει στις καταστάσεις της εφαρμογής και μετράει σε αυτή τη στήλη:
      </p>
      <Select
        className="ui-input"
        aria-label="Στήλη της εφαρμογής"
        value={key}
        onChange={(e) => setKey(e.target.value)}
      >
        {free.map((k) => (
          <option key={k} value={k}>
            {stateLabel(k)}
          </option>
        ))}
      </Select>
      <Button
        disabled={!key}
        why="Διάλεξε στήλη"
        onClick={() => {
          setCreate('w:' + w.text, { k: 'leaveKind', name: w.text, col: key });
          setWord(w.text, 'status:' + phraseKey(w.text));
          close();
        }}
      >
        Δημιουργία
      </Button>
    </div>
  );
}

/** One word: its row of the grid, the buttons for a word that is not sure, and the box that creates a new state. */
function WordRow({
  w,
  model,
  ch,
  group,
  setWord,
  setSkip,
  setCreate,
}: WordsStepProps & { w: WordView; group: string }) {
  const [open, setOpen] = useState(false);
  const free = model.freeKeys;
  const skip = ch.skip || []; // «Αγνόησε»: kept in the profile of the unit (word keys)
  const chosen = ch.words[w.text];
  const st: Sureness | 'mine' = chosen ? 'mine' : skip.includes(phraseKey(w.text)) ? 'ignored' : w.state;
  const badge = st === 'mine' ? MINE : TONE[st];
  const opts = group === 'Βαθμοί' ? model.wordOptions.rank : model.wordOptions.status;
  return (
    <div className="tm__word">
      <div className="tm__wgrid">
        <code className="tm__code">{w.text}</code>
        {w.state === 'sure' && !chosen ? (
          <span>{w.to}</span>
        ) : (
          <Select
            className="ui-input"
            aria-label={'Τι σημαίνει η λέξη ' + w.text}
            value={chosen || ''}
            onChange={(e) => setWord(w.text, e.target.value)}
          >
            <option value="">Διάλεξε…</option>
            {opts.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        )}
        <Badge tone={badge.tone}>{badge.label}</Badge>
      </div>
      {st !== 'sure' && st !== 'mine' && (
        <div className="tm__acts">
          {w.suggest && !chosen && (
            <Button size="sm" onClick={() => setWord(w.text, w.suggest)}>
              Σωστό: {w.suggestText}
            </Button>
          )}
          {group === 'Καταστάσεις' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setOpen(!open);
              }}
            >
              Δημιούργησε
            </Button>
          )}
          {st !== 'ignored' && (
            <Button size="sm" variant="ghost" onClick={() => setSkip(w.text, true)}>
              Αγνόησε
            </Button>
          )}
        </div>
      )}
      {st === 'ignored' && (
        <div className="tm__acts">
          <Button size="sm" variant="ghost" onClick={() => setSkip(w.text, false)}>
            Δες την ξανά
          </Button>
        </div>
      )}
      {open && <WordCreate w={w} free={free} setCreate={setCreate} setWord={setWord} close={() => setOpen(false)} />}
    </div>
  );
}

/** The words of one group (ranks or states), as a card. */
function WordBlock({ title, group, ...p }: WordsStepProps & { title: string; group: string }) {
  const ws = p.model.words.filter((w) => w.group === group);
  if (!ws.length) return null;
  return (
    <section className="ui-card">
      <div className="ui-card__head">
        <h2>{title}</h2>
      </div>
      <div className="tm__wgrid tm__wgrid--head">
        <span>Η λέξη του αρχείου</span>
        <span>Τι σημαίνει</span>
        <span />
      </div>
      {ws.map((w) => (
        <WordRow key={w.col + w.text} w={w} group={group} {...p} />
      ))}
    </section>
  );
}

/** The step. */
export function WordsStep(p: WordsStepProps) {
  return (
    <div className="tm">
      <div className="tm__note">
        <Alert tone="info">
          <span>
            Αυτό το έντυπο μετράει μόνο του, με τύπους πάνω στο φύλλο «{p.model.driven?.sheet}». Η εφαρμογή θα γράφει
            εκεί ένα άτομο ανά γραμμή με τις λέξεις του αρχείου και δεν θα αγγίζει κανέναν τύπο. Τις λέξεις τις διάβασε
            από τους τύπους και τις λίστες επιλογής του φύλλου.
          </span>
        </Alert>
      </div>
      <WordBlock title="Βαθμοί" group="Βαθμοί" {...p} />
      <WordBlock title="Καταστάσεις" group="Καταστάσεις" {...p} />
      {!p.model.words.length && <p className="note">Δεν βρέθηκαν λέξεις στους τύπους του φύλλου.</p>}
    </div>
  );
}
