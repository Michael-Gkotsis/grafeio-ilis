// The file name of the «Δυναμολόγιο» that a higher office makes for one office below (office levels, L2.4).
//
// Purpose: `eachWord` («λόχο», «μονάδα» or «γραφείο» by the level of the offices below), `rosterEachName` gives «ΔΥΝΑΜΟΛΟΓΙΟ 1ος ΛΟΧΟΣ 09-12-2026.xlsx»: the stem «ΔΥΝΑΜΟΛΟΓΙΟ», the name of the office
//   in capitals, then the date, written with the separator and the date format of the settings of the copy.
// Does NOT: make the book (main: `made('lists', …)`), read a copy or write a file.
// Owner layer: core/org (no fs, no Electron, no React).
// Why: one file for each office must not share a name, so the office name is part of the name. The own stem of the
//   `lists` file («Ονόματα αρχείων») is left out on purpose: it would give the same name to every office.
// @decision Michael 15/12: one file for each office, «ΔΥΝΑΜΟΛΟΓΙΟ <office>»; an ordinal keeps its lowercase ending.
// Covering test: test/levels-lists.test.ts.
import { fileName, safeName } from '../forms/fileNames';
import type { ISODate } from '../lib/dates';
import { upperOrd } from '../lib/text';
import type { Settings } from '../model/settings';
import type { ChildOffice } from './types';

/**
 * @param settings the settings of the copy of the office (its separator and date format)
 * @param office the name of the office as typed («1ος Λόχος»)
 * @param date the day of the Δυναμολόγιο
 * @returns the file name with the extension `.xlsx`
 */
export function rosterEachName(settings: Pick<Settings, 'fileNames'>, office: string, date: ISODate): string {
  const fn = settings.fileNames;
  const per = fn?.per?.lists;
  const plain = { ...fn, per: { ...fn?.per, lists: { ...per, name: undefined } } };
  const stem = safeName(('ΔΥΝΑΜΟΛΟΓΙΟ ' + upperOrd(office)).replace(/\s+/g, ' '));
  return fileName({ fileNames: plain }, 'lists', stem, date, 'xlsx');
}

/** «λόχο» when every office below is a company, «μονάδα» when every one is a unit, else «γραφείο» (also with no office): «ανά λόχο», «κάθε λόχο». */
export function eachWord(offices: Pick<ChildOffice, 'level'>[]): string {
  if (offices.length && offices.every((o) => o.level === 'company')) return 'λόχο';
  if (offices.length && offices.every((o) => o.level === 'unit')) return 'μονάδα';
  return 'γραφείο';
}
