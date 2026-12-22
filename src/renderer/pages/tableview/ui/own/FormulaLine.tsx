// The free formula: a line of chips with a caret, and the keys under it.
//
// Purpose: `FormulaLine`. Keys by press or by keyboard put their part at the caret; a press on a chip puts the caret
//   after it. «Αν … τότε» and «Θέση στη σειρά» show their choices under the line while the caret is after them.
// Does NOT: read the formula (core/tableview) or keep it (the parent does).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-own-screen.test.ts.
import { type KeyboardEvent, useRef, useState } from 'react';
import { type ColText, SIGN_TEXT, SPECIAL_TEXT, type Sign, type Tok } from '../../../../../core/tableview';
import { Select } from '../../../../shared/ui';
import { backspace, chipText, insert, type Line, moveTo, numberOf, onKey, replaceBefore } from '../../model/tokLine';
import { ColPicker } from './ColPicker';
import { IfBox } from './IfBox';

const SIGNS: Sign[] = ['plus', 'minus', 'times', 'div'];
const SPECIALS = ['share', 'avgAll', 'run', 'rank'] as const;
const NEW_IF: Tok = { t: 'if', op: 'ge', a: [], b: [], yes: [], no: [] };

/** Props of `FormulaLine`. */
export interface FormulaLineProps {
  line: Line;
  onChange: (line: Line) => void;
  /** The columns the formula can name. */
  terms: ColText[];
  /** Every column, for the names of the chips. */
  texts: ColText[];
  label: string;
  /** The key where the problem is. */
  bad?: number;
  /** A part of «Αν»: no «Αν» and no special keys in it. */
  part?: boolean;
}

type Box = '' | 'number' | 'col';

interface ChipsProps extends Pick<FormulaLineProps, 'line' | 'onChange' | 'bad'> {
  name: (id: string) => string;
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
            className={
              'tv__tok' +
              (t.t === 'sign' || t.t === 'open' || t.t === 'close' ? ' tv__tok--sign' : '') +
              (at === i ? ' tv__tok--bad' : '')
            }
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
}: {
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
        + Στήλη…
      </button>
      {!part && key('Αν … τότε', NEW_IF)}
      {!part && SPECIALS.map((t) => key(SPECIAL_TEXT[t], t === 'rank' ? { t, dir: 'down' } : { t }))}
    </div>
  );
}

/** The line, its keys and the choices of the key before the caret. */
export function FormulaLine({ line, onChange, terms, texts, label, bad, part }: FormulaLineProps) {
  const [box, setBox] = useState<Box>('');
  const field = useRef<HTMLDivElement>(null);
  const name = (id: string) => texts.find((t) => t.id === id)?.name ?? 'χωρίς όνομα';
  const press = (change: (l: Line) => Line) => {
    setBox('');
    // why: a key ends the number that was typed
    const { typed: _typed, ...clean } = line;
    onChange(change(clean));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.target !== e.currentTarget) return;
    const next = onKey(line, e.key);
    if (!next) return;
    e.preventDefault();
    onChange(next);
  };
  const before = line.toks[line.at - 1];
  return (
    <div className="tv__formula">
      {/* biome-ignore lint/a11y/useSemanticElements: chips and a caret cannot be inside an input */}
      <div
        ref={field}
        className="tv__fline"
        role="textbox"
        aria-readonly="true"
        aria-label={label + ': ' + (line.toks.map((t) => chipText(t, name)).join(' ') || 'άδειος')}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onClick={() => {
          field.current?.focus();
          onChange(moveTo(line, line.toks.length));
        }}
      >
        <Chips line={line} onChange={onChange} bad={bad} name={name} />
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
      <Keys part={part} press={press} box={box} setBox={setBox} />
      {box === 'col' && (
        <ColPicker
          terms={terms}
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
      {before?.t === 'if' && (
        <IfBox
          key={line.at}
          tok={before}
          onChange={(tok) => onChange(replaceBefore(line, tok))}
          draw={(p) => <FormulaLine part terms={terms} texts={texts} {...p} />}
        />
      )}
    </div>
  );
}
