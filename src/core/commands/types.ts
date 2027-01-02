// The types of the commands: the `Command` union, `Ctx`, `Result` and the handler types.
//
// Purpose: Every user action as a data type (`Command`), the context a command runs with (`Ctx`), what it returns
//   (`Result`: the new state, the history text and the Excel files to refresh), `NewPerson`, `WeaponChange`, and the
//   handler types (`SeatMap`, `CommandOf`, `Handler`).
// Does NOT: contain any logic or runtime code; it is types only.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: One place for the contract of the commands, so the handlers, `run`, `apply` and the IPC layer share one
//   definition. The union is frozen: the undo patches and the IPC messages use these shapes (`t` values are never
//   renamed).
// Covering tests: test/golden-outputs.test.ts, test/rules.test.ts (type-checked through `npm run typecheck`).
import type { ImportRow } from '../model/importRow';
import type { seatMap } from '../duty/indexes';
import type { HdDoc } from '../model/documents';
import type { ISODate } from '../lib/dates';
import type { Status, TypeKey } from '../model/status';
import type { CapKey, DayPlan, Rules } from '../model/dutyRules';
import type { Person } from '../model/person';
import type { BlockDef, DutyKind, Phase } from '../model/duty';
import type { AppState, Baseline } from '../model/state';
import type { Asset, AssetHolder } from '../model/assets';
import type { Cadre, CadreAbs, CadreDuty, CadreDutyPerson, CadreGrant } from '../model/cadreRecord';
import type { NotePatch, PersonRequest, WeaponMove } from '../model/records';
import type { HkaiManual } from '../model/hkaiSettings';
import type { SettingsCmd } from './settingsCmds';
import type { DutyCell } from '../excel-in/dutyCheckIn';
import type { AbsNew } from '../excel-in/cadreAbsRead';
import type { CadreNew } from '../excel-in/cadreRead';
import type { BlockCmd } from './blockCmds';
import type { MeasureCmd, SaveCadreIn, SetCadreDutiesCmd, SetCadreGroupCmd, SetCadreMemberCmd, SetCadreRankRowCmd, SetRankSideCmd } from './cadreDutyCmds';
import type { StatusCmd } from '../duty/planChange';
import type { HkRowDef } from '../model/lists';
import type { HkColInput, HkInfoInput } from '../people/hkCols';
import type { TplProfile } from '../model/tplStore';
import type { TplCreate } from '../excel-in/tplMap';
import type { CellMap } from '../excel-in/cellMap';
import type { WeaponApply } from '../excel-in/weaponUnitPlan';
import type { SwapCell } from '../duty/swapDuties';
/**
 * Every user action, as data. `t` is the type; the other fields are its arguments. Frozen: the IPC messages and the
 * undo history use these shapes, so a `t` is never renamed.
 * @see src/core/commands/handlers/index.ts (the function that runs each type)
 */
export type Command =
  | { t: 'declare'; cmd: StatusCmd }
  // many medicals together for the same people, with the same dates (Michael, 18/10): each on its own line, one undo
  | { t: 'declareMany'; cmds: StatusCmd[] }
  // wk: «ΔΝ ΣΚ» on Saturday (ΔΝ and out on Sunday); notes: remarks of the day («ΔΝ (ΙΑΤΡΟΣ ΣΤΕΠ)»), empty = removes
  | {
      t: 'outs';
      date: ISODate;
      changes: { pid: number; from: TypeKey | null; to: TypeKey | null; wk?: boolean }[];
      notes?: { pid: number; note: string }[];
      force?: boolean;
      // «Αυτόματοι εξοδούχοι» (core/outs/autoOut.ts): «Μένει» (to null) for whoever would go out by himself, «Έξοδος» (to OUT) for whoever stayed
      auto?: true;
    }
  | { t: 'endStatus'; id: string }
  | { t: 'saveCadre'; cadre: SaveCadreIn; own?: import('./ownFieldCmds').OwnNew } // `own` counts for a new member only
  | { t: 'deleteCadre'; id: string }
  | { t: 'deletePerson'; pid: number } // «Διαγραφή…» of a soldier (core/people/personDelete.ts): not «Εκτός δύναμης»
  | { t: 'orderCadre'; ids: string[] } // the order of the cadre, all ids in the new order
  // id: change · replace: cuts those that fall on the same days
  | { t: 'addCadreAbs'; abs: Omit<CadreAbs, 'id'> & { id?: string }; replace?: boolean; free?: boolean }
  | { t: 'deleteCadreAbs'; id: string }
  // Cadre leave (core/cadre/balance.ts): extra days, balance from last year, opening exemptions; id: change
  | { t: 'saveCadreGrant'; grant: Omit<CadreGrant, 'id'> & { id?: string } }
  | { t: 'deleteCadreGrant'; id: string }
  // Leave plan (core/cadre/plan.ts): «Δεν θέλει υπηρεσία» (NOT a status), and clearing statuses and those in a range
  | { t: 'setCadreNoDuty'; cid: string; from: ISODate; to: ISODate; note?: string }
  | { t: 'deleteCadreNoDuty'; id: string }
  | { t: 'clearCadrePlan'; cid: string; from: ISODate; to: ISODate }
  // Duties of the cadre (core/cadre/duty*.ts): one (with id: a change), many at once (auto-fill: adds and deletes), options per member (null: clear)
  | { t: 'saveCadreDuty'; duty: Omit<CadreDuty, 'id'> & { id?: string } }
  | { t: 'deleteCadreDuty'; id: string }
  | SetCadreDutiesCmd
  | { t: 'setCadreDutyOf'; cid: string; person: CadreDutyPerson | null }
  | SetCadreGroupCmd
  | SetCadreMemberCmd
  // Register of weapons and material (core/assets): id = a real record, or base = the virtual row (from the people list) that becomes a record with the first change
  | {
      t: 'saveAsset';
      asset: Omit<Asset, 'id'> & { id?: string };
      date: ISODate;
      /** The type written in the form («+ Νέος τύπος…») also joins the types of the category. */
      addType?: boolean;
      /** From the form «Αλλαγή»: the type, rack and seat of a main weapon are written in the people list too. */
      syncPrimary?: boolean;
    }
  | {
      t: 'assetBulk';
      items: { id: string; base?: Asset }[];
      op:
        | { k: 'holder'; holder: AssetHolder | null }
        | { k: 'maint'; note?: string }
        | { k: 'state'; state: 'ok' | 'repair' | 'writeoff' | 'immobile'; why?: string };
      date: ISODate;
    }
  | { t: 'assetMaint'; id: string; base?: Asset; date: ISODate; note?: string; km?: number }
  | {
      t: 'assetState';
      id: string;
      base?: Asset;
      state: 'ok' | 'repair' | 'writeoff' | 'immobile';
      why?: string;
      date: ISODate;
    }
  // Vehicles (core/assets/vehicles.ts): fuel (litres + km), kilometres, driver
  | { t: 'assetFuel'; id: string; base?: Asset; date: ISODate; litres: number; km?: number }
  | { t: 'assetKm'; id: string; base?: Asset; date: ISODate; km: number }
  | { t: 'assetDriver'; id: string; base?: Asset; date: ISODate; driver: Asset['driver'] | null }
  | { t: 'assetHolder'; id: string; base?: Asset; holder: AssetHolder | null; date: ISODate }
  | { t: 'assetGone'; id: string; base?: Asset; why?: string; date: ISODate }
  | { t: 'deleteAsset'; id: string }
  // Settings of the register: renames a type of a category; it changes the type of every record (and main weapon) that has it, one undo
  | { t: 'renameAssetType'; cat: string; from: string; to: string }
  // The weapons file of another unit (core/excel-in/weaponUnit*.ts): main weapon into the people list and new records of the register, only what does not exist yet
  | { t: 'importWeapons'; apply: WeaponApply; source: string; date: ISODate }
  // From their own Excel (3/11): new cadre and changes of data (with the same rules as the card), and statuses
  | { t: 'importCadres'; adds: (CadreNew & { own?: Record<string, string> })[]; updates: { id: string; patch: Partial<Cadre>; own?: Record<string, string> }[]; source: string; rankRows?: Record<string, string> }
  | { t: 'importCadreAbs'; adds: AbsNew[]; updates: { id: string; note: string }[]; deletes: string[]; source: string }
  | { t: 'setPunInfo'; id: string; by: string; reason: string; on: ISODate }
  // dest: leaves only; missing = unchanged, empty = removed
  | { t: 'setTimes'; id: string; fromTime: string; toTime: string; dest?: string; preFrom?: ISODate }
  | { t: 'addRequest'; req: Omit<PersonRequest, 'id'> }
  | { t: 'updateRequest'; req: PersonRequest }
  | { t: 'deleteRequest'; id: string }
  // leave request: ok = approved (becomes a leave), false = rejected, null = undo of the decision
  // top: the new leave shows in the grids where it overlaps another
  | { t: 'decideRequest'; id: string; ok: boolean | null; top?: boolean; fromTime?: string; free?: number } // fromTime: PR 2.19 (Q1) the departure hour asked at the approval; free = `Status.free`
  // «Έγκριση επιλεγμένων» (PR 2.6): many requests approved in ONE command = one undo; `top` as in `decideRequest`
  | { t: 'approveMany'; ids: string[]; top?: boolean; fromTime?: string; free?: Record<string, number> } // free: by request id
  // leave overlap: this leave shows in the grids (top = 1 + the highest top of the person)
  | { t: 'setLeaveTop'; id: string }
  | { t: 'deleteStatus'; id: string }
  // notes of the office (shared/notes.ts): who without pids/cids = general; one note is tied to many people; rem '' =
  // no reminder
  | { t: 'addNote'; note: { text: string; pids?: number[]; cids?: string[]; rem?: ISODate; remAt?: string; star?: boolean } }
  | { t: 'editNote'; id: string; patch: NotePatch }
  | { t: 'doneNote'; id: string; done: boolean }
  | { t: 'deleteNote'; id: string }
  | import('./proposalCmds').ProposalCmd | import('./orderCmds').OrderCmd | import('./arriveCmd').ArriveCmd | import('./ownFieldCmds').OwnFieldCmd | import('./wishCmds').WishCmd | import('./newRankCmds').RankCmd | import('./viewCmds').ViewCmd | import('./clashCmds').ClashCmd | import('./roomPlanCmds').RoomPlanCmd | import('./roomPlaceCmds').RoomPlaceCmd | import('./weaponPlanCmds').WeaponPlanCmd // L3.4, L3.5a, L3.7, L3.8, ranks of 2027, saved views, κατόψεις
  // correction of a medical/penalty entered wrongly: the old one goes and the declaration is made again (same checks),
  // one undo
  // `word`: what the history says in place of «Διόρθωση» (PR 2.5, P-137: «Παράταση» for a leave that goes on)
  | { t: 'replaceStatus'; id: string; cmds: StatusCmd[]; word?: string }
  // Leave (regular, honorary, sick): cancel = all of it goes (he did not leave, or it was entered wrongly); end = he
  // came back earlier, on the day and time you say
  | { t: 'cancelLeave'; id: string }
  | import('./leaveCmds').EndLeaveCmd
  | { t: 'approvePun'; id: string }
  // cid: cadre member (gets a pid when he first enters a post); toEnd: «Ως το τέλος της περιόδου» («Ίδια άτομα», main #435)
  | {
      t: 'assign';
      date: ISODate;
      k: string;
      pid: number | null;
      force?: string;
      move?: string;
      cid?: string;
      toEnd?: boolean;
      dropOut?: boolean; // PR 2.19 (P-156): the man has an exit that day; it goes away in the SAME command (one undo)
    }
  // rooms: only these rooms, only for this fill (Michael, 13/11)
  | { t: 'autofill'; date: ISODate; rooms?: number[] }
  | { t: 'clearDay'; date: ISODate }
  | { t: 'setRules'; rules: Rules; text: string; weights?: Record<string, number> } // weights: first version id → BlockDef.weight
  // v: off = does not do it (sergeant), on = explicitly does it (even against Σ.Ι./post), clear = whatever Σ.Ι. and
  // post say
  | { t: 'setCap'; pid: number; key: CapKey; v: 'off' | 'on' | 'clear' }
  | { t: 'setOffDays'; pid: number; days: number[] }
  // one-off exemption from duties from–to (id: change an existing one); delSkip: delete
  | { t: 'setSkip'; pid: number; id?: string; from: ISODate; to: ISODate; why?: string }
  // «Χωρίς υπηρεσία ως…» (PR 2.4): many soldiers, from today to `to`, all duties or only the armed seats (`armed`), one undo
  // «Βάλ' τους σε θάλαμο…» (PR 2.29): many soldiers get one room (null = none), one undo
  | { t: 'moveRoom'; pids: number[]; room: number | null }
  | { t: 'skipMany'; pids: number[]; to: ISODate; armed?: boolean; why?: string }
  | { t: 'setServe'; pids: number[]; serve: NonNullable<Person['serve']> } // many soldiers, one undo
  | { t: 'delSkip'; pid: number; id: string }
  // «Ημερολόγιο μήνα» (core/cadre/monthCal.ts): Έξοδος/ΔΝ (as the Εξοδούχοι: the command outs per day), exception from
  // duties, or delete of both, for a span, with ONE undo. free: takes the soldier out of the seats he holds in the span
  // (the seat stays empty); without free and with a duty the command fails
  | {
      t: 'calMark';
      pid: number;
      from: ISODate;
      to: ISODate;
      kind: 'OUT' | 'DN' | 'skip' | 'clear' | 'STAY';
      why?: string;
      free?: boolean;
    }
  // shortcuts of the card (e.g. «Όχι ΣΚ», «Μόνο μαγειρεία»): same data as the checkboxes, one undo. off: kinds he does
  // not do (from the sergeant); on: kinds he does again (the sergeant's exception goes); reset: without any exception
  // of the sergeant
  | {
      t: 'setDutyProfile';
      pid: number;
      off?: DutyKind[];
      on?: DutyKind[];
      days?: number[];
      reset?: boolean;
      text: string;
    }
  | SettingsCmd
  // ΗΚΑΙ rows you added: the cadre with a rank that a row collects go to it (and leave when it is deleted); then «Ευεργετικά Μέτρα» (PA.4)
  | SetCadreRankRowCmd | SetRankSideCmd | MeasureCmd
  | { t: 'setHkRows'; rows: HkRowDef[]; names?: Record<string, string>; text: string }
  // the unit's own ΗΚΑΙ columns (people/hkCols.ts): the whole list; no key = new, whatever is missing is deleted (and what used it goes back to the default)
  | { t: 'setHkCols'; cols: HkColInput[]; info?: HkInfoInput[]; heads?: Record<string, string> }
  // the profile of the unit's own file (settings.tplProfiles, replaces the same id) and what the user made with «Δημιουργία»: a new ΗΚΑΙ row (lists.hkRows), a new leave kind with its column (lists.leaveKinds). One undo.
  | { t: 'adaptTpl'; profile: TplProfile; create?: TplCreate[]; text: string }
  // template map (core/excel-in/cellMap.ts): the map of a form of another unit (settings.cellMaps, replaces the same id); dropCellMap deletes it
  | { t: 'setCellMap'; map: CellMap; drop?: string[]; also?: CellMap[]; text: string }
  | { t: 'dropCellMap'; id: string; text: string }
  | { t: 'printed'; date: ISODate; at: string; files: string[]; dir?: string } // dir: the folder the file went to (P-172 a)
  // held: what the linked file held at the last sync, by person (own fields only)
  | { t: 'importPeople'; rows: ImportRow[]; source: string; deactivateMissing: boolean; held?: Record<number, Record<string, string>> }
  | { t: 'updatePerson'; person: Person }
  // rename a specialty in the list, on the soldiers and the cadre, in the form filters and in the saved lists
  | { t: 'renameEid'; from: string; to: string }
  // rename a «Λόχος / Ίλη» in the list and in the soldiers (unit mode)
  | { t: 'renameSub'; from: string; to: string }
  | { t: 'addPerson'; person: NewPerson; own?: import('./ownFieldCmds').OwnNew }
  | { t: 'addPeople'; people: (NewPerson & { own?: import('./ownFieldCmds').OwnNew })[] }
  | { t: 'setBaseline'; pid: number; baseline: Baseline }
  | { t: 'setBaselines'; baselines: Record<number, Baseline> }
  // duties of the month by hand (Michael, 27/11): n = the TOTAL of the month per fairness key; the rows sent replace the old rows of the month
  | { t: 'setDutyHand'; ym: string; rows: Record<number, { n: Record<string, number>; hol?: number }> }
  | { t: 'removeDutyLog'; date: ISODate; pid: number; kind: DutyKind }
  | { t: 'setHkaiManual'; date: ISODate; manual: HkaiManual }
  | { t: 'setHkaiLv'; date: ISODate; on: boolean }
  | { t: 'freezeHkaiLv'; date: ISODate; on: boolean }
  | { t: 'setPhase'; phase: Phase }
  | { t: 'addPhase'; name: string; from: Phase }
  | { t: 'renamePhase'; id: Phase; name: string }
  | { t: 'delPhase'; id: Phase }
  | BlockCmd
  // «Νέα έκδοση από…» (Michael 1/12): a copy with its own settings from the day `from`; the old one ends the day before (BlockDef.of)
  | { t: 'blockVersion'; phase: Phase; id: string; from: ISODate }
  | {
      t: 'setBlock';
      phase: Phase;
      id: string;
      patch: Partial<Pick<BlockDef, 'armed' | 'hidden' | 'armWeapon' | 'keep'>>;
    }
  // Delete a duty (Michael 1/12): it stays hidden in the data (BlockDef.gone) so past duties keep their code; k = the Λ/Υ or Δ/Υ alone
  | { t: 'delBlock'; phase: Phase; id: string; k?: 'ly' | 'dy'; rows?: 'drop' }
  | { t: 'restoreBlock'; phase: Phase; id: string; k?: 'ly' | 'dy' }
  // inactive/active Λ/Υ or Δ/Υ (each one alone, PostDef.hidden)
  | { t: 'setLyPost'; phase: Phase; k: 'ly' | 'dy'; hidden: boolean }
  // «Κρύψε» ΣΒΕΝ/ΣΠΕΝ from the lists (settings.phasesOff): they stay as the base of the own forms
  | { t: 'hidePhase'; id: 'sven' | 'spen'; hide: boolean }
  | { t: 'autofillRange'; dates: ISODate[]; rooms?: number[] }
  // «Πρότεινε για τις κενές» of «Επόμενη ομάδα» (main #526): date = the 1st day of the next period
  | { t: 'stayNext'; date: ISODate; block: string; replace?: boolean }
  // «Ξαναγέμισε αυτές» of the seats that break a rule: only these seats are emptied and filled again, one undo (today and later)
  | { t: 'refillBroken'; seats: { date: ISODate; k: string }[] }
  | { t: 'fillMonth'; days: { date: ISODate; seats: Record<string, number> }[]; cadreList?: Cadre[]; warn?: string[] }
  // «Ημερολόγιο μήνα» (main #438): the same soldier in the same seat on many days, one undo
  | { t: 'assignDays'; pid: number; k: string; dates: ISODate[]; force?: string }
  | { t: 'swapPosts'; date: ISODate; a: string; b: string; force?: string }
  // «Ανταλλαγή υπηρεσιών» (main #436, Michael 1/12): two cells {pid, date, k?} (k = the seat; without k = empty cell). Two
  // duties (same or another day) exchange; a duty + an empty cell of the SAME day passes to the other.
  // force = the reason when a rule breaks (as swapPosts); unlock = a past day was unlocked (as in the Θέσεις)
  | { t: 'swapDuties'; a: SwapCell; b: SwapCell; force?: string; unlock?: boolean }
  | {
      t: 'importRecords';
      adds: Omit<Status, 'id'>[];
      updates: { id: string; patch: Partial<Status> }[];
      deletes?: string[];
      source: string;
      what: string;
    }
  | {
      t: 'setPeopleFields';
      changes: { pid: number; patch: Partial<Pick<Person, 'post' | 'active' | 'notes'>> }[];
      source: string;
      what: string;
    }
  | { t: 'importCaps'; changes: { pid: number; kind: CapKey; reason: string | null }[]; source: string }
  | { t: 'importDuties'; days: Record<ISODate, DutyCell[]>; source: string; sheets?: string[]; skipped?: { name: string; why: 'layout' | 'same' | 'year'; year?: string }[] } // sheets, skipped: PR 2.20b, only for the text of the result
  | { t: 'expire' }
  // Strength moves (unit mode): leaves (why: Μετάθεση, Απόσπαση, Απόλυση…) or re-enters the strength on day `on` (may be
  // in the future); back = when he returns
  | { t: 'addMove'; pid: number; dir: 'out' | 'in'; why?: string; where?: string; on: ISODate; back?: ISODate; more?: true }
  | { t: 'cancelMove'; pid: number; id: string }
  // Discharge of an ΕΣΣΟ: those of `pids` (of ΕΣΣΟ `esso`) leave together on day `on` with reason ΑΠΟΛΥΣΗ, one undo
  | { t: 'dischargeEsso'; esso: string; on: ISODate; pids: number[]; days?: Record<number, ISODate> }
  // «Εκτός δύναμης…» (PR 2.1): many soldiers leave on day `on` at hour `at` (HH:MM) with a reason and a new unit; seats and exits
  // from then on go; unassign = hand in the weapons (only when the day has come); one undo
  | { t: 'leaveStrength'; pids: number[]; on: ISODate; at: string; why: string; where?: string; unassign?: boolean; esso?: { s: string; y: number; stay: number[] } }
  // «Εκτός δύναμης…» of a cadre member (PR 2.1, Q8): from day `on` (a later day = planned) with a reason and a new unit; his seats go
  | { t: 'leaveCadre'; cid: string; on: ISODate; why: string; where?: string }
  // every day: the planned moves whose day has come
  | { t: 'applyMoves' }
  | { t: 'extendOpen' }
  | { t: 'setNightTraining'; date: ISODate; on: boolean }
  | { t: 'setOutRooms'; days: { date: ISODate; rooms: number[] | null }[] } // PR 2.21: rooms of given days
  // 2 duties on one day (Michael, 26/11): once = the day counts as ONE; false = every duty again (the default). who:
  // String(pid) or 'c:' + cadre id (core/duty/dutyOnce.ts)
  | { t: 'setDutyOnce'; date: ISODate; who: string; once: boolean }
  // Outing/return hours and morning training per weekday (Michael, 24/10): week[getDay] = what changes
  | { t: 'setWeekRules'; week: Partial<Record<number, DayPlan>> }
  // Change of hours/training for one day; empty plan = back to the weekday
  | { t: 'setDayPlan'; date: ISODate; plan: DayPlan }
  // Calendar of the impeded (κωλυόμενοι): a cell by hand (free text, capitals); empty text = back to automatic. Changes
  // only the calendar. Ημερήσια Διαταγή: the ΗΔ of the day as it came out (lines and fields); doc null = again from the
  // data. Does not touch the ΗΚΑΙ
  | { t: 'setHd'; date: ISODate; doc: HdDoc | null }
  | { t: 'setImer'; date: ISODate; cells: { pid: number; text: string }[] }
  // ... two days together (Εξοδούχοι screen: the outing of the day and the ΔΝ return of the next), one undo
  | { t: 'setDayPlans'; plans: { date: ISODate; plan: DayPlan }[] }
  // Correction of the return of one person (ΔΝ/out of the day `day`): stay = does not return, continues; at = returns
  // then; why is required
  | { t: 'setBackFix'; pid: number; day: ISODate; stay?: boolean; at?: { day: ISODate; time: string }; why: string }
  | { t: 'delBackFix'; id: string }
  // ΗΚΑΙ 1. ΕΓΓΡΑΦΕΣ / 2. ΔΙΑΓΡΑΦΕΣ: another day, or null = not to be written
  | { t: 'setPersonMove'; pid: number; field: 'inOn' | 'outOn'; date: ISODate | null }
  // Weapons: weapon numbers, many together with one undo (column paste, transfer from another). '' = no weapon / handed
  // in
  | { t: 'setWeapons'; changes: WeaponChange[]; what?: string }
  | {
      t: 'setPersonal';
      pid?: number;
      cid?: string;
      iban?: string;
      amka?: string;
      afm?: string;
      email?: string;
      relEmail?: string;
      blood?: string;
      religion?: string;
      eid?: string;
    } & import('../people/personal').Family // + family fields of a soldier (PR 2.31); specialty (soldier or cadre, Michael 24/11); religion (soldier or cadre, Michael 18/11); IBAN/ΑΜΚΑ/ΑΦΜ from the card (soldier or cadre); e-mail, relative's e-mail, blood group for soldiers only
  // «Σε ΕΚΕ», training for a specialty (Michael 24/11, unit mode): the soldier's period as typed (replaces the old one); without from and to = out of ΕΚΕ
  | { t: 'setEke'; pid: number; from?: ISODate; to?: ISODate }
  // Weapons out and in from the armory (Michael, 18/10). Time ΩΩ:ΛΛ. Entry without reason: the one of the list (ΕΚΠ → ΛΗΞ ΕΚΠ)
  | { t: 'weaponOut'; pids: number[]; reason: string; day: ISODate; time: string; note?: string }
  | { t: 'weaponIn'; ids: string[]; day: ISODate; time: string; reason?: string }
  | { t: 'backDutyWeapons'; ids: string[] }
  | {
      t: 'editWeaponMove';
      id: string;
      patch: Partial<Pick<WeaponMove, 'reason' | 'outDay' | 'outTime' | 'inDay' | 'inTime' | 'inReason' | 'note'>>;
    }
  // group correction of reason/exit time: one command, one undo
  | { t: 'editWeaponMoves'; ids: string[]; patch: Partial<Pick<WeaponMove, 'reason' | 'outDay' | 'outTime'>> }
  | { t: 'deleteWeaponMove'; id: string }
  // Correction of the time of an armed number (Michael, 24/10): row = cycle day + post + first number (n). out/in
  // «ΕΕΕΕ-ΜΜ-ΗΗ ΩΩ:ΛΛ», the one that is missing stays automatic; why is required; reset: back to automatic
  | {
      t: 'fixDutyWeapon';
      day: ISODate;
      post: string;
      n: number;
      out?: string;
      in?: string;
      why: string;
      reset?: boolean;
    };
/** Weapons: only the fields given change (number, type, rack position); empty = removed. */
export interface WeaponChange {
  pid: number;
  weapon?: string;
  wtype?: string;
  rack?: string;
  wpos?: string;
}
export type { ImportRow };
/** New soldier from the app: whatever the form writes (the id, «in strength» and «new» are set by the command). */
export type NewPerson = Omit<Person, 'id' | 'active' | 'added'>;
/** What a command runs with: `today` (ISODate, local time) and `newId` (a new unique id for records). */
export interface Ctx {
  today: ISODate;
  newId: () => string;
  idBlock?: number; // soldier and cadre seat numbers of this desk (core/org/desks.ts `idBlockOf`); missing = no desks
}
/**
 * What a command returns: the new state, the text for the History (empty = no history line), the Excel files to
 * refresh, and the optional `source`, `undoable` (false = no undo) and `extra` (more history lines).
 */
export interface Result {
  state: AppState;
  text: string;
  files: string[];
  source?: 'app' | 'auto' | 'import' | 'excel';
  undoable?: boolean;
  extra?: string[];
}

/** What `seatMap` builds once per command: soldiers and cadre with duties (ΕΠΟΠ/ΟΒΑ), by id. */
export type SeatMap = ReturnType<typeof seatMap>;
/** The command whose `t` is `T` (one or several). */
export type CommandOf<T extends Command['t']> = Extract<Command, { t: T }>;
/**
 * One handler per command type: `(state, command, ctx, pm)` -> `Result`. `pm` is the seat map of `state`, built once
 * by `run` before the dispatch; a handler never builds it again.
 */
export type Handler<T extends Command['t']> = (s: AppState, c: CommandOf<T>, ctx: Ctx, pm: SeatMap) => Result;
