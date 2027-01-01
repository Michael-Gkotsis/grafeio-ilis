// The notice «Τα στοιχεία των στρατιωτών τα αλλάζει το 1ο Γραφείο.» above a screen of an area this PC does not own (L3.2).
//
// Purpose: `DeskNote` draws one `NextStep` (tone info) from `deskNote` (shared/model/deskNote.ts), or nothing.
// Does NOT: disable a button or hide a screen: the refusal of the command in main is the safety.
// Owner layer: renderer/app. Why: kept out of Shell.tsx (function-size limit); `ScreenSlot` draws it for every screen once.
// Covering test: test/levels-desk-map.test.ts.
import { NextStep } from '../shared/ui';
import { useNav, useOrg } from '../shared/model';
import { deskNote } from '../shared/model/deskNote';
import type { ScreenId } from './screenId';

/** The read-only notice of the screen `view`; null when this desk owns what the screen shows, or the office has one desk. */
export function DeskNote({ view }: { view: ScreenId }) {
  const { org } = useOrg();
  const { params } = useNav();
  const text = deskNote(org, view, params.tab);
  return text ? <NextStep tone="info" title={text} className="desk-note" /> : null;
}
