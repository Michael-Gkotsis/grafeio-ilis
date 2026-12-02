// The small parts of the lists of «Ρυθμίσεις › Οπλισμός και υλικό»: the chips and the name window.
// Purpose: `Chips` shows a list as small buttons (✎ rename, ✕ remove, «+ …» add); `NameDialog` asks one name (and a
//   quantity for an accessory).
// Does NOT: keep the lists or apply the answer (model/useCatLists.ts).
// Owner layer: renderer/pages/settings. Why: ported from main (screens/assetsSet.ts, #381, Michael 24/11).
// Covering test: test/asset-settings-lists.test.ts.
import { useState } from 'react';
import { Button, Dialog } from '../../../../shared/ui';
import { clean } from '../../model/assetsForm';
import type { Ask } from '../../model/useCatLists';

/** Props of `Chips`. */
interface ChipsProps {
  label: string;
  items: string[];
  addLabel: string;
  onEdit: (i: number) => void;
  onRemove: (i: number) => void;
  onAdd: () => void;
}

/** A list of small buttons: ✎ rename, ✕ remove, «+ …» add (they open a window with one name). */
export function Chips({ label, items, addLabel, onEdit, onRemove, onAdd }: ChipsProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would add a border and a legend; the group only names the chips
    <div className="asset-chips" role="group" aria-label={label}>
      {items.map((t, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a chip has no id; its position is its identity
        <span className="asset-chip" key={i}>
          <span className="asset-chip__t">{t}</span>
          <button
            type="button"
            className="asset-chip__b"
            aria-label={'Μετονομασία: ' + t}
            data-tip="Μετονομασία"
            onClick={() => onEdit(i)}
          >
            ✎
          </button>
          <button
            type="button"
            className="asset-chip__b"
            aria-label={'Αφαίρεση: ' + t}
            data-tip="Αφαίρεση"
            onClick={() => onRemove(i)}
          >
            ✕
          </button>
        </span>
      ))}
      <button type="button" className="asset-chip asset-chip--add" onClick={onAdd}>
        {addLabel}
      </button>
    </div>
  );
}

/** Props of `NameDialog`. */
interface NameDialogProps {
  ask: Ask;
  title: string;
  /** Show the quantity field (accessories). */
  qty?: boolean;
  /** @returns the reason the name is not allowed, or an empty text */
  error: (name: string) => string;
  onClose: () => void;
  onOk: (name: string, qty: string) => void;
}

/** The window of one name (and optionally a quantity) for a type, an accessory or a field. */
export function NameDialog({ ask, title, qty, error, onClose, onOk }: NameDialogProps) {
  const [name, setName] = useState(ask.name);
  const [q, setQ] = useState(ask.qty);
  const err = clean(name) ? error(clean(name)) : 'Γράψε όνομα';
  const go = () => {
    if (!err) onOk(clean(name), q);
  };
  return (
    <Dialog
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button disabled={!!err} why={err} onClick={go}>
            Εντάξει
          </Button>
        </>
      }
    >
      <div className="field-row">
        <div className="field" style={{ flex: 3 }}>
          <label className="field__label" htmlFor="an-name">
            Όνομα
          </label>
          <input
            id="an-name"
            className="ui-input"
            value={name}
            data-autofocus=""
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') go();
            }}
          />
        </div>
        {qty && (
          <div className="field">
            <label className="field__label" htmlFor="an-qty">
              Ποσότητα (προαιρετικά)
            </label>
            <input
              id="an-qty"
              className="ui-input"
              type="number"
              min="1"
              max="999"
              value={q}
              placeholder="π.χ. 2"
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') go();
              }}
            />
          </div>
        )}
      </div>
    </Dialog>
  );
}
