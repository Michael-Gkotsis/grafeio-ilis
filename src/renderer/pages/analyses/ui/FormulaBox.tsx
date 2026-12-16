// The formula box of «Δικό μου πεδίο»: the pressed tokens as chips, and the keys that press more.
//
// Purpose: `FormulaBox` draws each token (a term as a chip with the source in small grey over the field in bold, an operation or
//   bracket as text, a number as a dashed chip) and a cursor; `FormulaKeys` has + − × ÷ ( ) «Αριθμός…» «% του…» «Διαφορά από…»
//   «Μέσος όρος» and ⌫ (removes the last token).
// Does NOT: read the formula (model/fieldDraft.ts) or know the list of terms (FieldItems.tsx). The user never types a formula.
// Owner layer: renderer/pages/analyses. Why: mockup s4; the number goes in through its own small field, so a typo cannot make a
//   bad token (an empty or too big number is refused before it is pressed).
// Covering test: test/analyses-own-field-screen.test.ts.
import { useState } from 'react';
import { MAX_NUM } from '../../../../core/analytics/formulaShape';
import { Button } from '../../../shared/ui';
import { signOf, type Token } from '../model/fieldDraft';
import { chipOf } from '../model/fieldTerms';

/** One token. */
function Chip({ t }: { t: Token }) {
  if (t.k === 'item') {
    const c = chipOf(t.item);
    return (
      <span className="an__tk an__tk--item">
        <small className="an__tk-top">{c.top}</small>
        <b>{c.main}</b>
      </span>
    );
  }
  if (t.k === 'num') return <span className="an__tk an__tk--num">{String(t.v).replace('.', ',')}</span>;
  const bracket = t.k === 'open' || t.k === 'close';
  return <span className={bracket ? 'an__tk an__tk--br' : 'an__tk an__tk--op'}>{signOf(t)}</span>;
}

/** The box. */
export function FormulaBox({ tokens }: { tokens: readonly Token[] }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset adds border and legend styling; the box has its own look
    <div className="an__fx" role="group" aria-label="Ο τύπος">
      {tokens.length === 0 && <span className="an__fx-empty">Πάτησε ένα στοιχείο από τη λίστα παρακάτω.</span>}
      {tokens.map((t, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the row is only added to and cut at the end, so the place is the key
        <Chip key={i + ':' + t.k} t={t} />
      ))}
      <span className="an__cur" aria-hidden="true" />
    </div>
  );
}

const SIMPLE: { op: 'plus' | 'minus' | 'times' | 'div'; text: string; name: string }[] = [
  { op: 'plus', text: '+', name: 'συν' },
  { op: 'minus', text: '−', name: 'μείον' },
  { op: 'times', text: '×', name: 'επί' },
  { op: 'div', text: '÷', name: 'διά' },
];
/** The number field of «Αριθμός…». */
function NumberAsk({ onNum, onClose }: { onNum: (v: number) => void; onClose: () => void }) {
  const [text, setText] = useState('');
  const v = Number(text.replace(',', '.'));
  const ok = text.trim() !== '' && Number.isFinite(v) && Math.abs(v) <= MAX_NUM;
  return (
    <span className="an__numask">
      <input
        className="ui-input an__numask-in"
        aria-label="Αριθμός"
        inputMode="decimal"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button
        size="sm"
        disabled={!ok}
        why={'Γράψε έναν αριθμό, μέχρι ' + MAX_NUM}
        onClick={() => {
          onNum(v);
          onClose();
        }}
      >
        Βάλ' τον
      </Button>
    </span>
  );
}

/** The keys under the box. `press` adds a token, `back` removes the last one. */
export function FormulaKeys({ press, back, empty }: { press: (t: Token) => void; back: () => void; empty: boolean }) {
  const [ask, setAsk] = useState(false);
  const key = (label: string, t: Token, name?: string) => (
    <button key={label} type="button" className="an__key" aria-label={name} onClick={() => press(t)}>
      {label}
    </button>
  );
  return (
    <div className="an__keys">
      {SIMPLE.map((s) => key(s.text, { k: 'op', op: s.op }, s.name))}
      {key('(', { k: 'open' }, 'άνοιγμα παρένθεσης')}
      {key(')', { k: 'close' }, 'κλείσιμο παρένθεσης')}
      <button type="button" className="an__key an__key--w" onClick={() => setAsk((a) => !a)}>
        Αριθμός…
      </button>
      {key('% του…', { k: 'pct' })}
      {key('Διαφορά από…', { k: 'diff' })}
      {key('Μέσος όρος', { k: 'avg' })}
      <button type="button" className="an__key" aria-label="σβήσε το τελευταίο" disabled={empty} onClick={back}>
        ⌫
      </button>
      {ask && <NumberAsk onNum={(v) => press({ k: 'num', v })} onClose={() => setAsk(false)} />}
    </div>
  );
}
