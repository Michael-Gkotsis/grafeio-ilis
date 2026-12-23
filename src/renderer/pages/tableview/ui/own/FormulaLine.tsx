// The free formula: a line of chips with a caret, and the keys under it.
//
// Purpose: `FormulaLine`. Keys by press or by keyboard put their part at the caret; a press on a chip puts the caret
//   after it. «Αν … τότε» and «Θέση στη σειρά» show their choices under the line while the caret is after them.
//   There is ONE key pad: while the box of «Αν» is open the line has no keys; a press on the line closes the box.
// Does NOT: read the formula (core/tableview) or keep it (the parent does).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-own-screen.test.ts.
import { type KeyboardEvent, type ReactNode, useRef, useState } from 'react';
import { SIGN_TEXT, SPECIAL_TEXT, type Sign, type Tok } from '../../../../../core/tableview';
import { Select } from '../../../../shared/ui';
import { backspace, chipText, insert, type Line, moveTo, numberOf, onKey, replaceBefore } from '../../model/tokLine';
import { ColPicker } from './ColPicker';
import { IfBox } from './IfBox';
import type { FormulaTerm, RowWords } from './terms';

const SIGNS: Sign[] = ['plus', 'minus', 'times', 'div'];
const SPECIALS = ['share', 'avgAll', 'run', 'rank'] as const;
const NEW_IF: Tok = { t: 'if', op: 'ge', a: [], b: [], yes: [], no: [] };

/** Props of `FormulaLine`. */
export interface FormulaLineProps {
  line: Line;
  onChange: (line: Line) => void;
  /** The columns (or rows) the formula can name. */
  terms: FormulaTerm[];
  /** Every column (or row), for the names of the chips. */
  texts: FormulaTerm[];
  /** A formula on rows: its words, and no «% του συνόλου», «Μέσος όρος όλων», «Τρέχον άθροισμα», «Θέση στη σειρά». */
  rows?: RowWords;
  label: string;
  /** The key where the problem is. */
  bad?: number;
  /** A part of «Αν»: no «Αν» and no special keys in it. */
  part?: boolean;
  /** A part the user is not in: only its line. */
  quiet?: boolean;
  /** The words or the choice at the left of the line. */
  lead?: ReactNode;
  /** A press on the line, or the focus of the keyboard on it. */
  onActivate?: () => void;
}

type Box = '' | 'number' | 'col';

interface ChipsProps extends Pick<FormulaLineProps, 'line' | 'onChange' | 'bad'> {
  name: (id: string) => string;
}

/** The look of a chip: a column, a plain sign or number, else a part with words of its own. */
function tokClass(t: Tok): string {
  if (t.t === 'col') return 'tv__tok tv__tok--col';
  if (t.t === 'num') return 'tv__tok tv__tok--plain tv__tok--num';
  if (t.t === 'sign' || t.t === 'open' || t.t === 'close') return 'tv__tok tv__tok--plain';
  return 'tv__tok';
}

function Chips({ line, onChange, bad, name }: ChipsProps) {
  const at = bad === undefined ? -1 : Math.min(bad, line.toks.length - 1);
  return (
    <>
      {line.toks.map((t, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a key of the line is its place
        <span key={i} className="tv__tokwrap">
          {line.at === i && <span className="tv__caret" />}
          <button
            type="button"
            tabIndex={-1}
            className={tokClass(t) + (at === i ? ' tv__tok--bad' : '')}
            onClick={(e) => {
              e.stopPropagation();
              onChange(moveTo(line, i + 1));
            }}
          >
            {i === line.at - 1 && line.typed !== undefined ? line.typed : chipText(t, name)}
          </button>
        </span>
      ))}
      {line.at === line.toks.length && <span className="tv__caret" />}
    </>
  );
}

function NumberBox({ onDone }: { onDone: (v: number | null, byKey?: boolean) => void }) {
  const [text, setText] = useState('');
  return (
    <input
      className="ui-input tv__numbox"
      aria-label="Αριθμός του τύπου"
      inputMode="decimal"
      // biome-ignore lint/a11y/noAutofocus: opened by a press, the next thing is to type
      autoFocus
      value={text}
      onChange={(e) => setText(e.target.value)}
      onClick={(e) => e.stopPropagation()}
      onBlur={() => onDone(numberOf(text))}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') onDone(numberOf(text), true);
        if (e.key === 'Escape') onDone(null, true);
      }}
    />
  );
}

function Keys({
  part,
  press,
  box,
  setBox,
  rows,
}: {
  rows?: RowWords;
  part?: boolean;
  press: (l: (x: Line) => Line) => void;
  box: Box;
  setBox: (b: Box) => void;
}) {
  const key = (label: string, tok: Tok, name = label) => (
    <button
      type="button"
      key={label}
      className="tv__key"
      aria-label={name}
      onClick={() => press((l) => insert(l, tok))}
    >
      {label}
    </button>
  );
  return (
    <div className="tv__keys">
      {SIGNS.map((op) => key(SIGN_TEXT[op], { t: 'sign', op }))}
      {key('(', { t: 'open' })}
      {key(')', { t: 'close' })}
      <button type="button" className="tv__key" onClick={() => setBox('number')}>
        Αριθμός
      </button>
      <button type="button" className="tv__key" aria-label="Σβήσε το τελευταίο" onClick={() => press(backspace)}>
        ⌫
      </button>
      <button
        type="button"
        className="tv__key tv__key--col"
        aria-expanded={box === 'col'}
        onClick={() => setBox(box === 'col' ? '' : 'col')}
      >
        {rows?.add ?? '+ Στήλη…'}
      </button>
      {!part && key('Αν … τότε', NEW_IF)}
      {!part && !rows && SPECIALS.map((t) => key(SPECIAL_TEXT[t], t === 'rank' ? { t, dir: 'down' } : { t }))}
    </div>
  );
}

/** The keys that only move the caret. */
const MOVES = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End']);

/** A press activates on the click, not on the focus: the keys that move away would take the line from under it. */
function useActivate(onActivate: (() => void) | undefined) {
  const pressing = useRef(false);
  const release = () => {
    pressing.current = false;
  };
  return {
    onMouseDown: () => {
      pressing.current = true;
    },
    onMouseUp: release,
    onBlur: release,
    onFocus: () => {
      if (!pressing.current) onActivate?.();
    },
    onClickCapture: () => {
      release();
      onActivate?.();
    },
  };
}

/** The line, its keys and the choices of the key before the caret. */
export function FormulaLine(p: FormulaLineProps) {
  const { line, onChange, terms, texts, label, bad, part, quiet, lead, rows } = p;
  const [box, setBox] = useState<Box>('');
  // why: a press on the line closes the box of «Αν», so the keys come back with the caret still after it
  const [shut, setShut] = useState(false);
  const added = useRef(false);
  const field = useRef<HTMLDivElement>(null);
  const activate = useActivate(p.onActivate);
  // why: the list and the number box belong to the part the user is in; one that was left opens closed
  if (quiet && box) setBox('');
  const name = (id: string) => texts.find((t) => t.id === id)?.name ?? 'χωρίς όνομα';
  const press = (change: (l: Line) => Line) => {
    setBox('');
    // why: a key ends the number that was typed
    const { typed: _typed, ...clean } = line;
    const next = change(clean);
    if (next.toks[next.at - 1]?.t === 'if' && next.toks.length > line.toks.length) {
      setShut(false);
      added.current = true;
    }
    onChange(next);
  };
  const toChip = (next: Line) => {
    setShut(false);
    onChange(next);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target !== e.currentTarget) return;
    const next = onKey(line, e.key);
    if (!next) return;
    e.preventDefault();
    if (MOVES.has(e.key)) setShut(false);
    onChange(next);
  };
  const before = line.toks[line.at - 1];
  const ifOpen = before?.t === 'if' && !shut;
  return (
    <div className="tv__formula">
      <div className="tv__frow">
        {lead}
        {/* biome-ignore lint/a11y/useSemanticElements: chips and a caret cannot be inside an input */}
        <div
          ref={field}
          className="tv__fline"
          role="textbox"
          aria-readonly="true"
          aria-label={label + ': ' + (line.toks.map((t) => chipText(t, name)).join(' ') || 'άδειος')}
          tabIndex={0}
          {...activate}
          onKeyDown={onKeyDown}
          onClick={() => {
            field.current?.focus();
            setShut(true);
            onChange(moveTo(line, line.toks.length));
          }}
        >
          <Chips line={line} onChange={toChip} bad={bad} name={name} />
          {box === 'number' && (
            <NumberBox
              onDone={(v, byKey) => {
                setBox('');
                if (v !== null) press((l) => insert(l, { t: 'num', v }));
                // why: the box goes away, so a user of the keyboard would be nowhere
                if (byKey) field.current?.focus();
              }}
            />
          )}
        </div>
      </div>
      {!quiet && !ifOpen && <Keys part={part} press={press} box={box} setBox={setBox} rows={rows} />}
      {!quiet && !ifOpen && box === 'col' && (
        <ColPicker
          terms={terms}
          rows={rows}
          onPick={(id) => {
            press((l) => insert(l, { t: 'col', id }));
            field.current?.focus();
          }}
        />
      )}
      {before?.t === 'rank' && (
        <Select
          aria-label="Ποιος πρώτος"
          value={before.dir}
          onChange={(e) => press((l) => replaceBefore(l, { t: 'rank', dir: e.target.value as 'up' | 'down' }))}
        >
          <option value="down">το μεγαλύτερο πρώτο</option>
          <option value="up">το μικρότερο πρώτο</option>
        </Select>
      )}
      {ifOpen && before.t === 'if' && (
        <IfBox
          key={line.at}
          tok={before}
          takeFocus={added}
          onChange={(tok) => onChange(replaceBefore(line, tok))}
          draw={(d) => <FormulaLine part terms={terms} texts={texts} rows={rows} {...d} />}
        />
      )}
    </div>
  );
}
