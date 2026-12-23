// The shapes of the «Ατομική καρτέλα» (personal card): who, which days, what is ticked, and the paper as plain data.
//
// Purpose: the types that the window (stage 2), the pure builders of this folder and the workbook writer share.
// Does NOT: read the state or draw anything.
// Owner layer: core/card (pure: no fs, no Electron, no React).
// Why: main only draws `CardDoc`; every word and number of the paper is decided here.
// Covering test: test/person-card-core.test.ts.
import type { ISODate } from '../lib/dates';

/** The person of the card: a soldier (`id`) or a cadre member (`id`). */
export type CardWho = { k: 'p'; id: number } | { k: 'c'; id: string };

/** The days the lists of the card cover; both ends of a span are included. `year` = 1 Jan..31 Dec of the day. */
export type CardRange = { k: 'all' } | { k: 'year' } | { k: 'span'; from: ISODate; to: ISODate };

/**
 * What the user ticked. `items` = ids (`section.item`) of the ordinary rows; `private` = ids of the private rows (they
 * are written only from this list); `closed` = ids of sections or rows whose function is closed.
 */
export interface CardPick {
  range: CardRange;
  items: string[];
  private: string[];
  closed?: string[];
}

/** How the card goes out: a new Excel file, a PDF, or the print window. */
export type CardHow = 'xlsx' | 'pdf' | 'print';

/** One column of a table: `span` = its width in 48ths of the page, `align` = 'l' (left) or 'c' (centre). */
export interface CardCol {
  head: string;
  span: number;
  align: 'l' | 'c';
}

/** One block of the paper, top to bottom. All texts are ready for the paper (capitals, dd/mm/yyyy). */
export type CardBlock =
  | { t: 'sec'; title: string; right?: string }
  | { t: 'kv'; pairs: [string, string][] }
  | { t: 'wide'; label: string; text: string }
  | { t: 'table'; cols: CardCol[]; rows: (string | number)[][]; totalRow?: (string | number)[] }
  | { t: 'none'; text: string };

/** The paper as plain data. `person` = «ΕΠΩΝΥΜΟ ΟΝΟΜΑ» for the file name; `signed` = the signatures are ticked. */
export interface CardDoc {
  title: string;
  name: string;
  sub: string;
  person: string;
  blocks: CardBlock[];
  signed: boolean;
}

/** One ordinary row of the window: `on` = ticked at the start; `count` = how many lines it holds, when it is a list. */
export interface CardItem {
  id: string;
  label: string;
  on: boolean;
  count?: number;
}

/**
 * One private row: `empty` = there is nothing to write (the row stays in the list, marked empty); `count` = how many
 * lines it holds, when it is a list.
 */
export interface CardPrivate {
  id: string;
  label: string;
  empty: boolean;
  count?: number;
}

/** One section of the window. */
export interface CardMenuSection {
  id: string;
  label: string;
  items: CardItem[];
  private: CardPrivate[];
}

/** The window: the sections in paper order. */
export interface CardMenu {
  sections: CardMenuSection[];
}

/** One section as its builder gives it: the rows of the window and the blocks of the paper for the ticked ids. */
export interface SectionDef extends CardMenuSection {
  blocks: (has: (id: string) => boolean) => CardBlock[];
}
