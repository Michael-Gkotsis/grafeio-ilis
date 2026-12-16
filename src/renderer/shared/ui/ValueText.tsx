// The field «text with values»: a line of text where «{{» opens the list of values of the app.
// Purpose: `ValueText` shows a stored text like «ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}» with each known word as a chip «Ημερομηνία (16/12/2026)»,
//   opens the list of values after «{{» or with the button «{ } Τιμή», and a press on a chip opens its menu.
// Does NOT: fill a word for the paper (the writers do, `fillWords`), read the store (the caller gives `sample`) or save.
//   The stored value stays the plain text with the words, so an older version of the app still reads it.
// Owner layer: renderer/shared/ui. Why: header lines, map text cells and Έντυπα titles write the same words (PC.1b,
//   Michael 15/12, mockups C1–C3); one field gives all of them the same list. A single «{» opens nothing (Q16).
// Covering test: test/pc1b-value-text.test.ts.
import { useEffect, useId, useRef } from 'react';
import { TEXT_WORDS, type TextWord } from '../../../core/forms/textWords';
import { oldVersionNote } from '../lib/valueText';
import { Button } from './Button';
import { useFloat, type FloatPos } from './useFloat';
import { ValueChipMenu } from './ValueChipMenu';
import { ValueList } from './ValueList';
import { useValueText } from './useValueText';

/** Props of `ValueText`. */
export interface ValueTextProps {
  /** The stored text with the words, e.g. 'ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}'. */
  value: string;
  onChange: (text: string) => void;
  /** The value of a word today, e.g. `(w) => sampleOf(w, day, state)`. */
  sample: (word: string) => string;
  /** The id of the editable box (a test or a label finds it). */
  id?: string;
  /** The accessible name of the box. */
  label: string;
  /** The words of the list; all of `TEXT_WORDS` when missing. */
  words?: readonly TextWord[];
  placeholder?: string;
  /** Put the caret in the box when it first shows (a new empty line). */
  autoFocus?: boolean;
}

/** The field, its button «{ } Τιμή», the help line and the note about a word an older version does not know. */
export function ValueText({
  value,
  onChange,
  sample,
  id,
  label,
  words = TEXT_WORDS,
  placeholder,
  autoFocus,
}: ValueTextProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const lid = useId();
  const m = useValueText({ value, onChange, sample, words });
  const pos = useFloat(wrap, m.open);
  const note = oldVersionNote(value, words);
  useEffect(() => {
    if (autoFocus) m.ref.current?.focus();
  }, []);
  return (
    <div className="vtext" ref={wrap}>
      <div
        ref={m.ref}
        id={id}
        className="ui-input vtext__ed"
        role="combobox"
        tabIndex={0}
        aria-label={label}
        aria-expanded={m.open}
        aria-haspopup="listbox"
        aria-controls={m.open ? lid : undefined}
        aria-activedescendant={m.open && m.flat.length ? `${lid}-${m.act}` : undefined}
        data-ph={placeholder}
        contentEditable={true}
        suppressContentEditableWarning={true}
        spellCheck={false}
        {...m.handlers}
        // biome-ignore lint/security/noDangerouslySetInnerHtml: `editorHtml` escapes the text; the same html on every render, so React never rewrites what the person typed
        dangerouslySetInnerHTML={{ __html: m.first }}
      />
      <div className="vtext__help">
        <Button
          size="sm"
          variant="outline"
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={m.openManual}
        >
          {'{ }'} Τιμή
        </Button>
        <span className="vtext__hint">ή γράψε «{'{{'}» μέσα στο κείμενο</span>
      </div>
      {note && (
        <p className="vtext__note" role="note">
          {note}
        </p>
      )}
      <Popups m={m} lid={lid} pos={pos} sample={sample} total={words.length} />
    </div>
  );
}

type Model = ReturnType<typeof useValueText>;

/** The list of values and the menu of a chip, when one of them is open. */
function Popups({
  m,
  lid,
  pos,
  sample,
  total,
}: {
  m: Model;
  lid: string;
  pos: FloatPos | null;
  sample: (w: string) => string;
  total: number;
}) {
  return (
    <>
      {m.open && pos && (
        <ValueList
          id={lid}
          pos={pos}
          groups={m.groups}
          flat={m.flat}
          act={m.act}
          query={m.query}
          total={total}
          sample={sample}
          onPick={m.put}
          onAct={m.setAct}
        />
      )}
      {m.chip && (
        <ValueChipMenu
          anchor={m.chip.el}
          w={m.chip.w}
          sample={sample}
          onForm={m.chipEdit}
          onRemove={() => m.chipEdit('')}
          onOther={m.chipOther}
          onClose={m.closeAll}
        />
      )}
    </>
  );
}
