// biome-ignore-all lint/a11y/noStaticElementInteractions: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// biome-ignore-all lint/a11y/useKeyWithClickEvents: rows of a windowed grid: a table element cannot hold them, and only the active cell takes the focus and the keys
// The active cell of «Συμπλήρωση σε πίνακα…»: the one editor of the table, by the type of the field.
//
// Purpose: `ActiveEditor`: a text box for text, numbers, phone, date and time; for a list, yes / no, many and long a
//   plain cell that opens its list on a key or a press (the panel of many / long is ui/OwnTableAsks.tsx).
// Does NOT: check the value (model/table.ts) or move the cursor (model/useTableKeys.ts).
// Owner layer: renderer/features/own-fields.
// Covering test: test/own-fields-many.test.ts.
import { type RefObject, useEffect, useRef } from 'react';
import type { OwnField } from '../../../../core/model/ownField';
import { OWN_MAX, typeOf } from '../../../../core/people/ownFields';
import { shownItems } from '../../../entities/own-field';
import type { CapsInput } from '../../../shared/model';
import { Select } from '../../../shared/ui';
import { cellView } from '../model/table';
import type { ActiveCell } from '../model/useOwnTable';

/** What the editor of the active cell needs. `raw` = the typed or saved text. */
export interface EditorProps {
  f: OwnField;
  personKey: string;
  name: string;
  raw: string;
  typed: string | undefined;
  cur: ActiveCell;
  caps: CapsInput;
  onWrite: (raw: string) => void;
  onCur: (cur: ActiveCell) => void;
}

const NEW = '\u0001new';

// The cell takes the focus when it appears (and again when it stops being a list).
function useFocus<T extends HTMLElement>(on: boolean): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!on) return;
    ref.current?.focus({ preventScroll: true });
    if (ref.current instanceof HTMLInputElement) ref.current.select();
  }, [on]);
  return ref;
}

function TextEditor({ f, name, raw, cur, caps, onWrite, onCur }: EditorProps) {
  const ref = useFocus<HTMLInputElement>(true);
  const t = typeOf(f);
  return (
    <input
      ref={ref}
      className="ui-input owtb__input"
      aria-label={`${f.name}: ${name}`}
      inputMode={t === 'num' ? 'decimal' : t === 'phone' ? 'tel' : undefined}
      placeholder={t === 'date' ? 'ηη/μμ/εεεε' : t === 'time' ? 'ωω:λλ' : undefined}
      maxLength={t === 'phone' ? OWN_MAX.phone : OWN_MAX.text}
      value={raw}
      onChange={(e) => {
        onWrite(t === 'text' || cur.free ? caps.text(e) : e.target.value);
        if (!cur.live) onCur({ ...cur, live: true });
      }}
    />
  );
}

// The list of a `one` or `yes` field, open as soon as it appears.
function ListEditor({ f, name, raw, cur, onWrite, onCur }: EditorProps) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const button = ref.current?.querySelector('button');
    button?.focus({ preventScroll: true });
    button?.click();
  }, []);
  const yes = typeOf(f) === 'yes';
  const items = yes ? ['Ναι', 'Όχι'] : shownItems(f);
  const pick = (v: string) => {
    if (v === NEW) {
      onWrite('');
      onCur({ ...cur, open: false, free: true, live: true });
      return;
    }
    onWrite(v);
    onCur({ ...cur, open: false });
  };
  return (
    <span ref={ref} className="owtb__list">
      <Select aria-label={`${f.name}: ${name}`} value={raw} onChange={(e) => pick(e.target.value)}>
        <option value="">—</option>
        {(raw && !items.includes(raw) ? [raw, ...items] : items).map((i) => (
          <option key={i} value={i}>
            {i}
          </option>
        ))}
        {!yes && f.grow !== false && (
          <option value={NEW} data-keep={true}>
            Άλλο…
          </option>
        )}
      </Select>
    </span>
  );
}

// A cell that shows its words until a key or a press opens it.
function PlainEditor({ f, personKey, name, typed, cur, onCur }: EditorProps) {
  const ref = useFocus<HTMLDivElement>(!cur.open);
  const view = cellView(f, personKey, typed);
  return (
    <div
      ref={ref}
      className="owtb__plain"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the active cell of the grid takes the keys
      tabIndex={0}
      aria-label={`${f.name}: ${name}: ${view.text || 'κενό'}`}
      onClick={() => onCur({ ...cur, open: true })}
    >
      {view.text}
    </div>
  );
}

export function ActiveEditor(props: EditorProps) {
  const t = typeOf(props.f);
  const { cur } = props;
  if (cur.free) return <TextEditor {...props} />;
  if (t === 'one' || t === 'yes') return cur.open ? <ListEditor {...props} /> : <PlainEditor {...props} />;
  if (t === 'many' || t === 'long') return <PlainEditor {...props} />;
  return <TextEditor {...props} />;
}
