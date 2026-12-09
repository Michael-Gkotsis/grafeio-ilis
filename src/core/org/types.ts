// Types of the office levels (company < unit < brigade).
//
// Purpose: the shapes of `data/org.json`, an invitation and the meta of a package.
// Does NOT: read, write or check them (orgFile.ts), and holds no I/O.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: main and renderer share one definition of an office and of what two offices exchange.
// Covering test: test/levels-core.test.ts.

/** The level of an office. A higher office keeps copies of the states of the offices below it. */
export type OrgLevel = 'company' | 'unit' | 'brigade';

/** One office: a stable id (made once), its level and its name. */
export interface Office {
  id: string;
  level: OrgLevel;
  name: string;
}

/** An office below this one. `last` = its newest package: local 'YYYY-MM-DDTHH:MM:SS' and the file name of the copy. */
export type ChildOffice = Office & { last?: { at: string; file: string } };

/** The file `data/org.json`. `remindDays` 1..30 = after how many days without a package the office is late. */
export interface OrgFile {
  self: Office;
  parent?: Office;
  children: ChildOffice[];
  remindDays: number;
  folder?: string;
  /** The id the office above gave this office in its invitation (`self.id` never changes; see features/org/invite.ts). */
  inviteId?: string;
  /** The last package this office wrote for the office above: local 'YYYY-MM-DDTHH:MM:SS' and the id of that office. */
  sent?: { at: string; to: string };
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
}
