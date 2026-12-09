// The rules and words of the office switch: what a child office shows, what the guard lets through, the banner words.
//
// Purpose: pure functions and tables for `ScopeProvider`, `officeGuard`, `ScopeSwitch` and `ScopeBanner`: `scopeHide`
//   (the screens a child office hides), `GUARD` (one decision per `window.api` method), `guardAnswer` (what a blocked call
//   answers), `freshWord`, `switchLabel`, `bannerText`, `missingText`, `accusative`.
// Does NOT: call the api, read the clock or draw anything (the files above do).
// Owner layer: renderer/app. Why: the decisions must be testable without a render, and a new method of `Api` must not
//   pass the guard by accident: `GUARD` is a `Record<keyof Api, …>`, so a method with no decision does not compile.
// Covering test: test/levels-scope.test.ts.
import { dm } from '../../core/lib/dates';
import type { ChildOffice, OrgFile } from '../../core/org';
import { freshness } from '../../core/org';
import type { Api } from '../../shared/api';
import type { ISODate } from '../../shared/dates';
import { HIDE_V2, SCOPE_HIDE, SCREEN_TABLE } from '../shared/lib/shown';

/** The scope of the screens: the office itself. A child office is its id. */
export const OWN = 'own';

/** The one sentence a blocked change or paper answers with (Phase 1: a child office is only looked at). */
export const READ_ONLY = 'Στη Φάση 1 ο λόχος φαίνεται μόνο. Οι αλλαγές από τη Μονάδα έρχονται σε επόμενη έκδοση.';

/** The screens that read the state in the renderer (numbers, not the paper). The others are hidden in a child scope. */
export const SCOPE_SCREENS: readonly string[] = ['home', 'strength', 'people', 'cadre', 'records', 'hkai'];

/** The `settings.hide` the screens read in a child scope: every other screen, also the always-shown ones. Never saved. */
export const scopeHide = (): string[] => [
  HIDE_V2,
  ...SCREEN_TABLE.map((s) => s[0])
    .filter((v) => !SCOPE_SCREENS.includes(v))
    .map((v) => SCOPE_HIDE + v),
];

/**
 * What the guard does with one `window.api` method while a child office is shown.
 * `pass` = reaches main (cannot read or write the own office's data); the others answer in the shape the method returns:
 * `fail` `{ ok: false, error }`, `void`, `null` (a closed dialog), `list` `[]`, `record` `{}`, `text` `''`,
 * `keys` `{ keys: [], base: {} }`, `sources` `{ sources: [], forms: [] }`, `unsub` (an event method: nothing is sent).
 */
export type GuardKind = 'pass' | 'fail' | 'void' | 'null' | 'list' | 'record' | 'text' | 'keys' | 'sources' | 'unsub';

const kinds = (kind: GuardKind, names: string): [string, GuardKind][] =>
  names.split(' ').map((n): [string, GuardKind] => [n, kind]);

/** One decision per method of `Api`; see the header of `officeGuard.ts` for the reasons. */
export const GUARD = Object.fromEntries([
  // reads the org file or the copies of the offices below (never the own data), the program update (no office data)
  ...kinds('pass', 'orgRead orgMirror orgRows onBusy onUpdate updInfo updCheck updAuto updStart updCancel updSeen'),
  ...kinds('pass', 'updSkip updRestart updFile updRollback updOpenReleases'),
  ...kinds('void', 'openFolder openPath essoOpen repOpenTpl restoreSeen setGpu'),
  ...kinds('null', 'chooseOutputDir formDir essoDir repPickFile readImage'),
  ...kinds('list', 'listBackups repHist'),
  ...kinds('record', 'repTimes repFiles repLast'),
  ...kinds('text', 'dirOpen'),
  ...kinds('keys', 'srcKeys'),
  ...kinds('sources', 'srcStatus'),
  ...kinds('unsub', 'onSources'),
  ...kinds('fail', 'boot run undo sync dayCheck exportFile exportLists exportHd pickHdTpl exportImer exportRoster'),
  ...kinds('fail', 'exportWeapons exportCadre exportCadreLeave exportCadrePlan exportCadreDuty exportMonthCal'),
  ...kinds('fail', 'exportAssets exportVehicles pickImage pickRoster applyRoster backup dirChoose dirReset'),
  ...kinds('fail', 'restoreBackup restorePlan diag usbCopy importBackup orgSet orgPickFolder orgInvite'),
  ...kinds('fail', 'orgOpenInvite orgSend orgTake orgMerged srcPick srcRead wpnPick srcSave srcImport srcApply'),
  ...kinds('fail', 'srcPeople srcPlan srcWrite srcNewFile formPick formInfo formSave tplModel tplTry tplSave'),
  ...kinds('fail', 'tplRestore listModel listTry mapModel mapTry mapSave mapCopy printFile essoInfo essoRoster'),
  ...kinds('fail', 'essoStart essoPick essoRestore repUpload repInspect repBuild repPreview layoutPreview'),
  ...kinds('fail', 'formPreview repRun'),
]) as Record<keyof Api, GuardKind>;

/** What a blocked call resolves to (`unsub` is handled by the guard: an event method returns a function). */
export function guardAnswer(kind: GuardKind, sentence: string = READ_ONLY): unknown {
  if (kind === 'fail') return { ok: false, error: sentence };
  if (kind === 'list') return [];
  if (kind === 'record') return {};
  if (kind === 'text') return '';
  if (kind === 'keys') return { keys: [], base: {} };
  if (kind === 'sources') return { sources: [], forms: [] };
  return kind === 'null' ? null : undefined;
}

/** «2ος Λόχος» -> «2ο Λόχο» (the name after «τον»). */
export const accusative = (name: string): string => name.replace(/ος(?=\s|$)/g, 'ο');

const hm = (at: string) => at.slice(11, 16);

/** The banner under the top bar. `last` = the time of the newest package of the office. */
export function bannerText(office: ChildOffice): string {
  const when = office.last ? ' με στοιχεία της ' + dm(office.last.at.slice(0, 10)) + ' ' + hm(office.last.at) : '';
  return 'Βλέπεις τον ' + accusative(office.name) + when + '. Ό,τι βλέπεις εδώ δεν αλλάζει.';
}

/** The notice when no package of the office came yet. */
export const missingText = (office: ChildOffice): string =>
  'Δεν έχει έρθει ακόμα πακέτο από τον ' + accusative(office.name) + '.';

/** The word at the right of an office in the switch: ✓ on time, ⚠ late, or that it never sent. */
export function freshWord(office: ChildOffice, today: ISODate, remindDays: number): string {
  if (!office.last) return 'Δεν έχει στείλει';
  return (freshness(office.last.at, today, remindDays).ok ? '✓ ' : '⚠ ') + dm(office.last.at.slice(0, 10));
}

const SELF_WORD = { company: 'Ο λόχος', unit: 'Η Μονάδα', brigade: 'Η Ταξιαρχία' } as const;

/** The button of the switch: «Η Μονάδα μόνη της» for the own office, else the name of the office shown. */
export const switchLabel = (org: OrgFile, shown: ChildOffice | null): string =>
  shown ? shown.name : SELF_WORD[org.self.level] + ' μόνη της';

/** The row of the own office in the list. */
export const ownRowLabel = (org: OrgFile): string => (org.self.name || SELF_WORD[org.self.level]) + ' (εδώ)';

/** The switch is drawn only for an office that has offices below it. */
export const hasChildren = (org: OrgFile | null): boolean => !!org && org.children.length > 0;
