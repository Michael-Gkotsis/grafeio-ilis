// Types of «Ονόματα αρχείων» (Ρυθμίσεις): own name, separator and date format of the files the app writes.
//
// Purpose: the `FileNames` setting type and its parts, so `Settings` can name it.
// Does NOT: build a file name (src/shared/fileNames.ts, moved into core after the port of main).
// Owner layer: core/model; types only.
// Why: @decision Michael 13/11. Without settings every file keeps exactly its old name.
// Covering tests: test/file-names.test.ts.

/** Date format of a file name. */
export type DateFmt = 'd-m-Y' | 'd-m-y' | 'd.m.Y' | 'd.m.y' | 'd Mon y' | 'd MON Y' | 'Y-m-d';
/** Separator between the name and the date. */
export type FileSep = ' ' | '-' | '.' | '_';
/** Every kind of file that has its own name setting. */
export type FileId =
  | 'froura'
  | 'frouraSpen'
  | 'hkai'
  | 'outs'
  | 'hd'
  | 'weapons'
  | 'roster'
  | 'lists'
  | 'cadre'
  | 'cadreLeave'
  | 'cadrePlan'
  | 'cadreDuty'
  | 'dutyCadre'
  | 'dutySoldiers'
  | 'monthCal'
  | 'unitSum'
  | 'personCard'
  | 'roomPlans'
  | 'weaponPlans'
  | 'campPlan'
  | 'assets'
  | 'vehicles'
  | 'imer'
  | 'check'
  | 'report';
/** The setting: one date format for all files, and an own name/separator/format per file. */
export interface FileNames {
  date?: DateFmt;
  per?: Partial<Record<FileId, { name?: string; sep?: FileSep; date?: DateFmt }>>;
}
