// The editor of a tile: the draft the fields change, and the tile a draft becomes.
//
// Purpose: pure `blankDraft`, `draftOf` (a stored tile as a draft), `draftTile` (the draft as a `TileDef`, or the Greek
//   refusal), `COLOUR_CHOICES`, `UNDER_CHOICES`, `PRESS_CHOICES`, `limitNumber` (a typed limit: «20» or «20,5»).
// Does NOT: write the tile (useTiles.ts runs `setTile`) or draw the fields (ui/TileEditor.tsx).
// Owner layer: renderer/pages/analyses. Why: the rules of the editor (a limit is needed for the colour «Με όριο», the
//   side of the limit follows the measure, an empty title means «the name of the measure») are testable without a render.
//   «+ μόνο…» filters and «Φαίνεται στο» are not in this PR (they come after Michael answers).
// Covering test: test/analyses-tiles.test.ts.
import type { MeasureDef, TileColour, TileDef } from '../../../../core/analytics/defs';
import { limitSide } from './measureView';

/** What the fields of the editor hold. `id` null = a new tile. */
export interface TileDraft {
  id: string | null;
  measure: string;
  title: string;
  colour: TileColour;
  change: boolean;
  limit: boolean;
  spark: boolean;
  press: TileDef['press'];
  /** The typed limit (for the colour «Με όριο» and the line «όριο»). */
  limitValue: string;
}
/** The colours in the order of the editor. */
export const COLOUR_CHOICES: [TileColour, string][] = [
  ['dark', 'Σκούρο'],
  ['ok', 'Πράσινο'],
  ['warn', 'Πορτοκαλί'],
  ['bad', 'Κόκκινο'],
  ['white', 'Λευκό'],
];
/** The checkboxes «Κάτω από τον αριθμό». */
export const UNDER_CHOICES = [
  ['change', 'αλλαγή από χθες'],
  ['limit', 'όριο'],
  ['spark', 'μικρή γραμμή 30 ημερών'],
] as const;
/** The two choices of «Το πάτημα δείχνει». */
export const PRESS_CHOICES: [TileDef['press'], string][] = [
  ['people', 'Τα άτομα, χωρισμένα ανά λόγο'],
  ['measure', 'Τη σελίδα του μεγέθους'],
];

const num = (v: number): string => String(v).replace('.', ',');
/** A new tile of `measure`: dark, the change line, the page of the measure on a press. */
export const blankDraft = (measure: string, def?: MeasureDef): TileDraft => ({
  id: null,
  measure,
  title: '',
  colour: 'dark',
  change: true,
  limit: false,
  spark: false,
  press: 'measure',
  limitValue: def?.limit ? num(def.limit.value) : '',
});
/** The draft of a stored tile; `def` gives the limit when the tile has none. */
export const draftOf = (t: TileDef, def?: MeasureDef): TileDraft => ({
  id: t.id,
  measure: t.measure,
  title: t.title ?? '',
  colour: t.colour,
  change: t.under.includes('change'),
  limit: t.under.includes('limit'),
  spark: t.under.includes('spark'),
  press: t.press,
  limitValue: num((t.limit ?? def?.limit)?.value ?? NaN).replace('NaN', ''),
});
/** The number of a typed limit («20», «20,5», «20.5»); null for an empty or bad text. */
export function limitNumber(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

/**
 * The tile of a draft, or the Greek refusal. `order` is kept for a stored tile (a new one goes last: the row renumbers).
 * The limit is stored when it is typed and the colour or the line needs it; its side follows `good` of the measure.
 */
export function draftTile(
  d: TileDraft,
  def: MeasureDef,
  id: string,
  order: number,
): { ok: true; tile: TileDef } | { ok: false; error: string } {
  const needs = d.colour === 'limit' || d.limit;
  const value = limitNumber(d.limitValue);
  if (d.colour === 'limit' && value == null) return { ok: false, error: 'Γράψε το όριο για το χρώμα «Με όριο».' };
  if (d.colour !== 'limit' && d.limit && value == null && !def.limit)
    return { ok: false, error: 'Γράψε το όριο για να φαίνεται κάτω από τον αριθμό.' };
  const keep = needs && value != null ? { limit: { value, side: def.limit?.side ?? limitSide(def.good) } } : {};
  const title = d.title.trim();
  return {
    ok: true,
    tile: {
      id,
      kind: 'tile',
      measure: d.measure,
      ...(title ? { title } : {}),
      colour: d.colour,
      under: UNDER_CHOICES.filter(([k]) => d[k]).map(([k]) => k),
      press: d.press,
      where: ['analyses'],
      order,
      ...keep,
    },
  };
}
