// «Στείλε κοινές ρυθμίσεις…» (L3.5b): the choices of the dialog and the send, one office after the other.
//
// Purpose: `commonChoices` (the ticks with their words), `childChoices` (an office with no copy yet is off), `sendCommon` (one
//   `orgOrder` for each ticked office, in order, and the lines «✓ …» / «⚠ …: …»).
// Does NOT: merge anything (core/org/common.ts, on the office below) or write in a copy (main tries the order on it first).
// Owner layer: renderer/pages/exchange. Covering test: test/levels-orders-ui.test.ts.
import { commonOf, type CommonPart, type CommonPayload } from '../../../../core/org/common';
import type { Rules } from '../../../../core/model/dutyRules';
import type { Settings } from '../../../../core/model/settings';
import type { ChildOffice, OrgFile } from '../../../../core/org';
import type { Command } from '../../../../shared/commands';

/** One tick of the dialog. */
export interface PartChoice {
  part: CommonPart;
  label: string;
  note?: string;
}

/** The three ticks; «Αργίες» says how many own holidays the office has. */
export function commonChoices(settings: Pick<Settings, 'holidays'>): PartChoice[] {
  const n = Object.keys(settings.holidays ?? {}).length;
  return [
    {
      part: 'holidays',
      label: n ? `Αργίες (${n})` : 'Αργίες',
      ...(!n && { note: 'Δεν έχεις δικές σου αργίες· θα πάνε μόνο οι αργίες που αφαίρεσες.' }),
    },
    { part: 'lists', label: 'Λίστες (βαθμοί, ειδικότητες…)' },
    { part: 'rules', label: 'Κανόνες υπηρεσιών' },
  ];
}

/** An office below in the dialog: `off` = it cannot get an order yet (no copy), with the reason. */
export interface ChildChoice {
  id: string;
  name: string;
  off: boolean;
  why?: string;
}

/** The offices below; one with no package yet has no copy, so main cannot try the order on it. */
export const childChoices = (org: OrgFile): ChildChoice[] =>
  org.children.map((c: ChildOffice) => ({
    id: c.id,
    name: c.name || 'Γραφείο χωρίς όνομα',
    off: !c.last || !!c.noApp,
    ...((!c.last || c.noApp) && { why: c.noApp ? 'Δεν έχει εφαρμογή' : 'Δεν έχει στείλει ακόμα πακέτο' }),
  }));

/** The command that rides in the orders. */
export const commonCmd = (payload: CommonPayload, fromName: string): Command =>
  ({ t: 'takeCommon', ...(fromName && { fromName }), ...payload }) as unknown as Command;

/** The result of one office. */
export interface CommonLine {
  id: string;
  ok: boolean;
  text: string;
}

/** One `orgOrder` for each ticked office, one after the other (the copy of one office is opened at a time). */
export async function sendCommon(
  offices: readonly ChildChoice[],
  settings: Settings,
  rules: Rules,
  parts: readonly CommonPart[],
  fromName: string,
): Promise<CommonLine[]> {
  const cmd = commonCmd(commonOf(settings, rules, parts), fromName);
  const lines: CommonLine[] = [];
  for (const o of offices) {
    const r = await window.api.orgOrder(o.id, cmd);
    lines.push(
      r.ok ? { id: o.id, ok: true, text: '✓ ' + o.name } : { id: o.id, ok: false, text: `⚠ ${o.name}: ${r.error}` },
    );
  }
  return lines;
}
