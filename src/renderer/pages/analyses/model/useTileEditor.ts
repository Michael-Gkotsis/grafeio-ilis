// The editor of a tile: the open draft and its actions (open, change, save, remove, move), each write ONE `setTile`.
//
// Purpose: `useTileEditor` keeps the draft of the editor and gives the actions; `write` is the one place that runs the command.
// Does NOT: compute what a tile shows (tileView.ts), ask the worker or hold the press panel (useTiles.ts).
// Owner layer: renderer/pages/analyses. Why: split from useTiles.ts to keep both hooks short.
// Covering test: test/analyses-tiles-screen.test.ts.
import { useState } from 'react';
import type { AnaDef, MeasureDef, TileDef } from '../../../../core/analytics/defs';
import { MEASURES } from '../../../../core/analytics/measureCat';
import { measureById } from '../../../../core/analytics/measureUse';
import { dropTile, nextTileId, putTile, shiftTile } from '../../../../core/analytics/tiles';
import { blankDraft, draftOf, draftTile, type TileDraft } from './tileDraft';

/** The open editor. */
export interface TileEditor {
  draft: TileDraft;
  /** The Greek refusal of the last «Αποθήκευση», or null. */
  error: string | null;
}
/** The tile of the row with its measure (what the editor needs of `TileItem`). */
export interface RowTile {
  tile: TileDef;
  def: MeasureDef;
  title: string;
}
/** What `useTileEditor()` gives. */
export interface EditorModel {
  editor: TileEditor | null;
  openNew: () => void;
  openEdit: (id: string) => void;
  change: (patch: Partial<TileDraft>) => void;
  cancel: () => void;
  save: () => Promise<void>;
  remove: () => Promise<void>;
  move: (dir: 'left' | 'right') => Promise<void>;
}

/** The editor for the row `items`; `write` runs `setTile` (nothing in a read-only scope); `onOpen` runs when the editor opens. */
export function useTileEditor(
  defs: readonly AnaDef[],
  items: RowTile[],
  write: (tiles: TileDef[], note: string) => Promise<void>,
  onOpen: () => void,
): EditorModel {
  const [editor, setEditor] = useState<TileEditor | null>(null);
  const defOf = (id: string): MeasureDef | undefined => measureById(id, defs) ?? MEASURES.find((x) => x.id === id);
  const idOf = (): string | null => editor?.draft.id ?? null;
  return {
    editor,
    openNew: () => {
      const first = items[0]?.def ?? MEASURES[0];
      onOpen();
      setEditor({ draft: blankDraft(first.id, first), error: null });
    },
    openEdit: (id) => {
      const it = items.find((i) => i.tile.id === id);
      if (!it) return;
      onOpen();
      setEditor({ draft: draftOf(it.tile, it.def), error: null });
    },
    change: (patch) =>
      setEditor((e) => {
        if (!e) return e;
        const next = { ...e.draft, ...patch };
        // a new measure starts with its own limit, if it has one
        if (patch.measure && patch.measure !== e.draft.measure && !patch.limitValue)
          next.limitValue = blankDraft(patch.measure, defOf(patch.measure)).limitValue;
        return { draft: next, error: null };
      }),
    cancel: () => setEditor(null),
    save: async () => {
      if (!editor) return;
      const d = editor.draft;
      const def = defOf(d.measure);
      if (!def) return setEditor({ ...editor, error: 'Διάλεξε μέγεθος.' });
      const old = items.find((i) => i.tile.id === d.id);
      const r = draftTile(d, def, d.id ?? nextTileId(defs), old?.tile.order ?? 0);
      if (!r.ok) return setEditor({ ...editor, error: r.error });
      await write(putTile(defs, r.tile), (d.id ? 'Πλακίδιο: ' : 'Νέο πλακίδιο: ') + (r.tile.title ?? def.name));
      setEditor(null);
    },
    remove: async () => {
      const id = idOf();
      const it = items.find((i) => i.tile.id === id);
      if (!id || !it) return;
      await write(dropTile(defs, id), 'Σβήστηκε πλακίδιο: ' + it.title);
      setEditor(null);
    },
    move: async (dir) => {
      const id = idOf();
      if (id) await write(shiftTile(defs, id, dir), 'Μετακίνηση πλακιδίου');
    },
  };
}
