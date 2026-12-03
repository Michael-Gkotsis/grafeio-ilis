// One word of the «Λέξεις» step of the weapons file of another unit: its meaning, its badge and the buttons for it.
//
// Purpose: `WordRow` shows one weapon type, place word or holder text of the file with what the engine understood; the user
//   confirms a proposal, picks from the list, ignores the word or (type, place word) makes a new item in Ρυθμίσεις.
// Does NOT: save anything (the dialog does) or change the file. What stays unknown is never put in the register.
// Owner layer: renderer/features/weapon-map. Imports shared/ui and core only.
// Why: ported from main (#373, src/renderer/screens/weaponMap.ts); split from WordsStep for the size limit of rule 6.
// Covering test: test/weapon-unit.test.ts.
import { useState } from 'react';
import type { Opt } from '../../../../core/excel-in/rosterUnit';
import type { WWord } from '../../../../core/excel-in/weaponUnitResolve';
import { Badge, Button, Select, type ValueEvent } from '../../../shared/ui';
import { TONE } from '../model/weaponNow';

/** Props of `WordRow`. */
export interface WordRowProps {
  w: WWord;
  opts: Opt[];
  catOpts: Opt[];
  set(w: WWord, v: string): void;
  createType(w: WWord, cat: string, name: string): void;
  createPlace(w: WWord): void;
  kind: 'type' | 'place' | 'holder';
}

const clean = (s: string) => s.trim().replace(/\s+/g, ' ');

/** The box of «Δημιουργία» of a type: a category of the register (or a new one) for the type. */
function TypeBox({
  w,
  catOpts,
  createType,
  close,
}: Pick<WordRowProps, 'w' | 'catOpts' | 'createType'> & { close(): void }) {
  const [cat, setCat] = useState('');
  const [name, setName] = useState('');
  const can = !!cat && (cat !== 'new' || !!name.trim());
  return (
    <div className="tm__mini">
      <p className="tm__help">Πρόσθεσε τον τύπο «{w.text}» σε κατηγορία στις Ρυθμίσεις:</p>
      <Select
        className="ui-input"
        aria-label="Κατηγορία"
        value={cat}
        onChange={(e: ValueEvent) => setCat(e.target.value)}
      >
        <option value="">Διάλεξε κατηγορία…</option>
        {catOpts.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        <option value="new">Νέα κατηγορία…</option>
      </Select>
      {cat === 'new' && (
        <input
          className="ui-input"
          aria-label="Όνομα νέας κατηγορίας"
          placeholder="Όνομα κατηγορίας"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      )}
      <Button
        disabled={!can}
        why="Διάλεξε πρώτα κατηγορία"
        onClick={() => {
          createType(w, cat, clean(name));
          close();
        }}
      >
        Δημιουργία
      </Button>
    </div>
  );
}

/** The box of «Δημιουργία» of a place word: it goes into the place words of Ρυθμίσεις with the meaning picked above. */
function PlaceBox({ w, createPlace, close }: Pick<WordRowProps, 'w' | 'createPlace'> & { close(): void }) {
  const can = !!w.value && w.value !== 'ignore';
  return (
    <div className="tm__mini">
      <p className="tm__help">
        Η λέξη «{w.text}» μπαίνει στις λέξεις θέσης των Ρυθμίσεων με το νόημα που διάλεξες πιο πάνω.
      </p>
      <Button
        disabled={!can}
        why="Διάλεξε πρώτα τι σημαίνει"
        onClick={() => {
          createPlace(w);
          close();
        }}
      >
        Δημιουργία
      </Button>
    </div>
  );
}

/** The list of meanings, grouped. */
function Meanings({ w, opts, set }: Pick<WordRowProps, 'w' | 'opts' | 'set'>) {
  return (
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
      {w.value.startsWith('new:') && <option value={w.value}>{'Νέα: ' + w.value.slice(4)}</option>}
    </Select>
  );
}

/** The word: how many times, its meaning (list), the badge, and the buttons for a proposal or a new item. */
export function WordRow(p: WordRowProps) {
  const { w, kind } = p;
  const [open, setOpen] = useState(false);
  const badge = TONE[w.state] || TONE.unknown;
  const close = () => setOpen(false);
  return (
    <div className="tm__word">
      <div className="tm__wgrid">
        <span>
          <code className="tm__code">{w.text}</code>{' '}
          <small className="muted">
            {w.n} {w.n === 1 ? 'φορά' : 'φορές'}
          </small>
        </span>
        <Meanings w={w} opts={p.opts} set={p.set} />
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
            <Button size="sm" onClick={() => p.set(w, w.suggest!)}>
              Σωστό: {w.suggestText}
            </Button>
          )}
          {kind !== 'holder' && (
            <Button size="sm" variant="outline" onClick={() => setOpen(!open)}>
              Δημιουργία…
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => p.set(w, 'ignore')}>
            Αγνόησε
          </Button>
        </div>
      )}
      {open && kind === 'type' && <TypeBox w={w} catOpts={p.catOpts} createType={p.createType} close={close} />}
      {open && kind === 'place' && <PlaceBox w={w} createPlace={p.createPlace} close={close} />}
    </div>
  );
}
