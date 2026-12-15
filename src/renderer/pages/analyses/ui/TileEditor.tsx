// The editor of one tile, a panel under the strip (mockup S1): what it counts, title, colour, lines, what a press shows.
//
// Purpose: `TileEditor` has the select «Μετρά» (every measure, by group), «Τίτλος» (shown in capitals), the colour choices
//   (the fifth «Με όριο» needs a number), the three checkboxes «Κάτω από τον αριθμό», «Το πάτημα δείχνει», and the buttons
//   «Αποθήκευση», «Άκυρο», «Σβήσε το πλακίδιο», «◂» «▸» (move). One `setTile` command saves.
// Does NOT: have «+ μόνο…» filters or «Φαίνεται στο» (they come in a later PR) or hold the draft (useTiles.ts).
// Owner layer: renderer/pages/analyses. Why: it is inside `<Writable>`: a read-only scope never opens it.
// Covering test: test/analyses-tiles-screen.test.ts.
import { cx } from '../../../shared/lib/cx';
import { Button, Card, Select, Why } from '../../../shared/ui';
import { measureGroups } from '../model/measureList';
import { COLOUR_CHOICES, PRESS_CHOICES, UNDER_CHOICES } from '../model/tileDraft';
import type { TilesModel } from '../model/useTiles';
import { useStore } from '../../../shared/model';

/** The editor of `t.editor`. */
export function TileEditor({ t }: { t: TilesModel }) {
  const { state } = useStore();
  const { editor } = t;
  if (!editor) return null;
  const { draft: d, error } = editor;
  const groups = measureGroups(state.anaDefs ?? [], '');
  const stored = d.id !== null && t.items.some((i) => i.tile.id === d.id);
  const at = t.items.findIndex((i) => i.tile.id === d.id);
  const order = t.items;
  const last = order.length <= 1;
  return (
    <Card title={stored ? 'Το πλακίδιο «' + (t.items[at]?.shown.title ?? '') + '»' : 'Νέο πλακίδιο'}>
      <div className="an__ted">
        <label className="an__ted-l" htmlFor="tile-measure">
          Μετρά
        </label>
        <div className="an__ted-f">
          <Select id="tile-measure" value={d.measure} onChange={(e) => t.change({ measure: e.target.value })}>
            {groups.map((g) => (
              <optgroup key={g.id} label={g.label}>
                {g.items.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
        </div>
        <label className="an__ted-l" htmlFor="tile-title">
          Τίτλος
        </label>
        <div className="an__ted-f">
          <input
            id="tile-title"
            className="ui-input"
            placeholder="Το όνομα του μεγέθους"
            value={d.title}
            onChange={(e) => t.change({ title: e.target.value })}
          />
        </div>
        <span className="an__ted-l" id="tile-colour">
          Χρώμα
        </span>
        <div className="an__ted-f">
          {/* biome-ignore lint/a11y/useSemanticElements: a row of choice chips, like the other chip groups of the screen */}
          <div className="an__tcolours" role="group" aria-labelledby="tile-colour">
            {COLOUR_CHOICES.map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={cx('an__tcolour', 'an__tcolour--' + id, d.colour === id && 'is-on')}
                aria-pressed={d.colour === id}
                onClick={() => t.change({ colour: id })}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              className={cx('an__tcolour', 'an__tcolour--limit', d.colour === 'limit' && 'is-on')}
              aria-pressed={d.colour === 'limit'}
              onClick={() => t.change({ colour: 'limit' })}
            >
              Με όριο: πράσινο ως το όριο, κόκκινο πάνω
            </button>
          </div>
          {(d.colour === 'limit' || d.limit) && (
            <label className="an__tlimit">
              Όριο
              <input
                className="ui-input an__tlimit-n"
                inputMode="decimal"
                aria-label="Όριο του πλακιδίου"
                value={d.limitValue}
                onChange={(e) => t.change({ limitValue: e.target.value })}
              />
            </label>
          )}
        </div>
        <span className="an__ted-l" id="tile-under">
          Κάτω από τον αριθμό
        </span>
        {/* biome-ignore lint/a11y/useSemanticElements: a grid cell next to its label, like the colour chips above */}
        <div className="an__ted-f an__tchecks" role="group" aria-labelledby="tile-under">
          {UNDER_CHOICES.map(([k, label]) => (
            <label key={k}>
              <input type="checkbox" checked={d[k]} onChange={(e) => t.change({ [k]: e.target.checked })} /> {label}
            </label>
          ))}
        </div>
        <label className="an__ted-l" htmlFor="tile-press">
          Το πάτημα δείχνει
        </label>
        <div className="an__ted-f">
          <Select
            id="tile-press"
            value={d.press}
            onChange={(e) => t.change({ press: e.target.value as typeof d.press })}
          >
            {PRESS_CHOICES.map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {error && (
        <p className="an__note an__terr" role="alert">
          {error}
        </p>
      )}
      <div className="an__tfoot">
        <Button onClick={() => void t.save()}>Αποθήκευση</Button>
        <Button variant="outline" onClick={t.cancel}>
          Άκυρο
        </Button>
        {stored && (
          <>
            <Button
              variant="outline"
              aria-label="Μετακίνηση αριστερά"
              disabled={at <= 0}
              onClick={() => void t.move('left')}
            >
              ◂
            </Button>
            <Button
              variant="outline"
              aria-label="Μετακίνηση δεξιά"
              disabled={at >= order.length - 1}
              onClick={() => void t.move('right')}
            >
              ▸
            </Button>
            <Button variant="destructive" disabled={last} onClick={() => void t.remove()}>
              Σβήσε το πλακίδιο
            </Button>
            <Why text={last ? 'Κράτα τουλάχιστον ένα πλακίδιο' : null} />
          </>
        )}
      </div>
    </Card>
  );
}
