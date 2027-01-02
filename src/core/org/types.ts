// Types of the office levels (company < unit < brigade).
//
// Purpose: the shapes of `data/org.json`, an invitation and the meta of a package.
// Does NOT: read, write or check them (orgFile.ts), and holds no I/O.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: main and renderer share one definition of an office and of what two offices exchange.
// Covering test: test/levels-core.test.ts.
import type { ExtPayload } from './extTypes';
import type { DataPrint, OfficeCheck } from './printTypes';

/** The parts of «κοινές ρυθμίσεις» (core/org/common.ts `COMMON_PARTS`). */
export type CommonPart = 'holidays' | 'lists' | 'rules' | 'fields';

/** The level of an office. A higher office keeps copies of the states of the offices below it. */
export type OrgLevel = 'company' | 'unit' | 'brigade';

/** One office: a stable id (made once), its level and its name. */
export interface Office {
  id: string;
  level: OrgLevel;
  /**
   * L5.1, additive: the tier of the office (10 Φυλάκιο, 20 Διμοιρία, 30 Λόχος, 40 Μονάδα, 50 Ταξιαρχία, 60 Μεραρχία).
   * `level` stays one of the three old values (an older app refuses any other and would make a new office id), and the
   * tier is kept only when it is stored as that level (`levelOfTier`). Missing = the default tier of the level.
   */
  tier?: number;
  name: string;
}

/** A place in the change list of one office: the series (`base`) and the change number `n` (L2.6). */
export interface Seq {
  base: string;
  n: number;
}

/**
 * An office below this one. `last` = its newest package: local 'YYYY-MM-DDTHH:MM:SS' and the file name of the copy.
 * `seq` = the position of the copy we hold (L2.6, additive); `needFull` = a package could not be applied (another
 * series, a hole), so a full package is needed (L2.7: the answer to that office says it).
 */
export type ChildOffice = Office & {
  /** `rows` = the rows of a package of changes, `full` = a full package (L2.8, additive; the unit shows «23 αλλαγές» / «πλήρες πακέτο»). */
  last?: { at: string; file: string; rows?: number; full?: true; form?: true; list?: number };
  seq?: Seq;
  needFull?: true;
  /**
   * L6.3, additive: an office that has NO app. It sends only day numbers, from the Excel form the unit made for it (`last.form`);
   * it has no copy, no package, no answer and no orders. An older app ignores the mark and shows a child that never sent.
   */
  noApp?: true;
  /** L6.6, additive: the form made for this office with no app has the second sheet «ΣΤΡΑΤΙΩΤΕΣ» (the choice is remembered; missing = numbers only). `last.list` = the soldiers of the kept list. */
  list?: true;
  /** The last answer this office wrote down to this child (L2.8, additive): when, where, and what position it said. */
  answered?: AnsweredMark;
  /** L3.5a, additive: the ids of the orders this child did (its `ordersIn`, newest 300), read from its copy after each package. */
  ordersDone?: string[];
  /** L3.5b, additive: the orders this child's copy says failed (newest 50), with the Greek reason; read with `ordersDone`. */
  ordersBad?: { id: string; why: string }[];
  /**
   * L5.6, additive: the seats of the office above that belong to offices below THIS child (answers from above carry them, rows
   * with `o`); kept as they came, the whole list replaced by every answer, and passed down in the answer to this child.
   */
  extDown?: ExtPayload;
  /** Additive: the copy checked against the fingerprint of its last package (core/org/officeData.ts). */
  check?: OfficeCheck;
  /**
   * Additive: the common settings last sent to this child, by part: the order that carried it and the mark of a difference the
   * user left so (core/org/commonDiff.ts). Missing = nothing sent, nothing compared.
   * `keys` = the own fields ever sent (`fieldKey`), only for the part `fields`: the compare looks at these alone.
   */
  common?: Partial<Record<CommonPart, { order: string; left?: string; keys?: string[] }>>;
};

/**
 * L5.3, additive: an office two or more steps below this one. `up` = the id of its parent office, `via` = the id of the direct
 * child the package came through. `seq` / `last` / `needFull` are for its copy `data/orgs/<id>/ilh.db`, like a child's.
 */
export type BelowOffice = Office & {
  up: string;
  via: string;
  seq?: Seq;
  last?: { at: string; file: string; rows?: number; full?: true; form?: true; list?: number };
  needFull?: true;
  /**
   * L6.4, additive: an office with NO app, two or more steps down. Its numbers come inside the package of a direct child
   * (`PackMeta.sums`) and are kept in `data/orgs/<id>/sums.json`; `last.form` says so. It has no copy, no `seq` and no relay.
   */
  noApp?: true;
  check?: OfficeCheck;
};

/**
 * L5.3, additive: one office of the subtree a middle office names in its packages (`PackMeta.tree`). `up` = its parent (the sender for its children).
 * L6.4, additive: `noApp` = the office has no app (its numbers travel as sums, not as a copy).
 */
export type TreeOffice = Office & { up: string; noApp?: true };

/** What an office remembers of the last answer it wrote for a child: local time, place, the position said (`base`, `n`) and `needFull`. */
export interface AnsweredMark {
  at: string;
  place: 'folder' | 'usb' | 'file';
  base?: string;
  n?: number;
  needFull?: true;
  /** Written by an older app (the mark of the shared analyses of the old page): read, never written. */
  an?: string;
  /** The same for the saved views this answer carried; missing = none. */
  vw?: string;
  /** L4.4, additive: `extSig` of the unit seats this answer carried for this child; missing = none. */
  ext?: string;
}

/** The seven areas of the office that one desk owns (L3.1a). Every area has exactly one owner desk. */
export type DeskArea = 'people' | 'status' | 'hkai' | 'duty' | 'security' | 'assets' | 'forms';

/** One desk (γραφείο) of the SAME office: a stable id, its name and the areas it owns. The main desk has no `areas`: it owns the rest. */
export interface Desk {
  id: string;
  name: string;
  areas?: DeskArea[];
  /** Additive, not on the main desk: the block of soldier numbers of this desk (1..9), so two desks never give one number. */
  block?: number;
}

/** The file `data/org.json`. `remindDays` 1..30 = after how many days without a package the office is late. */
export interface OrgFile {
  self: Office;
  parent?: Office;
  children: ChildOffice[];
  remindDays: number;
  folder?: string;
  /** The id the office above gave this office in its invitation (`self.id` never changes; see features/org/invite.ts). */
  inviteId?: string;
  /**
   * The last package this office wrote for the office above: local 'YYYY-MM-DDTHH:MM:SS' and the id of that office.
   * `seq` = the journal position in that package, full or changes (L2.6, additive); `rows` / `full` = how many changes it had, or that it was a full package (L2.8, additive).
   */
  sent?: { at: string; to: string; seq?: Seq; rows?: number; full?: true; auto?: true };
  /** Additive: the app sends up by itself into the shared folder. Missing = off. */
  autoSend?: true;
  /** Additive: the header pictures sent up: the office, the journal series, picture id → position of the first package with it. */
  picsUp?: { to: string; base: string; n: Record<string, number> };
  /** The position of the last FULL package sent to the office above (L2.6, additive). */
  full?: Seq;
  /** The last position the office above confirmed (written by `takeAnswer`, core/org/answers.ts, L2.7). */
  acked?: Seq;
  /** L2.8, additive: the time ('YYYY-MM-DDTHH:MM:SS' of the answer) of the last answer from above that was read. */
  ackedAt?: string;
  /** L2.8, additive: the office above asked for a full package; kept until the next full package is sent. */
  askedFull?: true;
  /** L3.1a, additive: the desks of this office. Missing = one desk (the main desk), as before. */
  desks?: Desk[];
  /** L3.1a, additive: the desk of THIS PC. Missing = 'main'. An id that is not in `desks` is kept: it is never the main desk. */
  desk?: string;
  /**
   * L3.3b, additive, screen data only (never a position): for each other desk the time this PC last read its file (`in`), the time
   * it last wrote its own file (`out`) and whether that desk needs a full database (`full`).
   */
  deskSeen?: Record<string, DeskSeen>;
  /** L5.3, additive: the offices two or more steps below this one (their copies are kept like the children's). */
  below?: BelowOffice[];
  /**
   * L5.3, additive, at a middle office: for each office of its subtree what the office above last said (`ack`: a position, or
   * 'full' = it needs a full copy) and the newest position put in a package for it (`sent`, so a full item is not sent twice
   * before the office above answered).
   */
  relay?: Record<string, { ack?: Seq | 'full'; sent?: Seq }>;
  /** L5.3, additive: the office above answered at least once with `below`: only then packages carry relay items. */
  relayOn?: true;
  /**
   * L5.6, additive: the slot of each office of `below` (office id → number from 100). The duty state of a unit stores pids
   * `(slot + 1) * 1_000_000 + pid`, so a slot never changes and is never given again (core/org/slots.ts).
   */
  slots?: Record<string, number>;
}

/** What this PC last saw of one other desk. */
export interface DeskSeen {
  in?: string;
  out?: string;
  full?: true;
  old?: true;
  /** The data check (additive): the time of the file that showed the same data, or the areas that differ. */
  same?: string;
  differ?: string[];
  /** It differs even after a full database. */
  stuck?: true;
}

/** An invitation (higher office -> lower office). */
export interface Invite {
  v: 1;
  from: Office;
  to: Office;
}

/** The meta of a package. `at` = local 'YYYY-MM-DDTHH:MM:SS' (older: no seconds); `schema` = database `SCHEMA_VERSION` of the sender. */
export interface PackMeta {
  v: 1;
  from: Office;
  to: Office;
  at: string;
  schema: number;
  appVersion: string;
  /** `OrgFile.inviteId` of the sender, when it differs from `from.id`: the receiver rebinds its child with that id. */
  invite?: string;
  /**
   * L2.6, additive. A FULL package: `seq` = the position of the database it holds (`n` = `jnext - 1`). A package of
   * changes: `kind: 'changes'` and `seq` = the rows `from`..`to` of series `base`; its body has `rows` and no `db`,
   * and `desk` names the desk that wrote them. An older app reads a package of changes as «not a package» (no `db`);
   * the sender never gives one to an office that has not answered with the new app.
   */
  kind?: 'changes';
  seq?: Seq | ChangeSeq;
  desk?: string;
  /** The fingerprint of the sender's database at `seq` (core/org/dataPrint.ts, without `DESK_ONLY`). An older app ignores it. */
  print?: DataPrint;
  /** L5.3, additive: the offices below the sender (its children, and its own `below`). An older app ignores it. */
  tree?: TreeOffice[];
}

/** The rows `from`..`to` of the change list of series `base` (the `seq` of a package of changes). */
export interface ChangeSeq {
  base: string;
  from: number;
  to: number;
}
