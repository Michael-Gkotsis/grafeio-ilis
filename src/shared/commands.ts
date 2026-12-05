// Όλες οι ενέργειες του χρήστη ως καθαρές συναρτήσεις: (κατάσταση, εντολή) → νέα κατάσταση + εγγραφή ιστορικού.
// Τρέχουν στο main process· η βάση αποθηκεύει τη διαφορά και την κρατά για αναίρεση (08 §3.7).
import type { WeaponApply } from './weaponUnit';
import { HK } from './unit';
import { applyHkCols, type HkColInput } from './hkCols';
import { cleanHd, type HdDoc } from './hd';
import { addDays, daysBetween, dayWord, dayNameIn, dm, dmy, DOW_FULL, MONTHS, weekday, type ISODate } from './dates';
import { capsOrd, inText, norm, normGreek, upper } from './text';
import { noPending, PHASE_NAME, TYPES, DEFAULT_NUM_ROTS, DEFAULT_STRICT_ORDER, RECORD_CATS, kolColOf, WEEK, CAP_ACC, OUT_NOTE, PUN_KINDS, KIND_NAME, blocksOf, blockOn, blockGroups, blockShape, cleanShift, everyBlock, hasShift, MAX_NUMS, MAX_PER, reshapeBlock, phaseBase, phaseList, phaseName, shiftGroups, withBlocks, postTxt, shortName, fullName, type AppState, type Asset, type AssetEvent, type AssetHolder, type Baseline, type Cadre, type CadreAbs, type CadreGrant, type CadreDuty, type CadreDutyPerson, type DutyFix, type Note, type BlockDef, type ShiftDef, type BackFix, type CapKey, type DayPlan, type DutyHandRow, type DutyKind, type HkaiManual, type Move, type Person, type PersonRequest, type Phase, type Rules, type Settings, type Skip, type Status, type TypeKey, type WeaponMove } from './domain';
import { codeErrors, freeCode } from './codes';
import { cleanEke, ekeWhy, isUnit } from './mode';
import { essoPersonTxt, parseEsso } from './esso';
import { mergeDuties, type DutyCell } from './sources';
import type { AbsNew, CadreNew } from './cadreSource';
import { cadreOf, leaveCmdOf, sameLeave, nextCadrePid, seatMap, skipTxt, capBlock, capCell, capCols, dutyBlock, lastResort, strictOnly, rosterSameDay, secondDuty, alreadyOn, twoMode, swapCheck, fillDay, postsOn, postsOf, outBlock, personMap, planStatusChange, postBy, postOf, ruleBlock, isRecordExpiredOn, sameMed, splitOut, outCutTo, planTo, canOpen, stayPos, stayTeam, stayFree, statusesOn, statusWarn, type StatusCmd } from './rules';
import { moveEffect, moveStays, noNotes, svcColOk, svcDefault, cadreAbsOf, guessHk, hkClaimOf, hkRowList, itemKey, isAway, itemName, LIST_BASE, leavePhrase, listRows, rankTxt, statusLbl, weaponBack, withOrigin, type HkRowDef, type ListId, type UserLists } from './ranks';
import { insertCadre, isManualOrder } from './cadre';
import { clearRange, setNoDuty } from './cadrePlan';
import { assetCfgOf, newAssetCatId, catOf, cleanAsset, doMaint, heldBy, heldWarn, holderText, itemsTxt, primaryWeapons, registry, sameHolder, STATE_TXT } from './assets';
import { doVehMaint, driverText, kmTxt, numTxt, vehName, withKm } from './vehicles';
import { cadreDutiesIn, cleanPerson, dutyCfgOf, serviceOf, syncLinked } from './cadreDuty';
import { dropPerson, nextPersonId } from './personDelete';
import { calSeats } from './monthCal';
import { autoOn, autoOutsOn, canAutoOut, isStay, withStay } from './autoOut';
import { swapOnce, swapPlan, swapText, type SwapCell } from './swapDuties';
import { hasTimes, lvStart, mins, normTime, rangeHm, timeNames, timesTxt } from './hours';
import { fitDeprivations, isDeprivation, punLbl, servedDays } from './punish';
import { normPos, normRack, normWeapon, weaponKey, WT_CAT } from './weapons';
import { normExtra, normPersonal, PKEYS, XKEYS, type PKey } from './personal';
import { ARM_MAX, armedRows, calDay, hmOf, okStamp, stampMin } from './armed';
import { isSat, isWk, outLbl, WK } from './weekend';
import { baseOf, defaultRow, returnOf, weekRow, type WeekRow } from './returns';
import { cleanHeads, cleanHeadUse } from './docHead';
import { cleanImages } from './reports';
import { NOTE_MAX, noteHead, noteWho, normNote } from './notes';
import { profilesOf, sanitizeProfiles, type TplProfile } from './tplStore';
import type { TplCreate } from './tplMap';
import { cellMapsOf, type CellMap } from './cellMap';

export type Command =
  | { t: 'declare'; cmd: StatusCmd }
  // πολλά ιατρικά μαζί για τους ίδιους, με τις ίδιες ημερομηνίες (Michael, 18/10): καθένα σε δική του γραμμή, μία αναίρεση
  | { t: 'declareMany'; cmds: StatusCmd[] }
  // wk: «ΔΝ ΣΚ» το Σάββατο (ΔΝ και εξοδούχος την Κυριακή)· notes: παρατηρήσεις της μέρας («ΔΝ (ΙΑΤΡΟΣ ΣΤΕΠ)»), κενό = σβήνει
  // auto (Αυτόματοι εξοδούχοι, autoOut.ts): «Μένει» (to null) για όποιον θα έβγαινε αυτόματα και «Έξοδος» (to OUT) για όποιον έμενε· χωρίς auto, όπως πάντα
  | { t: 'outs'; date: ISODate; changes: { pid: number; from: TypeKey | null; to: TypeKey | null; wk?: boolean }[]; notes?: { pid: number; note: string }[]; force?: boolean; auto?: true }
  | { t: 'endStatus'; id: string }
  | { t: 'saveCadre'; cadre: Omit<Cadre, 'id' | 'active'> & { id?: string; active?: boolean } }
  | { t: 'deleteCadre'; id: string }
  | { t: 'deletePerson'; pid: number }   // «Διαγραφή…» στρατιώτη (personDelete.ts): όχι «Εκτός δύναμης»
  | { t: 'orderCadre'; ids: string[] }   // η σειρά των στελεχών, όλα τα id με τη νέα σειρά
  | { t: 'addCadreAbs'; abs: Omit<CadreAbs, 'id'> & { id?: string }; replace?: boolean; free?: boolean }   // id: αλλαγή · replace: κόβει όσες πέφτουν στις ίδιες μέρες · free: βγάζει τις υπηρεσίες του (από σήμερα) μέσα στο διάστημα
  | { t: 'deleteCadreAbs'; id: string }
  // Άδειες και απαλλαγές στελεχών (shared/cadreBalance.ts): έξτρα μέρες άδειας, υπόλοιπο από πέρσι, αρχικό υπόλοιπο απαλλαγών· id: αλλαγή
  | { t: 'saveCadreGrant'; grant: Omit<CadreGrant, 'id'> & { id?: string } }
  | { t: 'deleteCadreGrant'; id: string }
  // Πρόγραμμα αδειών στελεχών (shared/cadrePlan.ts): «Δεν θέλει υπηρεσία» (ΟΧΙ κατάσταση), και «Σβήσε» καταστάσεων και αυτών σε διάστημα
  | { t: 'setCadreNoDuty'; cid: string; from: ISODate; to: ISODate; note?: string }
  | { t: 'deleteCadreNoDuty'; id: string }
  | { t: 'clearCadrePlan'; cid: string; from: ISODate; to: ISODate }
  // Υπηρεσίες στελεχών (shared/cadreDuty.ts): μία υπηρεσία του προγράμματος (id: αλλαγή), πολλές μαζί (προσθήκες και διαγραφές, για την αυτόματη συμπλήρωση), στοιχεία ανά στέλεχος (null: καθαρισμός)
  | { t: 'saveCadreDuty'; duty: Omit<CadreDuty, 'id'> & { id?: string } }
  | { t: 'deleteCadreDuty'; id: string }
  | { t: 'setCadreDuties'; add: Omit<CadreDuty, 'id'>[]; del: string[]; text: string; seats?: { date: ISODate; k: string; cid: string }[] }
  | { t: 'setCadreDutyOf'; cid: string; person: CadreDutyPerson | null }
  // Μητρώο οπλισμού και υλικού (shared/assets.ts): id = αληθινή εγγραφή, ή base = η εικονική γραμμή (από το Δυναμολόγιο) που γίνεται εγγραφή με την πρώτη αλλαγή
  | { t: 'saveAsset'; asset: Omit<Asset, 'id'> & { id?: string }; date: ISODate; addType?: boolean; syncPrimary?: boolean }   // syncPrimary: από τη φόρμα Αλλαγή, ο τύπος/οπλοβαστός/θέση κύριου όπλου γράφονται και στο Δυναμολόγιο· addType: ο τύπος που γράφτηκε στη φόρμα («+ Νέος τύπος…») μπαίνει και στη λίστα τύπων της κατηγορίας
  // Πολλά είδη μαζί από το Μητρώο (επιλεγμένες γραμμές): μία εντολή, μία αναίρεση. op: χρέωση (holder, null = αχρέωτο), συντήρηση ή κατάσταση
  | { t: 'assetBulk'; items: { id: string; base?: Asset }[]; op: { k: 'holder'; holder: AssetHolder | null } | { k: 'maint'; note?: string } | { k: 'state'; state: 'ok' | 'repair' | 'writeoff' | 'immobile'; why?: string }; date: ISODate }
  | { t: 'assetMaint'; id: string; base?: Asset; date: ISODate; note?: string; km?: number }
  | { t: 'assetState'; id: string; base?: Asset; state: 'ok' | 'repair' | 'writeoff' | 'immobile'; why?: string; date: ISODate }
  // Οχήματα (shared/vehicles.ts): γέμισμα (λίτρα + km), χιλιόμετρα, οδηγός
  | { t: 'assetFuel'; id: string; base?: Asset; date: ISODate; litres: number; km?: number }
  | { t: 'assetKm'; id: string; base?: Asset; date: ISODate; km: number }
  | { t: 'assetDriver'; id: string; base?: Asset; date: ISODate; driver: Asset['driver'] | null }
  | { t: 'assetHolder'; id: string; base?: Asset; holder: AssetHolder | null; date: ISODate }
  | { t: 'assetGone'; id: string; base?: Asset; why?: string; date: ISODate }
  | { t: 'deleteAsset'; id: string }
  // Ρυθμίσεις οπλισμού: μετονομασία τύπου μιας κατηγορίας· αλλάζει και τον τύπο σε κάθε εγγραφή (και κύριο όπλο) που τον έχει, με μία αναίρεση
  | { t: 'renameAssetType'; cat: string; from: string; to: string }
  // Αρχείο οπλισμού άλλης μονάδας (shared/weaponUnit.ts): κύριο όπλο στο Δυναμολόγιο και νέες εγγραφές Μητρώου, μόνο ό,τι δεν υπάρχει ήδη
  | { t: 'importWeapons'; apply: WeaponApply; source: string; date: ISODate }
  // Από το δικό τους Excel (3/11): νέα στελέχη και αλλαγές στοιχείων (με τους ίδιους κανόνες της καρτέλας), και καταστάσεις
  | { t: 'importCadres'; adds: CadreNew[]; updates: { id: string; patch: Partial<Cadre> }[]; source: string }
  | { t: 'importCadreAbs'; adds: AbsNew[]; updates: { id: string; note: string }[]; deletes: string[]; source: string }
  | { t: 'setPunInfo'; id: string; by: string; reason: string; on: ISODate }
  | { t: 'setTimes'; id: string; fromTime: string; toTime: string; dest?: string; preFrom?: ISODate }   // dest: άδειες μόνο· λείπει = δεν αλλάζει, κενό = σβήνεται
  | { t: 'addRequest'; req: Omit<PersonRequest, 'id'> }
  | { t: 'updateRequest'; req: PersonRequest }
  | { t: 'deleteRequest'; id: string }
  // αίτηση άδειας: ok = εγκρίθηκε (γίνεται άδεια), false = απορρίφθηκε, null = αναίρεση της απόφασης
  | { t: 'decideRequest'; id: string; ok: boolean | null; top?: boolean }   // top: η νέα άδεια φαίνεται στα πλέγματα όπου επικαλύπτει άλλη
  | { t: 'setLeaveTop'; id: string }   // επικάλυψη αδειών: αυτή η άδεια φαίνεται στα πλέγματα (top = 1 + το μεγαλύτερο top του ατόμου)
  | { t: 'deleteStatus'; id: string }
  // σημειώσεις του γραφείου (shared/notes.ts): who χωρίς pids/cids = γενική· μία σημείωση δένεται σε πολλά άτομα· rem '' = χωρίς υπενθύμιση
  | { t: 'addNote'; note: { text: string; pids?: number[]; cids?: string[]; rem?: ISODate; star?: boolean } }
  | { t: 'editNote'; id: string; patch: { text?: string; who?: { pids?: number[]; cids?: string[] } | null; rem?: ISODate | ''; star?: boolean } }
  | { t: 'doneNote'; id: string; done: boolean }
  | { t: 'deleteNote'; id: string }
  // διόρθωση ιατρικού/ποινής που μπήκε λάθος: φεύγει η παλιά και γίνεται η δήλωση από την αρχή (ίδιοι έλεγχοι), μία αναίρεση
  | { t: 'replaceStatus'; id: string; cmds: StatusCmd[] }
  // Άδεια (κανονική, τιμητική, αναρρωτική): ακύρωση = φεύγει όλη (δεν έφυγε ή μπήκε λάθος)· διακοπή = γύρισε νωρίτερα, στη μέρα και ώρα που λες
  | { t: 'cancelLeave'; id: string }
  | { t: 'endLeave'; id: string; date: ISODate; time: string }
  | { t: 'approvePun'; id: string }
  | { t: 'assign'; date: ISODate; k: string; pid: number | null; force?: string; move?: string; cid?: string; toEnd?: boolean }   // toEnd: «Ως το τέλος της περιόδου» («Ίδια άτομα για X μέρες»)· cid: στέλεχος (παίρνει pid όταν μπει πρώτη φορά σε θέση)
  | { t: 'autofill'; date: ISODate; rooms?: number[] }   // rooms: μόνο αυτοί οι θάλαμοι, μόνο για αυτή τη συμπλήρωση
  | { t: 'clearDay'; date: ISODate }
  | { t: 'setRules'; rules: Rules; text: string }
  // v: off = δεν κάνει (λοχίας), on = ρητά κάνει (και παρά Σ.Ι./πόστο), clear = ό,τι λένε Σ.Ι. και πόστο
  | { t: 'setCap'; pid: number; key: CapKey; v: 'off' | 'on' | 'clear' }
  | { t: 'setOffDays'; pid: number; days: number[] }
  // εφάπαξ εξαίρεση από υπηρεσίες από–έως (id: αλλαγή υπάρχουσας)· delSkip: σβήσιμο
  | { t: 'setSkip'; pid: number; id?: string; from: ISODate; to: ISODate; why?: string }
  | { t: 'delSkip'; pid: number; id: string }
  // Ημερολόγιο μήνα (shared/monthCal.ts): έξοδος/ΔΝ (όπως οι Εξοδούχοι: εντολή outs ανά μέρα), εξαίρεση από υπηρεσίες ή σβήσιμο των δύο, για διάστημα, με ΜΙΑ αναίρεση.
  // free: βγάζει τον στρατιώτη από τις θέσεις που έχει στο διάστημα (η θέση μένει κενή)· χωρίς free και με υπηρεσία η εντολή αποτυγχάνει
  | { t: 'calMark'; pid: number; from: ISODate; to: ISODate; kind: 'OUT' | 'DN' | 'skip' | 'clear' | 'STAY'; why?: string; free?: boolean }
  // συντομεύσεις της καρτέλας (π.χ. «Όχι ΣΚ», «Μόνο μαγειρεία»): ίδια δεδομένα με τα κουτάκια, μία αναίρεση.
  // off: είδη που δεν κάνει (από τον λοχία)· on: είδη που ξανακάνει (φεύγει η εξαίρεση του λοχία)· reset: χωρίς καμία εξαίρεση του λοχία
  | { t: 'setDutyProfile'; pid: number; off?: DutyKind[]; on?: DutyKind[]; days?: number[]; reset?: boolean; text: string }
  | { t: 'setSettings'; settings: Partial<Settings>; text: string }
  // γραμμές της ΗΚΑΙ που πρόσθεσες: τα στελέχη με βαθμό που μαζεύει μια γραμμή πηγαίνουν σε αυτήν (και φεύγουν όταν σβηστεί)
  | { t: 'setHkRows'; rows: HkRowDef[]; names?: Record<string, string>; text: string }
  // δικές σου στήλες της ΗΚΑΙ (shared/hkCols.ts): ολόκληρη η λίστα· χωρίς key = νέα, ό,τι λείπει = διαγράφεται (και ό,τι τη χρησιμοποιούσε γυρνά στην προεπιλογή)
  | { t: 'setHkCols'; cols: HkColInput[] }
  // Πρότυπο μονάδας (shared/tplMap.ts): το προφίλ του αρχείου της μονάδας (settings.tplProfiles, αντικαθιστά το ίδιο id) και ό,τι έφτιαξε ο χρήστης με το «Δημιουργία»: νέα γραμμή ΗΚΑΙ (lists.hkRows), νέα κατάσταση/είδος άδειας με τη στήλη της (lists.leaveKinds). Μία αναίρεση.
  | { t: 'adaptTpl'; profile: TplProfile; create?: TplCreate[]; text: string }
  // Χάρτης προτύπου (shared/cellMap.ts): ο χάρτης ενός εντύπου άλλης μονάδας (settings.cellMaps, αντικαθιστά το ίδιο id)· dropCellMap τον σβήνει. Μία αναίρεση.
  // drop: χάρτες που φεύγουν στην ίδια εντολή (οι χάρτες των προηγούμενων μορφών του ίδιου αρχείου, όταν αποθηκεύεται ο χάρτης της νέας: «Το αρχείο άλλαξε»)
  | { t: 'setCellMap'; map: CellMap; drop?: string[]; text: string }
  | { t: 'dropCellMap'; id: string; text: string }
  | { t: 'printed'; date: ISODate; at: string; files: string[] }
  | { t: 'importPeople'; rows: ImportRow[]; source: string; deactivateMissing: boolean }
  | { t: 'updatePerson'; person: Person }
  | { t: 'renameEid'; from: string; to: string }   // μετονομασία ειδικότητας στη λίστα, στους στρατιώτες, στα στελέχη, στα φίλτρα εντύπων και στις αποθηκευμένες λίστες
  | { t: 'renameSub'; from: string; to: string }   // μετονομασία Λόχου / Ίλης στη λίστα και στους στρατιώτες (μονάδα)
  | { t: 'addPerson'; person: NewPerson }
  | { t: 'addPeople'; people: NewPerson[] }
  | { t: 'setBaseline'; pid: number; baseline: Baseline }
  | { t: 'setBaselines'; baselines: Record<number, Baseline> }
  // υπηρεσίες του μήνα με το χέρι (Michael, 27/11): n = το ΣΥΝΟΛΟ του μήνα ανά κλειδί δικαιοσύνης· οι γραμμές των ατόμων που στέλνονται αντικαθιστούν τις παλιές του μήνα
  | { t: 'setDutyHand'; ym: string; rows: Record<number, { n: Record<string, number>; hol?: number }> }
  | { t: 'removeDutyLog'; date: ISODate; pid: number; kind: DutyKind }
  | { t: 'setHkaiManual'; date: ISODate; manual: HkaiManual }
  | { t: 'setHkaiLv'; date: ISODate; on: boolean }
  | { t: 'freezeHkaiLv'; date: ISODate; on: boolean }
  | { t: 'setPhase'; phase: Phase }
  | { t: 'addPhase'; name: string; from: Phase }
  | { t: 'renamePhase'; id: Phase; name: string }
  | { t: 'delPhase'; id: Phase }
  | { t: 'addBlock'; phase: Phase; name: string; kind?: DutyKind; armed: boolean; n: number; per?: number; hrs: string; off?: boolean; shift?: ShiftDef | null; armWeapon?: 'own' | 'post'; hkCol?: string; who?: 'cadre' | 'soldiers'; cadreGroup?: string; cadreAs?: string; only?: 'unarmed' }
  // nums/per (Michael, 4/11): νούμερα και άτομα ανά νούμερο· το παλιό n = nums. armed/hidden/armWeapon αλλάζουν και από εδώ (όχι στον Λ/Υ-Δ/Υ)
  | { t: 'editBlock'; phase: Phase; id: string; name: string; n?: number; nums?: number; per?: number; hrs: Record<string, string>; hrsNum?: string[]; move?: number; codes?: Record<string, string>; shift?: ShiftDef | null; armed?: boolean; hidden?: boolean; hkCol?: string; armWeapon?: 'own' | 'post'; who?: 'cadre' | 'soldiers'; cadreGroup?: string; cadreAs?: string; unarmed?: string[]; from?: ISODate | null; to?: ISODate | null; stay?: { days: number; from: ISODate; at?: string } | null; only?: 'unarmed' | null }
  // Νέα έκδοση υπηρεσίας από μέρα (Michael, 1/12): αντίγραφο με δικές του ρυθμίσεις από τη μέρα from· η παλιά τελειώνει την προηγούμενη (BlockDef.of)
  | { t: 'blockVersion'; phase: Phase; id: string; from: ISODate }
  | { t: 'setBlock'; phase: Phase; id: string; patch: Partial<Pick<BlockDef, 'armed' | 'hidden' | 'armWeapon' | 'keep'>> }
  // Διαγραφή υπηρεσίας (Michael, 1/12): μένει κρυμμένη στα δεδομένα (BlockDef.gone) ώστε οι περασμένες υπηρεσίες να κρατούν τον κωδικό τους· k = ο Λ/Υ ή ο Δ/Υ μόνος του
  | { t: 'delBlock'; phase: Phase; id: string; k?: 'ly' | 'dy' }
  | { t: 'restoreBlock'; phase: Phase; id: string; k?: 'ly' | 'dy' }
  // ανενεργός/ενεργός Λ/Υ ή Δ/Υ (κάθε ένας μόνος του, PostDef.hidden)
  | { t: 'setLyPost'; phase: Phase; k: 'ly' | 'dy'; hidden: boolean }
  // «Κρύψε» ΣΒΕΝ/ΣΠΕΝ από τις λίστες (settings.phasesOff): μένουν ως βάση των δικών σου εντύπων
  | { t: 'hidePhase'; id: 'sven' | 'spen'; hide: boolean }
  | { t: 'autofillRange'; dates: ISODate[]; rooms?: number[] }
  | { t: 'assignDays'; pid: number; k: string; dates: ISODate[]; force?: string }   // Ημερολόγιο μήνα: ο ίδιος στρατιώτης στην ίδια θέση πολλές μέρες, μία αναίρεση
  | { t: 'stayNext'; date: ISODate; block: string }   // «Πρότεινε για τις κενές» της «Επόμενης ομάδας»: date = 1η μέρα της επόμενης περιόδου
  | { t: 'fillMonth'; days: { date: ISODate; seats: Record<string, number> }[]; cadreList?: Cadre[]; warn?: string[] }
  | { t: 'swapPosts'; date: ISODate; a: string; b: string; force?: string }
  // «Ανταλλαγή υπηρεσιών» (Michael, 1/12, 7b): δύο κελιά {pid, date, k?} (k = η θέση· χωρίς k = κενό κελί). Δύο υπηρεσίες (ίδια ή άλλη μέρα) ανταλλάσσονται· υπηρεσία + κενό κελί της ΙΔΙΑΣ μέρας περνά στον άλλον.
  // force = αιτία όταν σπάει κανόνας (όπως η swapPosts)· unlock = ξεκλείδωμα περασμένης μέρας (όπως στις Θέσεις)
  | { t: 'swapDuties'; a: SwapCell; b: SwapCell; force?: string; unlock?: boolean }
  | { t: 'importRecords'; adds: Omit<Status, 'id'>[]; updates: { id: string; patch: Partial<Status> }[]; deletes?: string[]; source: string; what: string }
  | { t: 'setPeopleFields'; changes: { pid: number; patch: Partial<Pick<Person, 'post' | 'active' | 'notes'>> }[]; source: string; what: string }
  | { t: 'importCaps'; changes: { pid: number; kind: CapKey; reason: string | null }[]; source: string }
  | { t: 'importDuties'; days: Record<ISODate, DutyCell[]>; source: string }
  | { t: 'expire' }
  // Κινήσεις δύναμης (μονάδα): φεύγει (why: Μετάθεση, Απόσπαση, Απόλυση…) ή ξαναμπαίνει σε δύναμη την ημέρα on (και μελλοντική)· back = πότε επιστρέφει
  | { t: 'addMove'; pid: number; dir: 'out' | 'in'; why?: string; where?: string; on: ISODate; back?: ISODate }
  | { t: 'cancelMove'; pid: number; id: string }
  // Απόλυση ΕΣΣΟ: όσοι από pids (της ΕΣΣΟ esso) βγαίνουν μαζί την ημέρα on με λόγο ΑΠΟΛΥΣΗ, μία αναίρεση
  | { t: 'dischargeEsso'; esso: string; on: ISODate; pids: number[] }
  // κάθε μέρα: οι προγραμματισμένες κινήσεις που έφτασε η ημέρα τους
  | { t: 'applyMoves' }
  | { t: 'extendOpen' }
  | { t: 'setNightTraining'; date: ISODate; on: boolean }
  // 2 υπηρεσίες την ίδια μέρα (Michael, 26/11): once = η μέρα μετρά για ΜΙΑ· false = ξανά κάθε υπηρεσία (προεπιλογή). who: String(pid) ή 'c:' + id στελέχους (shared/dutyOnce.ts)
  | { t: 'setDutyOnce'; date: ISODate; who: string; once: boolean }
  // Ώρες εξόδου/επιστροφής και πρωινή εκπαίδευση ανά ημέρα εβδομάδας (Michael, 24/10): week[getDay] = όσα αλλάζουν
  | { t: 'setWeekRules'; week: Partial<Record<number, DayPlan>> }
  // Αλλαγή ωρών/εκπαίδευσης για μία μέρα· plan κενό = πίσω στην ημέρα εβδομάδας
  | { t: 'setDayPlan'; date: ISODate; plan: DayPlan }
  // Ημερολόγιο κωλυομένων: κελί με το χέρι (ελεύθερο κείμενο, κεφαλαία)· text κενό = πίσω στο αυτόματο. Αλλάζει μόνο το ημερολόγιο
  // Ημερήσια Διαταγή: η ΗΔ της μέρας όπως βγήκε (γραμμές και πεδία)· doc null = ξανά από τα δεδομένα. Δεν αγγίζει την ΗΚΑΙ
  | { t: 'setHd'; date: ISODate; doc: HdDoc | null }
  | { t: 'setImer'; date: ISODate; cells: { pid: number; text: string }[] }
  // ... δύο μέρες μαζί (οθόνη Εξοδούχοι: η έξοδος της μέρας και η επιστροφή ΔΝ της επόμενης), μία αναίρεση
  | { t: 'setDayPlans'; plans: { date: ISODate; plan: DayPlan }[] }
  // Διόρθωση επιστροφής ενός ατόμου (ΔΝ/εξοδούχος της μέρας day): stay = δεν γυρνά, συνεχίζει· at = γυρνά τότε· why υποχρεωτικό
  | { t: 'setBackFix'; pid: number; day: ISODate; stay?: boolean; at?: { day: ISODate; time: string }; why: string }
  | { t: 'delBackFix'; id: string }
  // ΗΚΑΙ 1. ΕΓΓΡΑΦΕΣ / 2. ΔΙΑΓΡΑΦΕΣ: άλλη μέρα, ή null = να μη γραφτεί
  | { t: 'setPersonMove'; pid: number; field: 'inOn' | 'outOn'; date: ISODate | null }
  // Οπλισμός: αριθμοί όπλων, πολλοί μαζί με μία αναίρεση (επικόλληση στήλης, μεταφορά από άλλον). '' = χωρίς όπλο / παρέδωσε
  | { t: 'setWeapons'; changes: WeaponChange[]; what?: string }
  | { t: 'setPersonal'; pid?: number; cid?: string; iban?: string; amka?: string; afm?: string; email?: string; relEmail?: string; blood?: string; religion?: string; eid?: string }   // ειδικότητα (στρατιώτη ή στελέχους, Michael 24/11)· θρήσκευμα (στρατιώτη ή στελέχους, Michael 18/11)· IBAN/ΑΜΚΑ/ΑΦΜ από την καρτέλα (οπλίτη ή στελέχους)· e-mail, e-mail συγγενή, ομάδα αίματος μόνο οπλίτη
  // Σε ΕΚΕ, εκπαίδευση ειδικότητας (Michael, 24/11, λειτουργία μονάδας): το διάστημα του στρατιώτη όπως το γράφεις (αντικαθιστά το προηγούμενο)· χωρίς from και to = βγαίνει από ΕΚΕ
  | { t: 'setEke'; pid: number; from?: ISODate; to?: ISODate }
  // Έξοδος και είσοδος όπλων από τον οπλοβαστό (Michael, 18/10). Ώρα ΩΩ:ΛΛ (η φόρμα βάζει την τωρινή). Είσοδος χωρίς reason:
  // ο λόγος εισαγωγής κάθε εξόδου από τη λίστα (ΕΚΠ → ΛΗΞ ΕΚΠ)
  | { t: 'weaponOut'; pids: number[]; reason: string; day: ISODate; time: string; note?: string }
  | { t: 'weaponIn'; ids: string[]; day: ISODate; time: string; reason?: string }
  | { t: 'editWeaponMove'; id: string; patch: Partial<Pick<WeaponMove, 'reason' | 'outDay' | 'outTime' | 'inDay' | 'inTime' | 'inReason' | 'note'>> }
  | { t: 'editWeaponMoves'; ids: string[]; patch: Partial<Pick<WeaponMove, 'reason' | 'outDay' | 'outTime'>> }   // ομαδική διόρθωση λόγου/ώρας εξόδου: μία εντολή, μία αναίρεση
  | { t: 'deleteWeaponMove'; id: string }
  // Διόρθωση ώρας ενός ένοπλου νούμερου (Michael, 24/10): γραμμή = μέρα κύκλου + θέση + πρώτο νούμερο (n). out/in «ΕΕΕΕ-ΜΜ-ΗΗ ΩΩ:ΛΛ»,
  // όποια λείπει μένει αυτόματη· why υποχρεωτικό· reset: πίσω στο αυτόματο
  | { t: 'fixDutyWeapon'; day: ISODate; post: string; n: number; out?: string; in?: string; why: string; reset?: boolean };

// Ώρες εξόδου/επιστροφής: ΩΩ:ΛΛ, μόνο όσα δόθηκαν (η εκπαίδευση ναι/όχι)· άκυρη ώρα δεν περνά
const TIME_NAME = { out: 'αρχή εξόδου', backOut: 'επιστροφή εξοδούχων', backDn: 'επιστροφή ΔΝ' } as const;
function timesOf(p: DayPlan, where: string): Partial<WeekRow> {
  const r: Partial<WeekRow> = {};
  for (const k of ['out', 'backOut', 'backDn'] as const) if (p[k] != null) { const t = normTime(p[k]); if (!t) throw new Error(where + ': η ώρα (' + TIME_NAME[k] + ') δεν είναι σωστή'); r[k] = t; }
  if (p.train != null) r.train = !!p.train;
  return r;
}
const checkOrder = (r: WeekRow, where: string) => { if (mins(r.backOut) <= mins(r.out)) throw new Error(where + ': οι εξοδούχοι γυρνούν (' + r.backOut + ') πριν ή όταν ξεκινά η έξοδος (' + r.out + ')'); };
// Τι άλλαξε: «αρχή εξόδου 17:00 → 14:00», «πρωινή εκπαίδευση ναι → όχι»
const planDiff = (a: WeekRow, b: WeekRow): string[] => [
  ...(['out', 'backOut', 'backDn'] as const).filter(k => a[k] !== b[k]).map(k => TIME_NAME[k] + ' ' + a[k] + ' → ' + b[k]),
  ...(a.train !== b.train ? ['πρωινή εκπαίδευση ' + (a.train ? 'ναι' : 'όχι') + ' → ' + (b.train ? 'ναι' : 'όχι')] : [])
];
// Οπλισμός: μόνο τα πεδία που δόθηκαν αλλάζουν (αριθμός, τύπος, θέση οπλοβαστού)· κενό = σβήνεται
export interface WeaponChange { pid: number; weapon?: string; wtype?: string; rack?: string; wpos?: string }

// Πόστο, προσκολλημένος, σημειώσεις και «σε δύναμη» μόνο όταν το αρχείο έχει πηγή γι' αυτά· ό,τι λείπει μένει όπως είναι
export interface ImportRow extends Omit<Person, 'id' | 'active' | 'post' | 'attached' | 'notes'> { active?: boolean; post?: string | null; attached?: boolean; notes?: string }

// Νέος στρατιώτης από την εφαρμογή: ό,τι γράφει η φόρμα (το id, το «σε δύναμη» και το «νέος» τα βάζει η εντολή)
export type NewPerson = Omit<Person, 'id' | 'active' | 'added'>;

export interface Ctx { today: ISODate; newId: () => string }
export interface Result { state: AppState; text: string; files: string[]; source?: 'app' | 'auto' | 'import' | 'excel'; undoable?: boolean; extra?: string[] }

const who = (s: AppState, pids: number[]) => {
  const pm = personMap(s.people);
  return pids.length === 1 ? shortName(pm.get(pids[0])!) : pids.length + ' άτομα';
};
// Ομαδικές κινήσεις όπλων: «10 άτομα (Α, Β… και 4 ακόμα)», για να φαίνεται στο Ιστορικό ποιοι ήταν (Michael, 24/10)
const whoNames = (s: AppState, pids: number[]) => {
  if (pids.length === 1) return who(s, pids);
  const pm = personMap(s.people); const ns = pids.map(id => pm.get(id)).filter(Boolean).map(p => shortName(p!));
  return pids.length + ' άτομα (' + ns.slice(0, 6).join(', ') + (ns.length > 6 ? ' και ' + (ns.length - 6) + ' ακόμα' : '') + ')';
};
// Σημειώσεις: καθαρές εντολές χωρίς Excel (files: [])· το κείμενο στο Ιστορικό είναι η αρχή της σημείωσης
function noteCmd(s: AppState, c: Extract<Command, { t: 'addNote' | 'editNote' | 'doneNote' | 'deleteNote' }>, ctx: Ctx): Result {
  const notes = s.notes || [];
  const uniq = <T,>(a: T[] | undefined): T[] => [...new Set(a || [])];
  const setWho = (n: Note, w: { pids?: number[]; cids?: string[] }) => {
    const pids = uniq(w.pids); const cids = uniq(w.cids);
    if (pids.some(id => !s.people.some(p => p.id === id))) throw new Error('Δεν βρέθηκε ο στρατιώτης');
    if (cids.some(id => !s.cadreList.some(x => x.id === id))) throw new Error('Δεν βρέθηκε το στέλεχος');
    delete n.pids; delete n.cids; delete n.pid; delete n.cid;
    if (pids.length) n.pids = pids; if (cids.length) n.cids = cids;
  };
  const checkRem = (rem: string) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(rem)) throw new Error('Η ημερομηνία υπενθύμισης δεν είναι σωστή'); };
  const text = (raw: string) => { const t = (raw || '').replace(/\r\n/g, '\n').trim(); if (!t) throw new Error('Γράψε τη σημείωση'); if (t.length > NOTE_MAX) throw new Error('Η σημείωση είναι πολύ μεγάλη (το πολύ ' + NOTE_MAX + ' γράμματα)'); return t; };
  const label = (n: Note) => { const w = noteWho(s, n); return (w.kind === 'gen' ? '' : ' (' + w.label + ')') + ': «' + noteHead(n.text) + '»'; };
  if (c.t === 'addNote') {
    const x = c.note; const n: Note = { id: 'n' + ctx.newId(), text: text(x.text), at: ctx.today };
    setWho(n, x);
    if (x.rem) { checkRem(x.rem); if (x.rem < ctx.today) throw new Error('Η υπενθύμιση είναι σε μέρα που πέρασε'); n.rem = x.rem; }
    if (x.star) n.star = true;
    return { state: { ...s, notes: [...notes, n] }, text: 'Σημείωση' + label(n) + (n.rem ? ' · υπενθύμιση ' + dm(n.rem) : ''), files: [] };
  }
  const old = notes.find(x => x.id === c.id); if (!old) throw new Error('Δεν βρέθηκε η σημείωση');
  const put = (n: Note, t: string): Result => ({ state: { ...s, notes: notes.map(x => (x === old ? n : x)) }, text: t, files: [] });
  if (c.t === 'deleteNote') return { state: { ...s, notes: notes.filter(x => x !== old) }, text: 'Σβήστηκε σημείωση' + label(old), files: [] };
  if (c.t === 'doneNote') {
    if (!!old.done === c.done) return { state: s, text: '', files: [] };
    const n = { ...old }; if (c.done) n.done = ctx.today; else delete n.done;
    return put(n, (c.done ? 'Ολοκληρώθηκε σημείωση' : 'Ξανάνοιξε σημείωση') + label(old));
  }
  const p = c.patch; const n: Note = normNote(old);
  if (p.text !== undefined) n.text = text(p.text);
  if (p.who !== undefined) {
    setWho(n, p.who || {});
  }
  if (p.rem !== undefined) { if (p.rem) { checkRem(p.rem); if (p.rem !== old.rem && p.rem < ctx.today) throw new Error('Η υπενθύμιση είναι σε μέρα που πέρασε'); n.rem = p.rem; } else delete n.rem; }
  if (p.star !== undefined) { if (p.star) n.star = true; else delete n.star; }
  if (JSON.stringify(n) === JSON.stringify(old)) return { state: s, text: '', files: [] };
  return put(n, 'Άλλαξε σημείωση' + label(n) + (n.rem !== old.rem ? (n.rem ? ' · υπενθύμιση ' + dm(n.rem) : ' · χωρίς υπενθύμιση') : ''));
}
// Όλα τα κλειδιά θέσεων όλων των εντύπων (νέα κλειδιά μοναδικά, Michael 4/11)
// «Ποιοι την κάνουν» (Michael, 24/11): μόνο στελέχη → ομάδα που υπάρχει στο πρόγραμμα στελεχών και (προαιρετικά) υπηρεσία της ομάδας που μετρά ως
const cadreOnlyFor = (s: AppState, who: 'cadre' | 'soldiers' | undefined, group?: string, as?: string): Pick<BlockDef, 'who' | 'cadreGroup' | 'cadreAs'> | null => {
  if (who !== 'cadre') return null;
  const g = dutyCfgOf(s.settings).groups.find(x => x.id === group);
  if (!g) throw new Error('Διάλεξε ομάδα στελεχών για την υπηρεσία «Μόνο στελέχη» (Ρυθμίσεις › Υπηρεσίες στελεχών)');
  return { who: 'cadre', cadreGroup: g.id, ...(as && g.services.some(v => v.id === as) ? { cadreAs: as } : {}) };
};
// Στήλη ΗΚΑΙ υπηρεσίας (BlockDef.hkCol): άκυρη ή ίδια με την προεπιλογή του είδους = δεν γράφεται (undefined)
const hkColFor = (kind: string, v: unknown, lists?: UserLists): string | undefined => { const c = svcColOk(v, lists); return c && c !== svcDefault(kind) ? c : undefined; };
const usedKeys = (st: Settings) => new Set(everyBlock(st).flatMap(b => b.posts.map(p => p.k)));
const shapeTxt = (n: number, per: number) => n + (n === 1 ? ' νούμερο' : ' νούμερα') + (per > 1 ? ' × ' + per + ' άτομα' : n === 1 ? ' άτομο' : ' άτομα');
// Από αύριο και μετά βγαίνουν οι υπηρεσίες των θέσεων keys (όταν κρύβονται), μόνο στο έντυπο που ισχύει: οι θέσεις του άλλου εντύπου μπορεί να έχουν τα ίδια κλειδιά
function dropFutureGuards(s: AppState, ctx: Ctx, phase: Phase, keys: Set<string>, outside?: (d: ISODate) => boolean): { guards: AppState['guards']; gone: number } {
  let guards = s.guards, gone = 0;
  if (keys.size && phase === (s.settings.phase || 'sven')) {
    guards = { ...s.guards };
    for (const d in guards) if (d > ctx.today && (!outside || outside(d))) {
      const g = guards[d]; const left = Object.fromEntries(Object.entries(g).filter(([k]) => !keys.has(k)));
      const n = Object.keys(g).length - Object.keys(left).length;
      if (n) { gone += n; if (Object.keys(left).length) guards[d] = left; else delete guards[d]; }
    }
    if (!gone) guards = s.guards;
  }
  return { guards, gone };
}
// Οι βάρδιες μιας υπηρεσίας όπως αποθηκεύονται (cleanShift). Λίστα που δεν έχει ούτε μία σωστή βάρδια δεν γίνεται σιωπηλά «κάθε τόσες ώρες»
function blockShift(sh: ShiftDef | null | undefined, count: number): ShiftDef | null {
  const r = cleanShift(sh, count);
  if (sh?.list?.length && !r?.list) throw new Error('Οι δικές μου βάρδιες δεν είναι σωστές: κάθε βάρδια θέλει Από και Ως, διαφορετικές ώρες');
  return r;
}
// θέσεις μιας υπηρεσίας χωρίς κωδικό (νέες, ή σβησμένος κωδικός): ο επόμενος ελεύθερος (Υ1, Υ2…)
function fillCodes(settings: Settings, phase: Phase, id: string): Settings {
  let st = settings;
  for (;;) {
    const list = blocksOf(st, phase); const i = list.findIndex(x => x.id === id); const b = list[i];
    const j = b ? b.posts.findIndex(p => !p.code) : -1; if (j < 0) return st;
    const posts = b.posts.map((p, q) => (q === j ? { ...p, code: freeCode(st, b.kind, j + 1) } : p));
    st = withBlocks(st, phase, list.map((x, q) => (q === i ? { ...b, posts } : x)));
  }
}
// Όνομα δικού σου εντύπου υπηρεσιών: κεφαλαία (γράφεται στο όνομα του Excel), όχι ίδιο με άλλο, όχι «ΦΡΟΥΡΑ …»
function phaseNameOk(st: Settings, raw: string, self?: Phase): string {
  const name = upper(raw).replace(/\s+/g, ' ').replace(/^ΦΡΟΥΡΑ\s+/, '').trim();
  if (!name) throw new Error('Γράψε όνομα για το έντυπο υπηρεσιών');
  if (/[\\/:*?"<>|]/.test(name)) throw new Error('Το όνομα μπαίνει στο όνομα του αρχείου Excel: χωρίς \\ / : * ? " < > |');
  if (phaseList(st).some(x => x.id !== self && norm(x.name) === norm(name))) throw new Error('Υπάρχει ήδη έντυπο υπηρεσιών ' + name);
  return name;
}
// Γιατί δεν διαγράφεται ένα δικό σου έντυπο υπηρεσιών ('' = διαγράφεται): μόνο το έντυπο που ισχύει τώρα. Με ιστορικό (Michael, 1/12)
// διαγράφεται κι αυτό: μένει κρυμμένο στα δεδομένα, ώστε οι περασμένες υπηρεσίες να κρατούν τους κωδικούς τους
export function phaseDelWhy(s: AppState, id: Phase): string {
  if ((s.settings.phase || 'sven') === id) return 'Ισχύει τώρα: διάλεξε πρώτα άλλο έντυπο στις Θέσεις';
  return '';
}
// Μια υπηρεσία (ή ο Λ/Υ-Δ/Υ μόνος του) ως διαγραμμένη: κρυμμένη, χωρίς keep, με τη μέρα που διαγράφηκε
const goneBlock = (b: BlockDef, day: ISODate): BlockDef => { const { keep: _k, ...r } = b; return { ...r, hidden: true, gone: day, posts: b.posts.map(p => ({ ...p })) }; };
const setGuard = (s: AppState, date: ISODate, k: string, pid: number | null): AppState => {
  const g = { ...(s.guards[date] || {}) };
  if (pid) g[k] = pid; else delete g[k];
  return { ...s, guards: { ...s.guards, [date]: g } };
};
// «αιτείται μετάθεση.» → «μετάθεση»: η πρόταση της ΗΚΑΙ βάζει μόνη της το «αιτείται» και την τελεία
// Κατεύθυνση άδειας: χωρίς διπλά κενά, κενό = καμία
export const cleanDest = (d: string | undefined): string => (d || '').trim().replace(/\s+/g, ' ');
export const reqText = (t: string) => t.trim().replace(/^αιτ[εέ][ιί]ται\s+/i, '').replace(/[.\s]+$/, '').trim();
// Οπλισμός: λόγος με κεφαλαία, ώρα ΩΩ:ΛΛ (υποχρεωτική)
const wReason = (v: unknown) => capsOrd(String(v ?? '').replace(/\s+/g, ' ').trim());
function wTime(v: unknown, what: string): string {
  const t = normTime(v); if (!t) throw new Error('Γράψε την ώρα ' + what + ', π.χ. 08:15'); return t;
}
// Η κίνηση όπλου μετά από διόρθωση (μία ή πολλές μαζί): ίδιοι έλεγχοι· σφάλμα αν η είσοδος βγαίνει πριν την έξοδο ή ο στρατιώτης έχει άλλη ανοιχτή
function editedMove(s: AppState, m: WeaponMove, pt: Partial<Pick<WeaponMove, 'reason' | 'outDay' | 'outTime' | 'inDay' | 'inTime' | 'inReason' | 'note'>>): WeaponMove {
  const x: WeaponMove = { ...m };
  if (pt.reason !== undefined) { const r = wReason(pt.reason); if (!r) throw new Error('Ο λόγος εξόδου δεν μένει κενός'); x.reason = r; }
  if (pt.outDay) x.outDay = pt.outDay;
  if (pt.outTime !== undefined) x.outTime = wTime(pt.outTime, 'εξόδου');
  if (pt.note !== undefined) { if (pt.note.trim()) x.note = pt.note.trim(); else delete x.note; }
  if (pt.inDay === '') { delete x.inDay; delete x.inTime; delete x.inReason; }
  else {
    if (pt.inDay) x.inDay = pt.inDay;
    if (pt.inTime !== undefined && x.inDay) x.inTime = wTime(pt.inTime, 'εισόδου');
    if (pt.inReason !== undefined && x.inDay) x.inReason = wReason(pt.inReason) || weaponBack(x.reason, s.settings.lists);
  }
  if (x.inDay && (x.inDay + ' ' + (x.inTime || '')) < x.outDay + ' ' + x.outTime) throw new Error('Η είσοδος είναι πριν την έξοδο');
  if (!x.inDay && (s.weaponLog || []).some(y => y.id !== x.id && y.pid === x.pid && !y.inDay)) throw new Error('Το όπλο του έχει ήδη άλλη έξοδο χωρίς είσοδο');
  return x;
}
const leaveFile = (st: Status) => (st.type === 'LEAVE' || st.type === 'HON' ? 'Άδειες' : st.type === 'KOL' ? HK() : 'Ιατρικά');
const range = (from: ISODate, to: ISODate) => (from === to ? dm(from) : dm(from) + '–' + dm(to));
// αυτόματη συμπλήρωση μόνο με κάποιους θαλάμους: ακέραιοι, χωρίς διπλούς, με τη σειρά (κενό ή τίποτα = όλοι)
const roomsOnly = (r?: number[]) => { const v = [...new Set((r || []).filter(n => Number.isInteger(n) && n > 0))].sort((a, b) => a - b); return v.length ? v : null; };
const roomsTxt = (r: number[] | null) => (r ? ' μόνο από ' + (r.length === 1 ? 'τον θάλαμο ' : 'τους θαλάμους ') + r.map(n => 'Θ' + n).join(', ') : '');

// Το επόμενο «top» ενός ατόμου: ψηλότερο από όλα τα δικά του, ώστε αυτή η κατάσταση να φαίνεται πρώτη (statusesOn)
const nextTop = (statuses: Status[], pid: number) => 1 + Math.max(0, ...statuses.filter(x => x.pid === pid).map(x => x.top || 0));
// Προαναχώρηση (Michael, 28/11): μόνο άδεια και τιμητική στρατιώτη. c.from = η μέρα που φεύγει, c.leaveFrom = η επίσημη πρώτη μέρα.
// Υπάρχει μόνο όταν η επίσημη μέρα είναι μετά την αναχώρηση (ίδια μέρα = καμία προαναχώρηση)· ως 3 μέρες πριν (προστασία από λάθος πληκτρολόγησης).
function checkPre(c: { type: TypeKey; from: ISODate; to: ISODate; leaveFrom?: ISODate }): { leaveFrom?: ISODate } {
  if (!c.leaveFrom || (c.type !== 'LEAVE' && c.type !== 'HON')) return {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.leaveFrom)) throw new Error('Διάλεξε ημερομηνία για την πρώτη μέρα της άδειας');
  if (c.leaveFrom === c.from) return {};
  if (c.leaveFrom < c.from) throw new Error('Η ημερομηνία προαναχώρησης (' + dm(c.from) + ') πρέπει να είναι πριν από την πρώτη μέρα της άδειας (' + dm(c.leaveFrom) + ')');
  if (c.leaveFrom > c.to) throw new Error('Η πρώτη μέρα της άδειας είναι μετά το «έως»');
  if (daysBetween(c.from, c.leaveFrom) - 1 > 3) throw new Error('Η προαναχώρηση μπορεί να είναι ως 3 μέρες πριν από την πρώτη μέρα της άδειας');
  return { leaveFrom: c.leaveFrom };
}

// Ώρες: μόνο στα είδη με ώρες (άδειες, νοσοκομείο, ΣΤΕΠ, hours.ts), σε μορφή ΩΩ:ΛΛ· την ίδια μέρα η επιστροφή μετά την αναχώρηση. Χωρίς λήξη δεν έχει ώρα επιστροφής.
function checkTimes(c: { type: TypeKey; from: ISODate; to: ISODate; fromTime?: string; toTime?: string; open?: boolean }): { fromTime?: string; toTime?: string } {
  if (!hasTimes(c.type)) return {};
  const f = normTime(c.fromTime), t = c.open ? '' : normTime(c.toTime), n = timeNames(c.type);
  if (f == null) throw new Error('Η ώρα ' + n.fromG + ' «' + c.fromTime + '» δεν διαβάζεται. Γράψε π.χ. 14:00.');
  if (t == null) throw new Error('Η ώρα ' + n.toG + ' «' + c.toTime + '» δεν διαβάζεται. Γράψε π.χ. 22:00.');
  if (f && t && c.from === c.to && mins(t) <= mins(f)) throw new Error('Την ίδια μέρα η ' + n.to + ' (' + t + ') πρέπει να είναι μετά την ' + n.from + ' (' + f + ')');
  return { ...(f ? { fromTime: f } : {}), ...(t ? { toTime: t } : {}) };
}

// Μετά από κάθε ενέργεια: η λήξη κάθε στέρησης εξόδου ξαναβγαίνει από τις ημέρες της (υπηρεσίες, βραδινή εκπαίδευση)
// Νέος βαθμός, προέλευση ή Ο/Σ γραμμένος με το χέρι στη φόρμα του στρατιώτη μένει στις Λίστες (Ρυθμίσεις › Λίστες), για να
// προτείνεται από εδώ και πέρα (Michael, 17/10: «έτοιμη η εισαγωγή νέου βαθμού και να την αποθηκεύει»).
// Στη διόρθωση μόνο αν άλλαξε: όσα ήρθαν από το Δυναμολόγιο προτείνονται έτσι κι αλλιώς.
function rememberChoices(st: Settings, p: Person, old?: Person): Settings {
  let lists = st.lists;
  for (const [id, v, was] of [['soldierRanks', p.rank, old?.rank], ['origins', p.origin, old?.origin], ['specs', p.spec, old?.spec]] as [ListId, string | undefined, string | undefined][]) {
    const n = itemName(v || '', id); if (!n || (old && itemKey(n) === itemKey(was || ''))) continue;
    if (/[,"]/.test(n) || listRows(lists, id).some(r => itemKey(r.name) === itemKey(n))) continue;
    lists = { ...lists, [id]: { ...(lists?.[id] || {}), add: [...(lists?.[id]?.add || []), { name: n }] } };
  }
  return lists === st.lists ? st : { ...st, lists };
}

// Νέος στρατιώτης όπως τον γράφει η εισαγωγή του Δυναμολογίου (roster.ts), ώστε να ταιριάζει μετά· «ΕΠΟΠ ΣΤΡ» στον
// βαθμό γίνεται βαθμός ΣΤΡ με προέλευση ΕΠΟΠ
export function shapePerson(x: NewPerson, id: number, lists?: UserLists): Person {
  const t = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim();
  const p: Person = withOrigin({
    ...x, id, active: true, added: true,
    rank: normGreek(t(x.rank)), spec: normGreek(t(x.spec)), last: norm(t(x.last)), first: norm(t(x.first)), father: norm(t(x.father)),
    asm: t(x.asm).replace(/\s/g, ''), phone: t(x.phone).replace(/\s/g, ''), si: normGreek(t(x.si)), essos: t(x.essos),
    room: x.room != null && x.room > 0 ? Math.floor(x.room) : null, post: t(x.post) ? norm(t(x.post)) : null, role: t(x.role) ? norm(t(x.role)) : null,
    attached: !!x.attached, notes: t(x.notes)
  }, lists);
  if (!x.weapon?.trim()) delete p.weapon; else p.weapon = x.weapon.trim();
  if (!p.inOn) delete p.inOn;
  if (!t(x.sub)) delete p.sub; else p.sub = t(x.sub);
  if (!t(x.came)) delete p.came; else p.came = upper(t(x.came));   // «Ήρθε από» (μονάδα): κεφαλαία όπως ό,τι γράφεται στο Excel
  if (!x.siCat?.trim()) delete p.siCat; else p.siCat = normGreek(t(x.siCat));
  if (!p.dn) delete p.dn;
  { const e = cleanEke(x.eke?.from, x.eke?.to); if (e) p.eke = e; else delete p.eke; }   // ΕΚΕ (Michael, 24/11): μόνο από–έως
  if (!p.offDays?.length) delete p.offDays;
  if (!(Number(x.monthMax) > 0)) delete p.monthMax; else p.monthMax = Math.floor(Number(x.monthMax));
  if (!(Number(x.dutyMax) >= 1)) delete p.dutyMax; else p.dutyMax = Math.floor(Number(x.dutyMax));   // δικό του όριο υπηρεσιών (Michael, 24/11)
  return p;
}
// διπλός: ίδιο ΑΣΜ, ή ίδιο ονοματεπώνυμο και πατρώνυμο
export const twinText = (twin: Person, asm: string) => 'Υπάρχει ήδη ' + (twin.asm && twin.asm === asm ? 'άτομο με ΑΣΜ ' + asm + ': ' : 'ο ') + rankTxt(twin) + ' ' + twin.last + ' ' + twin.first + (twin.father ? ' του ' + twin.father : '') + (twin.active ? '' : ' (εκτός δύναμης)');
function makePerson(s: AppState, x: NewPerson, today?: ISODate): Person {
  const p = shapePerson(x, nextPersonId(s), s.settings.lists);
  if (!p.last || !p.first) throw new Error('Γράψε επώνυμο και όνομα');
  // ημερομηνία εισαγωγής (μονάδα): μπορεί να είναι παλιά, όχι πάνω από ένα χρόνο μπροστά
  if (p.inOn && (!/^\d{4}-\d{2}-\d{2}$/.test(p.inOn) || (today && p.inOn > addDays(today, 366)))) throw new Error('Η ημερομηνία εισαγωγής δεν μπορεί να είναι πάνω από ένα χρόνο μπροστά');
  { const why = ekeWhy(p.eke?.from, p.eke?.to); if (why) throw new Error(why); }
  const twin = (p.asm && s.people.find(y => y.asm === p.asm)) || s.people.find(y => personKey(y) === personKey(p));
  if (twin) throw new Error(twinText(twin, p.asm));
  return p;
}

// Η μέρα της ΗΚΑΙ με το «3. Άδειες» ναι/όχι (hkaiManual[d].lv), χωρίς να πειράζονται τα υπόλοιπα στοιχεία της
const withLv = (s: AppState, d: ISODate, lv: boolean): HkaiManual => ({ cells: s.hkaiManual[d]?.cells ?? {}, text: s.hkaiManual[d]?.text ?? {}, lv });
// ------------------------------------------------------------------ κινήσεις δύναμης (μονάδα)
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const moveWhy = (why?: string, where?: string) => upper([(why || '').replace(/\s+/g, ' ').trim(), (where || '').replace(/\s+/g, ' ').trim()].filter(Boolean).join(': '));
// Η κίνηση εφαρμόζεται στο άτομο: εκτός δύναμης (ημερομηνία διαγραφής, σημείωση «Εκτός δύναμης: <λόγος>» όπως από την καρτέλα) ή ξανά σε δύναμη
// Σ9: όποιος βγαίνει εκτός δύναμης και έχει ακόμα χρεωμένα στο Μητρώο (όπλο, υλικό, όχημα): προειδοποίηση στο κείμενο, τίποτα δεν ξεχρεώνεται μόνο του
const heldNote = (s: AppState, pid: number) => { const w = heldWarn(s, [pid]); return w ? ' · ' + w.replace(/^ΠΡΟΣΟΧΗ: μένουν χρεωμένα σε άτομο εκτός δύναμης: /, 'ΠΡΟΣΟΧΗ: χρεωμένα ') : ''; };
// Η ανοιχτή κίνηση που κράτησε τον στρατιώτη σε δύναμη (λόγος που μένει σε δύναμη): η κίνηση, η κατάστασή της, και ότι δεν έχει ήδη επιστρέψει
export function openStay(s: Pick<AppState, 'statuses'>, p: Person): { m: Move; st: Status } | undefined {
  for (const m of [...(p.moves || [])].reverse()) {
    if (m.dir !== 'out' || !m.st || (p.moves || []).some(x => x.of === m.id && x.dir === 'in')) continue;   // με επιστροφή (ήδη ορισμένη ή γραμμένη) δεν είναι ανοιχτή
    const st = s.statuses.find(x => x.id === m.st);
    if (st?.open) return { m, st };
  }
  return undefined;
}
const APS_WHY = 'ΑΠΟΣΠΑΣΗ';   // ο λόγος της «Κίνησης δύναμης» που δηλώνει κατάσταση APS αντί για έξοδο από τη δύναμη
function applyMove(p: Person, m: Move): Person {
  const q: Person = { ...p, moves: (p.moves || []).map(x => (x.id === m.id ? { ...x, done: true } : x)) };
  if (m.dir === 'out') {
    q.active = false; q.outOn = m.on;
    q.notes = OUT_NOTE + (moveWhy(m.why, m.where) ? ': ' + moveWhy(m.why, m.where) : '');
  } else {
    q.active = true; q.inOn = m.on; delete q.outOn;
    const nt = (p.notes || '').trim();
    q.notes = nt.startsWith(OUT_NOTE) ? nt.slice(OUT_NOTE.length).replace(/^[:\s]+/, '') : p.notes;
  }
  return q;
}
// Όσες κινήσεις έφτασε η ημέρα τους εφαρμόζονται με τη σειρά ημερομηνίας (pids: μόνο αυτά τα άτομα). Όποιος βγαίνει φεύγει από τις
// υπηρεσίες από την ημέρα της κίνησης (ή από σήμερα, αν η κίνηση είναι παλιότερη) και μετά.
function applyDueMoves(s: AppState, today: ISODate, pids?: number[]): { state: AppState; texts: string[]; gone: number } {
  let next = s; const texts: string[] = []; let gone = 0;
  for (const p0 of s.people) {
    if (pids && !pids.includes(p0.id)) continue;
    const due = (p0.moves || []).filter(m => !m.done && m.on <= today).sort((a, b) => a.on.localeCompare(b.on));
    if (!due.length) continue;
    let p = p0;
    for (const m of due) {
      p = applyMove(p, m);
      if (m.dir === 'out') {
        // με ημερομηνία επιστροφής (Michael, 4/12): μόνο οι μέρες που λείπει· από την επιστροφή και μετά οι υπηρεσίες του μένουν
        const from = m.on > today ? m.on : today; const last = m.back ? addDays(m.back, -1) : '9999-12-31';
        for (const d of Object.keys(next.guards).filter(d => d >= from && d <= last)) for (const [k, pid] of Object.entries(next.guards[d] || {})) if (pid === p.id) { next = setGuard(next, d, k, null); gone++; }
      }
      texts.push(shortName(p) + ': ' + (m.dir === 'out' ? 'εκτός δύναμης (' + (moveWhy(m.why, m.where) || 'χωρίς λόγο') + ') από ' + dm(m.on) + heldNote(next, p.id) : 'ξανά σε δύναμη από ' + dm(m.on)));
    }
    next = { ...next, people: next.people.map(x => (x.id === p.id ? p : x)) };
  }
  return { state: next, texts, gone };
}
// Εγγραφές και διαγραφές της ΗΚΑΙ (Michael, 17/10): όποιος βγαίνει εκτός δύναμης παίρνει τη σημερινή μέρα στο outOn
// (φεύγει αν ξαναμπεί σε δύναμη)· ο «Νέος στρατιώτης» και οι νέες γραμμές του Δυναμολογίου στο inOn. Η πρώτη εισαγωγή
// (χωρίς κανέναν σε δύναμη πριν) δεν είναι εγγραφές.
function stampMoves(prev: AppState, next: AppState, c: Command, today: ISODate): AppState {
  if (prev.people === next.people) return next;
  const before = new Map(prev.people.map(p => [p.id, p]));
  const joins = (c.t === 'addPerson' || c.t === 'addPeople' || c.t === 'importPeople') && prev.people.some(p => p.active);
  let out: Person[] | null = null;
  next.people.forEach((p, i) => {
    const b = before.get(p.id); let q: Person | null = null;
    if (!b) { if (joins && p.active && !p.inOn) q = { ...p, inOn: today }; }
    else if (b.active && !p.active && !p.outOn) q = { ...p, outOn: today };
    else if (!b.active && p.active && p.outOn) { q = { ...p }; delete q.outOn; }
    if (q) { out = out || [...next.people]; out[i] = q; }
  });
  return out ? { ...next, people: out } : next;
}
export function apply(s: AppState, c: Command, ctx: Ctx): Result {
  const r = run(s, c, ctx);
  const state = syncAssets(s, syncLinked(s, fitDeprivations(noPending(stampMoves(s, r.state, c, ctx.today))), () => ctx.newId()), ctx);
  return state === r.state ? r : { ...r, state, files: r.files.includes('Ποινές') ? r.files : [...r.files, 'Ποινές'] };
}
// Μητρώο ↔ Δυναμολόγιο (sweep 17/11): όταν αλλάζει ο αριθμός όπλου ενός ατόμου/στελέχους (Οπλισμός, Excel, καρτέλα), η αληθινή εγγραφή του παλιού
// όπλου στο Μητρώο έμενε «χρεωμένη» σε αυτόν, και το μητρώο έδειχνε δύο όπλα ενώ η Κατάσταση οπλισμού ένα. Τώρα πάει σε όποιον το έχει πια
// στο Δυναμολόγιο, αλλιώς γίνεται αχρέωτο (χωρίς οπλοβαστό), με γραμμή στο ιστορικό. Τα δεύτερα όπλα (άλλος αριθμός) δεν αγγίζονται.
function syncAssets(prev: AppState, next: AppState, ctx: Ctx): AppState {
  if (!next.assets?.length || (prev.people === next.people && prev.cadreList === next.cadreList)) return next;
  const was = new Map<string, string>(), now = new Map<string, AssetHolder>(), cur = new Map<string, string>();
  for (const p of prev.people) { const k = weaponKey(p.weapon); if (k) was.set('p' + p.id, k); }
  for (const c of prev.cadreList || []) { const k = weaponKey(c.weapon); if (k) was.set('c' + c.id, k); }
  for (const p of next.people) { const k = weaponKey(p.weapon); if (k) { cur.set('p' + p.id, k); if (!now.has(k) || p.active) now.set(k, { k: 'person', pid: p.id }); } }
  for (const c of next.cadreList || []) { const k = weaponKey(c.weapon); if (k) { cur.set('c' + c.id, k); if (!now.has(k)) now.set(k, { k: 'cadre', cid: c.id }); } }
  const lost = new Set([...was].filter(([h, k]) => cur.get(h) !== k).map(([h, k]) => h + '|' + k)); if (!lost.size) return next;
  const cfg = assetCfgOf(next.settings); let log = next.assetLog || []; let changed = false;
  const assets = next.assets.map(a => {
    const h = a.holder; if (a.gone || !h || (h.k !== 'person' && h.k !== 'cadre') || (catOf(cfg, a.cat) && catOf(cfg, a.cat)!.kind !== 'weapon')) return a;
    const k = weaponKey(a.no); if (!lost.has((h.k === 'person' ? 'p' + h.pid : 'c' + h.cid) + '|' + k)) return a;
    const to = now.get(k); const x: Asset = { ...a }; delete x.rack; delete x.wpos; if (to) x.holder = to; else delete x.holder;
    changed = true; log = [...log, { id: 'e' + ctx.newId(), aid: a.id, date: ctx.today, what: 'assign', text: to ? 'χρεώθηκε σε ' + holderText(next, to) + ' (από τον Οπλισμό)' : 'έγινε αχρέωτο (άλλαξε ο αριθμός όπλου στον Οπλισμό)' }];
    return x;
  });
  return changed ? { ...next, assets, assetLog: log } : next;
}
// Μητρώο οπλισμού και υλικού: κάθε αλλαγή είναι εντολή (αναίρεση) και γράφει γεγονός στο ιστορικό της εγγραφής
function assetCmd(s: AppState, c: Extract<Command, { t: 'saveAsset' | 'assetBulk' | 'assetMaint' | 'assetState' | 'assetHolder' | 'assetGone' | 'deleteAsset' | 'assetFuel' | 'assetKm' | 'assetDriver' }>, ctx: Ctx): Result {
  const list = s.assets || []; const log = s.assetLog || []; const cfg = assetCfgOf(s.settings);
  const ev = (aid: string, date: ISODate, what: AssetEvent['what'], text?: string, more?: Pick<AssetEvent, 'litres' | 'km'>): AssetEvent => ({ id: 'e' + ctx.newId(), aid, date, what, ...(text ? { text } : {}), ...(more || {}) });
  const label = (a: Asset) => [a.type, a.no].filter(Boolean).join(' ');
  if (c.t === 'deleteAsset') {
    const a = list.find(x => x.id === c.id); if (!a) throw new Error('Δεν βρέθηκε η εγγραφή');
    return { state: { ...s, assets: list.filter(x => x !== a), assetLog: log.filter(e => e.aid !== a.id) }, text: 'Μητρώο: σβήστηκε η εγγραφή ' + label(a), files: [] };
  }
  if (c.t === 'saveAsset') {
    const old = c.asset.id ? list.find(x => x.id === c.asset.id) : undefined;
    const x = cleanAsset(c.asset, old?.id || 'a' + ctx.newId()); if (!x.no && !(catOf(cfg, x.cat)?.kind === 'material' && x.type)) throw new Error('Γράψε τον αριθμό');   // υλικό χωρίς σειριακό (ποσότητα) χρειάζεται τουλάχιστον το είδος
    if (!x.cat) throw new Error('Διάλεξε κατηγορία');
    let out: AppState = old ? { ...s, assets: list.map(y => (y === old ? x : y)) } : { ...s, assets: [...list, x] };
    // «+ Νέος τύπος…» της φόρμας: ο τύπος μπαίνει και στη λίστα τύπων της κατηγορίας
    const cat = catOf(cfg, x.cat);
    if (c.addType && x.type && cat && !cat.types.some(t => normGreek(t) === normGreek(x.type))) out = { ...out, settings: { ...out.settings, assets: { ...out.settings.assets, cats: cfg.cats.map(y => (y.id === cat.id ? { ...y, types: [...y.types, x.type] } : y)) } } };
    // κύριο όπλο ατόμου/στελέχους: ο τύπος, ο οπλοβαστός και η θέση ζουν στο Δυναμολόγιο, οπότε η αλλαγή από τη φόρμα πηγαίνει εκεί (αλλιώς δεν φαινόταν πουθενά)
    const pr = c.syncPrimary && (!cat || cat.kind === 'weapon') && weaponKey(x.no) ? primaryWeapons(out).filter(y => weaponKey(y.no) === weaponKey(x.no)).sort((a, b) => Number(b.active) - Number(a.active))[0] : undefined;
    if (pr) {
      const ch = { ...(normWeapon(x.type).toUpperCase() !== normWeapon(pr.type).toUpperCase() ? { wtype: x.type } : {}), ...((x.rack || '') !== pr.rack ? { rack: x.rack || '' } : {}), ...((x.wpos || '') !== pr.wpos ? { wpos: x.wpos || '' } : {}) };
      if (Object.keys(ch).length) {
        if (pr.h.k === 'person') out = run(out, { t: 'setWeapons', changes: [{ pid: pr.h.pid, ...ch }], what: 'μητρώο' }, ctx).state;
        else { const cid = pr.h.cid; out = { ...out, cadreList: out.cadreList.map(q => { if (q.id !== cid) return q; const n = { ...q }; if (ch.wtype !== undefined) { const v = normWeapon(ch.wtype); if (v) n.wtype = v; else delete n.wtype; } if (ch.rack !== undefined) { const v = normRack(ch.rack); if (v) n.rack = v; else delete n.rack; } if (ch.wpos !== undefined) { const v = normPos(ch.wpos); if (v) n.wpos = v; else delete n.wpos; } return n; }) }; }
      }
    }
    return { state: { ...out, assetLog: [...log, ev(x.id, c.date, 'note', old ? 'άλλαξαν τα στοιχεία' : 'καταχωρήθηκε')] }, text: 'Μητρώο: ' + (old ? 'αλλαγή ' : 'νέο ') + label(x), files: [] };
  }
  // πολλά μαζί: κάθε είδος περνά από την ίδια εντολή που θα έτρεχε μόνο του (ίδιοι κανόνες Δυναμολογίου), όλα σε μία εντολή και μία αναίρεση
  if (c.t === 'assetBulk') {
    if (!c.items.length) throw new Error('Διάλεξε είδη');
    let st = s;
    for (const it of c.items) {
      const sub = c.op.k === 'holder' ? { t: 'assetHolder' as const, ...it, holder: c.op.holder, date: c.date } : c.op.k === 'maint' ? { t: 'assetMaint' as const, ...it, date: c.date, note: c.op.note } : { t: 'assetState' as const, ...it, state: c.op.state, why: c.op.why, date: c.date };
      st = assetCmd(st, sub, ctx).state;
    }
    const what = c.op.k === 'holder' ? (c.op.holder ? 'χρέωση σε ' + holderText(st, c.op.holder) : 'αχρέωτα') : c.op.k === 'maint' ? 'συντήρηση' : STATE_TXT[c.op.state].toLowerCase();
    return { state: st, text: 'Μητρώο: ' + what + ' σε ' + c.items.length + (c.items.length === 1 ? ' είδος' : ' είδη'), files: [] };
  }
  // οι υπόλοιπες: η αληθινή εγγραφή ή η εικονική γραμμή που γίνεται εγγραφή τώρα (ίδιος αριθμός, κάτοχος, τύπος, οπλοβαστός)
  const cur = list.find(x => x.id === c.id);
  if (!cur && !(c.base && c.base.id === c.id)) throw new Error('Δεν βρέθηκε η εγγραφή');
  const rowNow = registry(s).find(r => r.key === c.id);
  const a0: Asset = cur || cleanAsset({ ...c.base! }, 'a' + ctx.newId());
  const put = (a: Asset, st: AppState = s, e?: AssetEvent): AppState => ({ ...st, assets: cur ? (st.assets || list).map(y => (y.id === cur.id ? a : y)) : [...(st.assets || list), a], assetLog: e ? [...(st.assetLog || log), e] : st.assetLog });
  const nm = label(a0);
  if (c.t === 'assetMaint') {
    const veh = catOf(cfg, a0.cat)?.kind === 'vehicle'; const km = veh && c.km != null && isFinite(c.km) && c.km >= 0 ? c.km : undefined;
    const a = withKm({ ...a0, maint: veh ? doVehMaint(a0, catOf(cfg, a0.cat), c.date, km) : doMaint(a0, catOf(cfg, a0.cat), c.date) }, km, c.date);
    return { state: put(a, s, ev(a.id, c.date, 'maint', c.note?.trim() || undefined, km != null ? { km } : undefined)), text: 'Μητρώο: συντήρηση ' + nm, files: [] };
  }
  // οχήματα: γέμισμα (λίτρα, και km του οδομέτρου), χιλιόμετρα, οδηγός. Τα km/kmOn ενημερώνονται αν η μέρα δεν είναι παλιότερη από την τελευταία καταγραφή
  if (c.t === 'assetFuel') {
    if (!(c.litres > 0)) throw new Error('Γράψε πόσα λίτρα');
    const km = c.km != null && isFinite(c.km) && c.km >= 0 ? c.km : undefined; const cat = catOf(cfg, a0.cat);
    return { state: put(withKm(a0, km, c.date), s, ev(a0.id, c.date, 'fuel', numTxt(c.litres) + ' λίτρα' + (km != null ? ' στα ' + kmTxt(km, cat) : ''), { litres: c.litres, ...(km != null ? { km } : {}) })), text: 'Οχήματα: γέμισμα ' + vehName(a0), files: [] };
  }
  if (c.t === 'assetKm') {
    if (!isFinite(c.km) || c.km < 0) throw new Error('Γράψε τα χιλιόμετρα');
    return { state: put(withKm(a0, c.km, c.date), s, ev(a0.id, c.date, 'km', kmTxt(c.km, catOf(cfg, a0.cat)), { km: c.km })), text: 'Οχήματα: χιλιόμετρα ' + vehName(a0), files: [] };
  }
  if (c.t === 'assetDriver') {
    const a: Asset = { ...a0 }; if (c.driver) a.driver = c.driver; else delete a.driver;
    return { state: put(a, s, ev(a.id, c.date, 'assign', c.driver ? 'οδηγός: ' + driverText(s, c.driver) : 'χωρίς οδηγό')), text: 'Οχήματα: οδηγός ' + vehName(a0), files: [] };
  }
  if (c.t === 'assetState') {
    const why = (c.why || '').replace(/\s+/g, ' ').trim(); const was = a0.state;
    const a: Asset = { ...a0, state: c.state }; if (why && c.state !== 'ok') a.why = why; else delete a.why;
    const what: AssetEvent['what'] = c.state === 'ok' ? 'back' : c.state;
    return { state: put(a, s, ev(a.id, c.date, what, c.state === 'ok' ? (was === 'ok' ? undefined : why || undefined) : why || undefined)), text: 'Μητρώο: ' + nm + ' ' + STATE_TXT[c.state].toLowerCase(), files: [] };
  }
  if (c.t === 'assetGone') {
    const a: Asset = { ...a0, gone: c.date, state: 'writeoff' }; const why = (c.why || '').trim(); if (why) a.why = why;
    // κύριο όπλο ατόμου/στελέχους (sweep 17/11): φεύγει και από το Δυναμολόγιο, αλλιώς η Κατάσταση οπλισμού το έδειχνε ακόμα ΕΝΤΟΣ
    const lk = rowNow?.link; let st = s;
    if (lk?.k === 'person') st = run(st, { t: 'setWeapons', changes: [{ pid: lk.pid, weapon: '' }], what: 'μητρώο' }, ctx).state;
    else if (lk?.k === 'cadre') st = { ...st, cadreList: st.cadreList.map(x => { if (x.id !== lk.cid) return x; const { weapon: _w, ...rest } = x; return rest; }) };
    return { state: put(a, st, ev(a.id, c.date, 'writeoff', 'διαγράφηκε οριστικά' + (why ? ': ' + why : ''))), text: 'Μητρώο: διαγράφηκε ' + nm + (lk ? ' (βγήκε και από τον Οπλισμό του ' + holderText(s, lk) + ')' : ''), files: [] };
  }
  // χρέωση: το κύριο όπλο ατόμου μένει στο Δυναμολόγιο (Person.weapon), οπότε περνά από τις ίδιες εντολές με τον Οπλισμό
  const h = c.holder; const link = rowNow?.link; const isWeapon = catOf(cfg, a0.cat)?.kind === 'weapon';
  let st = s;
  if (link && !(h && sameHolder(h, link))) {
    // έφυγε από τον κάτοχο του Δυναμολογίου: ο αριθμός σβήνεται από εκεί (ένας κάτοχος, όχι δύο αλήθειες)
    if (link.k === 'person') st = run(st, { t: 'setWeapons', changes: [{ pid: link.pid, weapon: '' }], what: 'μητρώο' }, ctx).state;
    else st = { ...st, cadreList: st.cadreList.map(x => { if (x.id !== link.cid) return x; const { weapon: _w, ...rest } = x; return rest; }) };
  }
  const a: Asset = { ...a0 }; if (h) a.holder = h; else delete a.holder;
  if (link && !(h && sameHolder(h, link))) { delete a.rack; delete a.wpos; }
  if (h && isWeapon && !(link && sameHolder(h, link))) {
    if (h.k === 'person') { const p = st.people.find(x => x.id === h.pid); if (p && !weaponKey(p.weapon)) st = run(st, { t: 'setWeapons', changes: [{ pid: p.id, weapon: a.no, ...(a.type ? { wtype: a.type } : {}) }], what: 'μητρώο' }, ctx).state; }
    else if (h.k === 'cadre') { const q = st.cadreList.find(x => x.id === h.cid); if (q && !weaponKey(q.weapon)) st = { ...st, cadreList: st.cadreList.map(x => (x === q ? { ...x, weapon: a.no, ...(a.type ? { wtype: normWeapon(a.type) } : {}) } : x)) }; }
  }
  const to = h ? 'χρεώθηκε σε ' + holderText(st, h) : 'έγινε αχρέωτο';
  return { state: put(a, st, ev(a.id, c.date, 'assign', to)), text: 'Μητρώο: ' + nm + ' ' + to, files: [] };
}
// Εισαγωγή από αρχείο οπλισμού άλλης μονάδας: τίποτα δεν αλλάζει σε ό,τι υπάρχει ήδη (ίδιος αριθμός = παραλείπεται, άλλο κύριο όπλο = παραλείπεται)
function importWeapons(s: AppState, ap: WeaponApply, source: string, date: ISODate, ctx: Ctx): Result {
  let st = s; let prim = 0; const list = [...(s.assets || [])]; const log = [...(s.assetLog || [])]; let added = 0;
  const have = new Set(registry(s).filter(r => !r.a.gone).map(r => weaponKey(r.a.no)));
  for (const p of ap.primary) {
    const key = weaponKey(p.weapon); if (!key || have.has(key)) continue;
    if (p.owner.k === 'person') {
      const pid = p.owner.pid; const x = st.people.find(q => q.id === pid); if (!x || weaponKey(x.weapon)) continue;
      st = run(st, { t: 'setWeapons', changes: [{ pid, weapon: p.weapon, ...(p.wtype && !x.wtype ? { wtype: p.wtype } : {}), ...(p.rack && !x.rack ? { rack: p.rack } : {}), ...(p.wpos && !x.wpos ? { wpos: p.wpos } : {}) }], what: 'αρχείο οπλισμού' }, ctx).state;
    } else {
      const cid = p.owner.cid; const x = st.cadreList.find(q => q.id === cid); if (!x || weaponKey(x.weapon)) continue;
      st = { ...st, cadreList: st.cadreList.map(q => (q === x ? { ...q, weapon: p.weapon, ...(p.wtype && !q.wtype ? { wtype: normWeapon(p.wtype) } : {}), ...(p.rack && !q.rack ? { rack: p.rack } : {}), ...(p.wpos && !q.wpos ? { wpos: p.wpos } : {}) } : q)) };
    }
    have.add(key); prim++;
    if (p.rec) { const x = cleanAsset({ ...p.rec, holder: p.owner }, 'a' + ctx.newId()); list.push(x); log.push({ id: 'e' + ctx.newId(), aid: x.id, date, what: 'note', text: 'καταχωρήθηκε από αρχείο οπλισμού' }); }
  }
  for (const a of ap.assets) {
    const key = weaponKey(a.no); if (!key || !a.cat || have.has(key)) continue;
    const x = cleanAsset(a, 'a' + ctx.newId()); list.push(x); have.add(key); added++;
    log.push({ id: 'e' + ctx.newId(), aid: x.id, date, what: 'note', text: 'καταχωρήθηκε από αρχείο οπλισμού' });
  }
  if (!prim && !added) return { state: s, text: '', files: [] };
  return { state: { ...st, assets: list, assetLog: log }, text: 'Μητρώο: εισαγωγή από αρχείο οπλισμού ' + source + ' (' + prim + ' κύρια όπλα στο Δυναμολόγιο, ' + added + ' νέες εγγραφές)', files: [] };
}
function run(s: AppState, c: Command, ctx: Ctx): Result {
  const pm = seatMap(s);   // στρατιώτες και στελέχη με υπηρεσίες (ΕΠΟΠ/ΟΒΑ)
  switch (c.t) {
    case 'declare': {
      const { cmd } = c; const plan = planStatusChange(s, cmd, ctx.today);
      if (!cmd.pids.length) throw new Error('Δεν διάλεξες άτομο');
      if (cmd.open && !canOpen(cmd.type)) throw new Error('«Χωρίς λήξη» δηλώνονται μόνο ιατρικά, ΣΤΕΠ και νοσοκομείο');
      const kol = cmd.type === 'KOL'; const kNote = kol ? (cmd.note || '').trim() : '';
      if (kol && !kNote) throw new Error('Γράψε τι υπηρεσία είναι (π.χ. Υπηρεσία ΣΤΕΠ): φαίνεται στη Δύναμη και στο Σήμερα');
      // χωρίς λήξη: το «έως» είναι σήμερα (ή το «από») και προχωρά μόνο του κάθε μέρα (extendOpen)
      const open = !!cmd.open; const to = open ? (cmd.from > ctx.today ? cmd.from : ctx.today) : cmd.to;
      if (!open && cmd.to < cmd.from) throw new Error('Το «έως» είναι πριν από το «από»');
      const tm = checkTimes({ ...cmd, open });
      const pre = checkPre({ ...cmd, to });
      if (plan.blocked.length && !cmd.force) { const b = plan.blocked[0]; throw new Error(shortName(pm.get(b.pid)!) + ' δεν βγαίνει έξοδο ' + dm(b.date) + ': ' + b.reason); }
      // η ίδια δήλωση δεύτερη φορά (π.χ. διπλό κλικ): δεν γράφεται διπλή
      const twin = s.statuses.find(x => cmd.pids.includes(x.pid) && x.type === cmd.type && x.from === cmd.from && (open ? !!x.open : !x.open && x.to === cmd.to) && (TYPES[x.type].cat !== 'med' || sameMed(x, cmd, s.settings.lists)) && (!kol || ((x.note || '') === kNote && (x.fromTime || '') === (tm.fromTime || '') && (x.toTime || '') === (tm.toTime || ''))));
      const when = open ? 'από ' + dm(cmd.from) + ' χωρίς λήξη' : pre.leaveFrom ? range(pre.leaveFrom, cmd.to) + ' με προαναχώρηση ' + dm(cmd.from) + (tm.fromTime ? ' ' + tm.fromTime : '') : range(cmd.from, cmd.to);
      if (twin) throw new Error(shortName(pm.get(twin.pid)!) + ' έχει ήδη ' + (cmd.type === 'PUN' ? 'την ίδια ποινή' : statusLbl(cmd, s.settings.lists)) + ' ' + when);
      const drop = new Set(plan.cancels.map(x => x.id));
      let next: AppState = {
        ...s,
        statuses: [...s.statuses.filter(x => !drop.has(x.id)), ...plan.cancels.flatMap(x => splitOut(x, cmd.from, outCutTo(s, planTo(cmd)), ctx.newId)), ...cmd.pids.map(pid => {
          const st: Status = { id: ctx.newId(), pid, type: cmd.type, from: cmd.from, to };
          if (open) st.open = true;
          if (cmd.note) st.note = kol ? kNote : cmd.note;
          if (cmd.kind) st.kind = cmd.kind;
          if (kol) { if (cmd.minus) { st.minus = true; st.hkCol = kolColOf(cmd, s.settings.lists); } if (cmd.noOut) st.noOut = true; }
          Object.assign(st, tm, pre);
          if (cmd.top) st.top = nextTop(s.statuses, pid);
          const dest = cleanDest(cmd.dest); if (dest && TYPES[cmd.type].cat === 'abs') st.dest = dest;
          if (cmd.type === 'PUN') { st.kind = cmd.kind || PUN_KINDS[0]; if (cmd.by?.trim()) st.by = cmd.by.trim(); if (cmd.reason?.trim()) st.reason = cmd.reason.trim(); if (cmd.on) st.on = cmd.on; }
          if (isDeprivation(st)) st.days = daysBetween(cmd.from, cmd.to);   // οι ημέρες της ποινής· το «έως» μετακινείται στο apply
          return st;
        })]
      };
      plan.conflicts.forEach(x => { next = setGuard(next, x.date, x.k, null); });
      const verb = cmd.type === 'PUN' ? 'Ποινή (' + punLbl(cmd.kind || PUN_KINDS[0]) + ')' : 'Δηλώθηκε ' + statusLbl(cmd, s.settings.lists);
      return { state: next, text: verb + ' ' + when + ': ' + who(s, cmd.pids), files: plan.files.map(f => f.fn) };
    }
    case 'declareMany': {
      if (!c.cmds.length) throw new Error('Δεν διάλεξες κατάσταση');
      let next = s; const files: string[] = [], texts: string[] = [];
      for (const cmd of c.cmds) { const r = run(next, { t: 'declare', cmd }, ctx); next = r.state; files.push(...r.files); texts.push(r.text); }
      const c0 = c.cmds[0];
      const text = c.cmds.length === 1 ? texts[0] : 'Δηλώθηκαν ' + c.cmds.map(x => statusLbl(x, s.settings.lists)).join(' + ') + ' ' + (c0.open ? 'από ' + dm(c0.from) + ' χωρίς λήξη' : range(c0.from, c0.to)) + ': ' + who(s, c0.pids);
      return { state: next, text, files: [...new Set(files)] };
    }
    case 'outs': {
      // Κ-Ε1…Κ-Ε3: ο ίδιος έλεγχος και εδώ, όχι μόνο στην οθόνη
      // Τίποτα δεν απαγορεύεται πλήρως (Michael, 17/10): με force ο χρήστης είδε την προειδοποίηση και το επιβεβαίωσε
      if (!c.force) for (const x of c.changes) if (x.to) {
        const r = outBlock(s, c.date, x.pid);
        if (r) throw new Error(shortName(pm.get(x.pid)!) + ' δεν βγαίνει έξοδο: ' + r);
      }
      const pids = new Set(c.changes.map(x => x.pid));
      // έξοδος/ΔΝ πολλών ημερών: αλλάζει μόνο αυτή η μέρα, οι άλλες μένουν
      const hit = (x: Status) => pids.has(x.pid) && TYPES[x.type].cat === 'out' && x.from <= c.date && c.date <= x.to;
      let statuses = [...s.statuses.filter(x => !hit(x)), ...s.statuses.filter(hit).flatMap(x => splitOut(x, c.date, c.date, ctx.newId))];
      const wk = isSat(c.date) ? c.changes.filter(x => x.wk && x.to === 'DN') : [];
      // αυτόματοι εξοδούχοι: «Έξοδος» σε όποιον είχε «Μένει» και θα έβγαινε μόνος του σβήνει μόνο το «Μένει» (δεν γράφεται κατάσταση)
      const auto = !!c.auto && autoOn(s);
      const backAuto = auto ? c.changes.filter(x => x.to === 'OUT' && isStay(s, c.date, x.pid) && !s.statuses.some(y => y.pid === x.pid && hit(y)) && canAutoOut(s, c.date, x.pid)) : [];
      const added: Status[] = c.changes.filter(x => x.to && !backAuto.includes(x)).map(x => ({ id: ctx.newId(), pid: x.pid, type: x.to!, from: c.date, to: c.date, ...(wk.includes(x) ? { kind: WK } : {}) }));
      // ΔΝ ΣΚ (Michael, 18/10, 24/10): την Κυριακή μπαίνει μόνος του ΔΝ κι εκείνη τη μέρα, εκτός αν έχει ήδη έξοδο/ΔΝ,
      // λείπει, ή κάτι τον κρατά μέσα (υπηρεσία, ποινή…): τότε μένει η ΔΝ του Σαββάτου και γυρίζει Κυριακή πρωί.
      // Αν η άδειά του ξεκινά την Κυριακή, δεν γυρίζει: φεύγει για άδεια.
      // Όποιος δεν είναι πια ΔΝ ΣΚ το Σάββατο χάνει και τη ΔΝ της Κυριακής που είχε μπει μόνη της.
      const sun = addDays(c.date, 1); const kept: string[] = []; const leaving: string[] = [];
      if (isSat(c.date)) {
        const wkIds = new Set(wk.map(x => x.pid));
        statuses = statuses.filter(x => !(pids.has(x.pid) && !wkIds.has(x.pid) && isWk(x) && x.from === sun && x.to === sun));
        for (const x of wk) {
          const onSun = statusesOn(noNotes(statuses, s.settings.lists), x.pid, sun);
          if (onSun.some(y => TYPES[y.type].cat === 'out')) continue;
          if (onSun.some(y => TYPES[y.type].cat === 'abs' && y.from >= c.date)) { leaving.push(shortName(pm.get(x.pid)!)); continue; }
          if (onSun.some(y => isAway(y, s.settings.lists)) || outBlock(s, sun, x.pid)) { kept.push(shortName(pm.get(x.pid)!)); continue; }
          added.push({ id: ctx.newId(), pid: x.pid, type: 'DN', from: sun, to: sun, kind: WK });
        }
      }
      let outNotes = s.outNotes;
      if (c.notes?.length) {
        const day = { ...(s.outNotes?.[c.date] || {}) };
        for (const n of c.notes) { const v = norm(n.note).trim(); if (v) day[n.pid] = v; else delete day[n.pid]; }
        outNotes = { ...(s.outNotes || {}) }; if (Object.keys(day).length) outNotes[c.date] = day; else delete outNotes[c.date];
      }
      // «Μένει»: όποιος αφήνεται χωρίς έξοδο και θα έβγαινε μόνος του μπαίνει στο outStay· όποιος παίρνει έξοδο/ΔΝ βγαίνει από αυτό
      let outStay = s.outStay; const stays: string[] = [];
      if (auto) {
        const after = { ...s, statuses: [...statuses, ...added] };
        const mark = c.changes.filter(x => !x.to && canAutoOut(after, c.date, x.pid)).map(x => x.pid);
        if (mark.length) { outStay = withStay(outStay, c.date, mark, true); stays.push(...mark.map(pid => shortName(pm.get(pid)!))); }
        const clear = c.changes.filter(x => x.to && isStay(s, c.date, x.pid)).map(x => x.pid);
        if (clear.length) outStay = withStay(outStay, c.date, clear, false);
      }
      // ΔΝ που δεν ξέρουμε πότε γυρνά (η επόμενη μέρα δεν έχει δηλωθεί, χωρίς εκπαίδευση): το λέμε στο Ιστορικό και στην οθόνη
      const next = { ...s, statuses: [...statuses, ...added], outNotes, ...(outStay !== s.outStay ? { outStay } : {}) };
      const pend = new Map<string, string[]>();
      for (const x of c.changes) { const r = x.to === 'DN' ? returnOf(next, x.pid, c.date) : null; if (r?.pending) pend.set(r.why, [...(pend.get(r.why) || []), shortName(pm.get(x.pid)!)]); }
      const parts = [c.changes.length && c.changes.length + ' αλλαγές', stays.length && 'μένουν μέσα: ' + stays.join(', '), wk.length && 'ΔΝ ΣΚ ' + wk.length, kept.length && 'γυρίζουν Κυριακή πρωί: ' + kept.join(', '), leaving.length && 'άδεια από Κυριακή: ' + leaving.join(', '), ...[...pend].map(([why, who]) => why + ': ' + who.join(', ')), c.notes?.length && c.notes.length + ' παρατηρήσεις'].filter(Boolean);
      return { state: next, text: 'Εξοδούχοι ' + dm(c.date) + ': ' + parts.join(' · '), files: ['Εξοδούχοι-Παραμένοντες', HK()] };
    }
    case 'saveCadre': {
      const c0 = c.cadre; const last = normGreek(c0.last || '').trim(), first = normGreek(c0.first || '').trim();
      if (!last) throw new Error('Γράψε επώνυμο');
      const old = c0.id ? s.cadreList.find(x => x.id === c0.id) : undefined;
      const ro = withOrigin({ rank: (c0.rank || '').trim().replace(/\s+/g, ' ').toUpperCase(), origin: c0.origin }, s.settings.lists);
      const x: Cadre = { id: old?.id || 's' + ctx.newId(), rank: ro.rank, ...(ro.origin ? { origin: ro.origin } : {}), hk: c0.hk, last, first, active: c0.active ?? old?.active ?? true };
      if (c0.spec?.trim()) x.spec = itemName(c0.spec, 'specs'); if (c0.am?.trim()) x.am = c0.am.trim().toUpperCase();
      if (c0.phone?.trim()) x.phone = c0.phone.trim(); if (c0.role?.trim()) x.role = c0.role.trim();
      if (old?.pos != null) x.pos = old.pos;
      if (c0.eid?.trim()) x.eid = upper(c0.eid.trim().replace(/\s+/g, ' '));   // ειδικότητα (Δυναμολόγιο-Παρουσιολόγιο στελεχών)
      for (const k of ['iban', 'amka', 'afm', 'religion'] as const) if (old?.[k]) x[k] = old[k];   // έξτρα στοιχεία: αλλάζουν μόνο από το tab τους (setPersonal)
      // ΕΠΟΠ/ΟΒΑ με υπηρεσίες τον μήνα: αριθμός θέσης μία φορά (αρνητικός), και μένει ακόμα κι αν σβήσεις το όριο
      const mx = Math.floor(Number(c0.monthMax)); if (mx > 0) x.monthMax = mx;
      if (old?.pid != null) x.pid = old.pid; else if (mx > 0) x.pid = nextCadrePid(s.cadreList, s.gone);
      // όπλο στελέχους (ένοπλες θέσεις): ίδια κανονικοποίηση με τον Οπλισμό
      const wv = { weapon: normWeapon, wtype: (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().toUpperCase(), rack: normRack, wpos: normPos } as const;
      for (const f of ['weapon', 'wtype', 'rack', 'wpos'] as const) { const v = wv[f](c0[f]); if (v) x[f] = v; }
      // βγήκε εκτός δύναμης: φεύγει από τις υπηρεσίες από σήμερα και μετά (όπως ο στρατιώτης)
      let guards = s.guards;
      if (old?.active && !x.active && x.pid != null) for (const d of Object.keys(guards)) if (d >= ctx.today && Object.values(guards[d] || {}).includes(x.pid)) { const g = { ...guards[d] }; for (const k in g) if (g[k] === x.pid) delete g[k]; guards = { ...guards, [d]: g }; }
      // σε χειροκίνητη σειρά το νέο μπαίνει κάτω από τους ίδιους ή ανώτερους βαθμούς (μετά το μετακινεί όπου θέλει)
      const cadreList = old ? s.cadreList.map(y => (y === old ? x : y)) : isManualOrder(s.cadreList) ? insertCadre(s.cadreList, x) : [...s.cadreList, x];
      // νέα προέλευση γραμμένη με το χέρι: μένει στις Λίστες, όπως στον στρατιώτη
      const o = x.origin; const lists0 = s.settings.lists;
      const settings = o && !/[,"]/.test(o) && itemKey(o) !== itemKey(old?.origin || '') && !listRows(lists0, 'origins').some(r => itemKey(r.name) === itemKey(o)) ? { ...s.settings, lists: { ...lists0, origins: { ...(lists0?.origins || {}), add: [...(lists0?.origins?.add || []), { name: o }] } } } : s.settings;
      // βγήκε εκτός δύναμης με χρεωμένα: δεν ξεχρεώνονται μόνα τους (όπως στον στρατιώτη, heldNote)
      const heldC = old?.active && !x.active ? heldBy(registry(s), { k: 'cadre', cid: x.id }) : [];
      return { state: { ...s, cadreList, guards, settings }, text: (old ? 'Άλλαξαν τα στοιχεία στελέχους: ' : 'Νέο στέλεχος: ') + rankTxt(x) + ' ' + x.last + ' ' + x.first + (x.monthMax ? ' (υπηρεσίες ' + x.monthMax + ' τον μήνα)' : '') + (heldC.length ? ' · ΠΡΟΣΟΧΗ: χρεωμένα ' + itemsTxt(heldC) + '. Δεν παραδίδονται μόνα τους: ξεχρέωσέ τα από τον Οπλισμό ή το Μητρώο' : ''), files: guards !== s.guards ? [HK(), 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [HK()] };
    }
    case 'importCadres': {
      // κάθε στέλεχος περνά από το saveCadre (κανονικοποίηση, προέλευση, ΗΚΑΙ, σειρά)· IBAN/ΑΜΚΑ/ΑΦΜ μπαίνουν μετά, όπως στο setPersonal
      let st = s; let nAdd = 0, nUpd = 0;
      const personal = (id: string, src: Partial<Cadre>) => {
        const o = st.cadreList.find(x => x.id === id); if (!o) return;
        const q: Cadre = { ...o }; for (const k of PKEYS) { if (!(k in src)) continue; const v = normPersonal(k, src[k]); if (v) q[k] = v; else delete q[k]; }
        if (PKEYS.some(k => q[k] !== o[k])) st = { ...st, cadreList: st.cadreList.map(x => (x === o ? q : x)) };
      };
      for (const a of c.adds || []) {
        if (!String(a?.last || '').trim()) continue;
        const known = new Set(st.cadreList.map(x => x.id));
        const r = run(st, { t: 'saveCadre', cadre: { ...a, hk: a.hk || guessHk(a.rank || '', st.settings.lists, a.origin) } }, ctx);
        st = r.state; nAdd++;
        const nu = st.cadreList.find(x => !known.has(x.id)); if (nu) personal(nu.id, a);
      }
      for (const u of c.updates || []) {
        const old = st.cadreList.find(x => x.id === u.id); if (!old) continue;
        const r = run(st, { t: 'saveCadre', cadre: { ...old, ...u.patch } as Cadre }, ctx);
        st = r.state; personal(u.id, u.patch); nUpd++;
      }
      if (!nAdd && !nUpd) return { state: s, text: '', files: [] };
      return { state: st, text: 'Από Excel (' + c.source + '), στελέχη: ' + [nAdd && nAdd + (nAdd === 1 ? ' νέο' : ' νέα'), nUpd && nUpd + (nUpd === 1 ? ' αλλαγή' : ' αλλαγές')].filter(Boolean).join(', '), files: [HK()], source: 'excel' };
    }
    case 'importCadreAbs': {
      let st = s; let nAdd = 0, nUpd = 0, nDel = 0;
      for (const id of c.deletes || []) { if (!st.cadreAbs.some(a => a.id === id)) continue; st = { ...st, cadreAbs: st.cadreAbs.filter(a => a.id !== id) }; nDel++; }
      for (const u of c.updates || []) { const a = st.cadreAbs.find(x => x.id === u.id); if (!a) continue; const note = String(u.note || '').trim(); st = { ...st, cadreAbs: st.cadreAbs.map(x => { if (x !== a) return x; const { note: _o, ...rest } = x; return note ? { ...rest, note } : rest; }) }; nUpd++; }
      for (const a of c.adds || []) {
        if (!st.cadreList.some(x => x.id === a.cid) || !/^\d{4}-\d{2}-\d{2}$/.test(a.from || '') || !/^\d{4}-\d{2}-\d{2}$/.test(a.to || '') || a.to < a.from) continue;
        st = run(st, { t: 'addCadreAbs', abs: { cid: a.cid, kind: a.kind, from: a.from, to: a.to, ...(a.note ? { note: a.note } : {}) }, replace: true }, ctx).state; nAdd++;
      }
      if (!nAdd && !nUpd && !nDel) return { state: s, text: '', files: [] };
      return { state: st, text: 'Από Excel (' + c.source + '), καταστάσεις στελεχών: ' + [nAdd && nAdd + (nAdd === 1 ? ' νέα' : ' νέες'), nUpd && nUpd + (nUpd === 1 ? ' αλλαγή' : ' αλλαγές'), nDel && nDel + ' σβήστηκαν'].filter(Boolean).join(', '), files: [HK()], source: 'excel' };
    }
    case 'orderCadre': {
      const ids = new Set(c.ids); const by = new Map(s.cadreList.map(x => [x.id, x]));
      if (ids.size !== c.ids.length || c.ids.length !== s.cadreList.length || c.ids.some(id => !by.has(id))) throw new Error('Άλλαξε η λίστα των στελεχών, δοκίμασε ξανά');
      return { state: { ...s, cadreList: c.ids.map((id, pos) => ({ ...by.get(id)!, pos })) }, text: 'Άλλαξε η σειρά των στελεχών', files: [] };
    }
    case 'deleteCadre': {
      const r = dropPerson(s, { cid: c.id }, ctx.today);
      if (r.impact.blocked) throw new Error(r.impact.name + ': ' + r.impact.blocked);
      return { state: r.state, text: 'Διαγράφηκε το στέλεχος ' + r.impact.name, files: [HK(), 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'] };
    }
    case 'deletePerson': {
      const r = dropPerson(s, { pid: c.pid }, ctx.today);
      if (r.impact.blocked) throw new Error(r.impact.name + ': ' + r.impact.blocked);
      return { state: r.state, text: 'Διαγράφηκε ο ' + r.impact.name + ' (όχι «εκτός δύναμης»)', files: [HK(), 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'] };
    }
    case 'addCadreAbs': {
      const x = s.cadreList.find(y => y.id === c.abs.cid); if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
      if (c.abs.to < c.abs.from) throw new Error('Το «έως» είναι πριν από το «από»');
      const old = c.abs.id ? s.cadreAbs.find(a => a.id === c.abs.id) : undefined;
      if (c.abs.id && !old) throw new Error('Δεν βρέθηκε η κατάσταση');
      // μία κατάσταση τη μέρα (μία στήλη στην ΗΚΑΙ): η οθόνη ρωτά πριν, και με «replace» η νέα κόβει τις παλιές σε αυτές τις μέρες
      const clash = s.cadreAbs.filter(a => a !== old && a.cid === x.id && a.from <= c.abs.to && c.abs.from <= a.to);
      if (clash.length && !c.replace) throw new Error(x.last + ' έχει ήδη κατάσταση ' + dm(clash[0].from) + '–' + dm(clash[0].to));
      const abs: CadreAbs = { ...c.abs, id: old?.id || 'a' + ctx.newId() }; if (!abs.note) delete abs.note;
      const cut = clash.flatMap(a => {
        const parts: CadreAbs[] = [];
        if (a.from < abs.from) parts.push({ ...a, to: addDays(abs.from, -1) });
        if (a.to > abs.to) parts.push({ ...a, id: parts.length ? 'a' + ctx.newId() : a.id, from: addDays(abs.to, 1) });
        return parts;
      });
      const base = s.cadreAbs.filter(a => !clash.includes(a));
      const cadreAbs = old ? [...base.map(a => (a === old ? abs : a)), ...cut] : [...base, ...cut, abs];
      const lbl = cadreAbsOf(abs.kind, s.settings.lists)?.[1] || abs.kind;
      // «free»: οι υπηρεσίες του προγράμματος και οι θέσεις στρατιωτών μέσα στο διάστημα (από σήμερα) αδειάζουν στην ίδια εντολή (μία αναίρεση)
      let st: AppState = { ...s, cadreAbs }; const out = c.free ? cadreDutiesIn(s, x.id, abs.kind, abs.from, abs.to, ctx.today) : [];
      if (out.length) {
        const ids = new Set(out.filter(y => y.kind === 'duty').map(y => y.id));
        const gone = (s.cadreDuties || []).filter(y => ids.has(y.id));
        st = { ...st, cadreDuties: (s.cadreDuties || []).filter(y => !ids.has(y.id)) };
        for (const y of out) if (y.kind === 'seat') st = setGuard(st, y.date, y.k!, null);
        for (const y of gone) if (y.via && x.pid != null && st.guards[y.date]?.[y.via] === x.pid) st = setGuard(st, y.date, y.via, null);
      }
      return { state: st, text: 'Στέλεχος: ' + rankTxt(x) + ' ' + x.last + ', ' + inText(lbl) + ' ' + range(abs.from, abs.to) + (old ? ' (αλλαγή)' : '') + (clash.length ? ', στη θέση ' + (clash.length === 1 ? 'άλλης' : clash.length + ' άλλων') : '') + (out.length ? ', βγήκε από ' + out.length + (out.length === 1 ? ' υπηρεσία' : ' υπηρεσίες') : ''), files: out.length ? [HK(), 'Υπηρεσίες'] : [HK()] };
    }
    case 'deleteCadreAbs': {
      const a = s.cadreAbs.find(y => y.id === c.id); if (!a) throw new Error('Δεν βρέθηκε η κατάσταση');
      const x = s.cadreList.find(y => y.id === a.cid);
      return { state: { ...s, cadreAbs: s.cadreAbs.filter(y => y !== a) }, text: 'Διαγράφηκε κατάσταση στελέχους' + (x ? ': ' + rankTxt(x) + ' ' + x.last : ''), files: [HK()] };
    }
    case 'saveCadreGrant': {
      const x = s.cadreList.find(y => y.id === c.grant.cid); if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
      const g = c.grant; const days = Math.round(+g.days * 100) / 100;
      if (!isFinite(days) || days === 0) throw new Error('Γράψε πόσες μέρες (όχι 0)');
      if (!Number.isInteger(g.year) || g.year < 2000 || g.year > 2100) throw new Error('Δεν είναι σωστή η χρονιά');
      if (g.kind !== 'start' && g.quota === 'apal') throw new Error('Οι απαλλαγές έχουν μόνο «Αρχικό υπόλοιπο»');
      const old = g.id ? (s.cadreGrants || []).find(y => y.id === g.id) : undefined;
      if (g.id && !old) throw new Error('Δεν βρέθηκε η εγγραφή');
      const grant: CadreGrant = { ...g, days, id: old?.id || 'g' + ctx.newId() }; if (!grant.note?.trim()) delete grant.note; else grant.note = grant.note.trim();
      const list = s.cadreGrants || [];
      const what = g.kind === 'start' ? 'αρχικό υπόλοιπο απαλλαγών' : g.kind === 'carry' ? 'υπόλοιπο από πέρσι' : 'έξτρα άδεια';
      return { state: { ...s, cadreGrants: old ? list.map(y => (y === old ? grant : y)) : [...list, grant] }, text: 'Στέλεχος: ' + rankTxt(x) + ' ' + x.last + ', ' + what + ' ' + days + (g.kind === 'start' ? '' : ' μέρες') + ' (' + g.year + ')', files: [] };
    }
    case 'deleteCadreGrant': {
      const g = (s.cadreGrants || []).find(y => y.id === c.id); if (!g) throw new Error('Δεν βρέθηκε η εγγραφή');
      const x = s.cadreList.find(y => y.id === g.cid);
      return { state: { ...s, cadreGrants: (s.cadreGrants || []).filter(y => y !== g) }, text: 'Διαγράφηκε εγγραφή άδειας/απαλλαγών' + (x ? ': ' + rankTxt(x) + ' ' + x.last : ''), files: [] };
    }
    case 'setCadreNoDuty': {
      const x = s.cadreList.find(y => y.id === c.cid); if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
      if (c.to < c.from) throw new Error('Το «έως» είναι πριν από το «από»');
      return { state: { ...s, cadreNoDuty: setNoDuty(s.cadreNoDuty || [], x.id, c.from, c.to, c.note, () => 'n' + ctx.newId()) }, text: 'Στέλεχος: ' + rankTxt(x) + ' ' + x.last + ', δεν θέλει υπηρεσία ' + range(c.from, c.to), files: [] };
    }
    case 'deleteCadreNoDuty': {
      const g = (s.cadreNoDuty || []).find(y => y.id === c.id); if (!g) throw new Error('Δεν βρέθηκε η εγγραφή');
      const x = s.cadreList.find(y => y.id === g.cid);
      return { state: { ...s, cadreNoDuty: (s.cadreNoDuty || []).filter(y => y !== g) }, text: 'Διαγράφηκε «δεν θέλει υπηρεσία»' + (x ? ': ' + rankTxt(x) + ' ' + x.last : ''), files: [] };
    }
    case 'clearCadrePlan': {
      const x = s.cadreList.find(y => y.id === c.cid); if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
      if (c.to < c.from) throw new Error('Το «έως» είναι πριν από το «από»');
      const r = clearRange(s, x.id, c.from, c.to, () => 'a' + ctx.newId());
      if (!r.changedAbs && !r.changedNoDuty) throw new Error('Δεν υπάρχει κατάσταση σε αυτές τις μέρες');
      return { state: { ...s, ...(r.changedAbs ? { cadreAbs: r.cadreAbs } : {}), ...(r.changedNoDuty ? { cadreNoDuty: r.cadreNoDuty } : {}) }, text: 'Στέλεχος: ' + rankTxt(x) + ' ' + x.last + ', σβήστηκαν οι καταστάσεις ' + range(c.from, c.to), files: r.changedAbs ? [HK()] : [] };
    }
    case 'saveCadreDuty': {
      const d = c.duty; const x = s.cadreList.find(y => y.id === d.cid); if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
      const sv = serviceOf(dutyCfgOf(s.settings), d.svc); if (!sv) throw new Error('Δεν βρέθηκε η υπηρεσία (Ρυθμίσεις › Υπηρεσίες στελεχών)');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date)) throw new Error('Λάθος ημερομηνία');
      const list = s.cadreDuties || [];
      const old = d.id ? list.find(y => y.id === d.id) : list.find(y => y.date === d.date && y.svc === d.svc && y.cid === d.cid);   // ίδιο άτομο, ίδια υπηρεσία, ίδια μέρα: αντικαθίσταται
      const why = d.why?.trim();
      const duty: CadreDuty = { id: old?.id || 'd' + ctx.newId(), date: d.date, svc: d.svc, cid: d.cid, ...(d.auto ? { auto: true } : {}), ...(why ? { why } : {}) };
      return { state: { ...s, cadreDuties: old ? list.map(y => (y === old ? duty : y)) : [...list, duty] }, text: 'Υπηρεσία στελέχους: ' + rankTxt(x) + ' ' + x.last + ', ' + sv.svc.name + ' ' + dm(d.date) + (why ? ' (' + why + ')' : ''), files: sv.svc.hkCol ? [HK()] : [] };
    }
    case 'deleteCadreDuty': {
      const g = (s.cadreDuties || []).find(y => y.id === c.id); if (!g) throw new Error('Δεν βρέθηκε η υπηρεσία');
      const x = s.cadreList.find(y => y.id === g.cid); const sv = serviceOf(dutyCfgOf(s.settings), g.svc);
      return { state: { ...s, cadreDuties: (s.cadreDuties || []).filter(y => y !== g) }, text: 'Διαγράφηκε υπηρεσία στελέχους' + (x ? ': ' + rankTxt(x) + ' ' + x.last : '') + ', ' + (sv?.svc.name || g.svc) + ' ' + dm(g.date), files: sv?.svc.hkCol ? [HK()] : [] };
    }
    case 'setCadreDuties': {
      const dels = new Set(c.del); const list = (s.cadreDuties || []).filter(y => !dels.has(y.id));
      const cfg = dutyCfgOf(s.settings); const ids = new Set(s.cadreList.map(y => y.id));
      const adds: CadreDuty[] = [];
      for (const d of c.add) {
        const sv = serviceOf(cfg, d.svc); if (!sv || !ids.has(d.cid) || !/^\d{4}-\d{2}-\d{2}$/.test(d.date)) throw new Error('Λάθος υπηρεσία, στέλεχος ή ημερομηνία');
        const dup = [...list, ...adds].findIndex(y => y.date === d.date && y.svc === d.svc && y.cid === d.cid); const why = d.why?.trim();
        const duty: CadreDuty = { id: 'd' + ctx.newId(), date: d.date, svc: d.svc, cid: d.cid, ...(d.auto ? { auto: true } : {}), ...(why ? { why } : {}) };
        if (dup >= 0 && dup < list.length) list[dup] = { ...duty, id: list[dup].id }; else if (dup < 0) adds.push(duty);
      }
      // θέσεις μόνο για στελέχη (Michael, 24/11): γράφονται στις Υπηρεσίες όπως όταν διαλέγεις στέλεχος με το χέρι, μόνο σε κενές θέσεις
      let guards = s.guards; let cadreList = s.cadreList; const sd = new Set<string>();
      for (const x of c.seats || []) {
        const cd = cadreList.find(y => y.id === x.cid); if (!cd || !postBy(s, x.k) || !/^\d{4}-\d{2}-\d{2}$/.test(x.date) || guards[x.date]?.[x.k]) continue;
        let pid = cd.pid; if (pid == null) { pid = nextCadrePid(cadreList); cadreList = cadreList.map(y => (y === cd ? { ...cd, pid } : y)); }
        guards = { ...guards, [x.date]: { ...(guards[x.date] || {}), [x.k]: pid } }; sd.add(x.date);
      }
      if (!dels.size && !adds.length && !sd.size) throw new Error('Δεν υπάρχει αλλαγή');
      const hk = [...c.add.map(d => d.svc), ...(s.cadreDuties || []).filter(y => dels.has(y.id)).map(y => y.svc)].some(id => serviceOf(cfg, id)?.svc.hkCol);
      return { state: { ...s, cadreDuties: [...list, ...adds], ...(sd.size ? { guards, cadreList } : {}) }, text: 'Υπηρεσίες στελεχών: ' + c.text, files: [...(hk || sd.size ? [HK()] : []), ...[...sd].sort().map(d => 'Υπηρεσίες ' + dm(d))] };
    }
    case 'setCadreDutyOf': {
      const x = s.cadreList.find(y => y.id === c.cid); if (!x) throw new Error('Δεν βρέθηκε το στέλεχος');
      const p = c.person && cleanPerson(c.person); const rest = { ...(s.cadreDutyOf || {}) }; if (p) rest[x.id] = p; else delete rest[x.id];
      return { state: { ...s, cadreDutyOf: rest }, text: 'Στέλεχος: ' + rankTxt(x) + ' ' + x.last + ', στοιχεία υπηρεσιών' + (p ? '' : ' (καθαρίστηκαν)'), files: [] };
    }
    case 'renameAssetType': {
      const to = String(c.to ?? '').replace(/\s+/g, ' ').trim(); const from = String(c.from ?? '').replace(/\s+/g, ' ').trim();
      if (!to) throw new Error('Γράψε το νέο όνομα του τύπου');
      const cfg = assetCfgOf(s.settings); const cat = catOf(cfg, c.cat); if (!cat) throw new Error('Δεν βρέθηκε η κατηγορία');
      const fk = normGreek(from); const i = cat.types.findIndex(x => normGreek(x) === fk); if (i < 0) throw new Error('Δεν βρέθηκε ο τύπος «' + from + '»');
      if (normGreek(to) !== fk && cat.types.some(x => normGreek(x) === normGreek(to))) throw new Error('Υπάρχει ήδη ο τύπος «' + to + '» στην κατηγορία');
      const cats = cfg.cats.map(x => (x === cat ? { ...x, types: x.types.map((t, j) => (j === i ? to : t)) } : x));
      const hit = (a: { type?: string }) => normGreek(a.type) === fk;
      let n = 0; const assets = (s.assets || []).map(a => (a.cat === cat.id && hit(a) && a.type !== to ? (n++, { ...a, type: to }) : a));
      // κύριο όπλο ατόμων/στελεχών (εικονικές γραμμές του Μητρώου): όπλα μόνο, ο τύπος γράφεται κεφαλαία όπως στο setWeapons
      const wt = cat.kind === 'weapon'; const fk0 = itemKey(from); const up = to.toUpperCase(); const hw = (x: { wtype?: string }) => wt && normGreek(x.wtype) === fk && x.wtype !== up;
      const people = s.people.map(p => (hw(p) ? (n++, { ...p, wtype: up }) : p)); const cadreList = s.cadreList.map(p => (hw(p) ? (n++, { ...p, wtype: up }) : p));
      // λίστα «Τύποι όπλων»: αλλιώς ο παλιός τύπος ξαναμπαίνει ως αυτόματη κατηγορία «wt:…» και μένει στα dropdown του Οπλισμού
      let lists = s.settings.lists;
      if (wt) {
        const u = lists?.weaponTypes || {}; const add = u.add || []; const hide = u.hide || []; const nk = itemKey(to); const nn = itemName(to, 'weaponTypes');
        const ra = add.findIndex(y => itemKey(y.name || '') === fk0); const isBase = LIST_BASE.weaponTypes.some(y => itemKey(y) === fk0);
        if (ra >= 0 || isBase) {
          const baseTo = LIST_BASE.weaponTypes.some(y => itemKey(y) === nk);
          let add2 = ra >= 0 ? add.filter((_, j) => j !== ra) : [...add]; let hide2 = ra >= 0 ? [...hide] : hide.some(h => itemKey(h) === fk0) ? [...hide] : [...hide, LIST_BASE.weaponTypes.find(y => itemKey(y) === fk0)!];
          if (baseTo) hide2 = hide2.filter(h => itemKey(h) !== nk);
          else if (!add2.some(y => itemKey(y.name || '') === nk)) add2 = ra >= 0 ? [...add2.slice(0, ra), { ...add[ra], name: nn }, ...add2.slice(ra)] : [...add2, { name: nn }];
          lists = { ...lists, weaponTypes: { ...u, add: add2, hide: hide2 } };
        }
      }
      return { state: { ...s, settings: { ...s.settings, ...(lists !== s.settings.lists ? { lists } : {}), assets: { ...s.settings.assets, cats } }, assets: s.assets ? assets : s.assets, people, cadreList }, text: 'Μητρώο: ο τύπος «' + from + '» της κατηγορίας ' + cat.name + ' έγινε «' + to + '»' + (n ? ' (' + n + ' εγγραφές)' : ''), files: [] };
    }
    case 'saveAsset': case 'assetBulk': case 'assetMaint': case 'assetState': case 'assetHolder': case 'assetGone': case 'deleteAsset': case 'assetFuel': case 'assetKm': case 'assetDriver': return assetCmd(s, c, ctx);
    case 'addRequest': case 'updateRequest': {
      const p = pm.get(c.req.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      const lv = c.req.leave;
      const text = reqText(c.req.text || ''); if (!text && !lv) throw new Error('Γράψε τι αιτείται');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(c.req.date || '')) throw new Error('Διάλεξε ημερομηνία για την αίτηση');
      if (lv && (!/^\d{4}-\d{2}-\d{2}$/.test(lv.from || '') || !/^\d{4}-\d{2}-\d{2}$/.test(lv.to || ''))) throw new Error('Διάλεξε από πότε έως πότε είναι η άδεια');
      if (lv && lv.to < lv.from) throw new Error('Το «έως» είναι πριν από το «από»');
      const tm = lv ? checkTimes({ type: lv.type === 'HON' ? 'HON' : 'LEAVE', from: lv.from, to: lv.to, fromTime: lv.fromTime, toTime: lv.toTime }) : {};
      const pre = lv ? checkPre({ type: lv.type === 'HON' ? 'HON' : 'LEAVE', from: lv.from, to: lv.to, leaveFrom: lv.leaveFrom }) : {};
      const old = c.t === 'updateRequest' ? s.requests.find(x => x.id === c.req.id) : undefined;
      if (c.t === 'updateRequest' && !old) throw new Error('Δεν βρέθηκε η αίτηση');
      if (old?.decision) throw new Error('Η αίτηση έχει ήδη ' + (old.decision === 'ok' ? 'εγκριθεί' : 'απορριφθεί') + '. Αναίρεσε πρώτα την απόφαση.');
      const req: PersonRequest = { id: old?.id || 'r' + ctx.newId(), pid: p.id, date: c.req.date, text };
      if (lv) req.leave = { type: lv.type === 'HON' ? 'HON' : 'LEAVE', ...(lv.type !== 'HON' && lv.kind ? { kind: lv.kind } : {}), from: lv.from, to: lv.to, ...tm, ...pre, ...(cleanDest(lv.dest) ? { dest: cleanDest(lv.dest) } : {}) };
      if (old?.old) req.old = true;
      const same = (x: PersonRequest) => x.pid === req.pid && x.date === req.date && x.text === req.text && JSON.stringify(x.leave || null) === JSON.stringify(req.leave || null);
      // διπλό κλικ στην αποθήκευση: η ίδια αίτηση δεν γράφεται δεύτερη φορά
      if (!old && s.requests.some(same)) throw new Error(shortName(p) + ' έχει ήδη αυτή την αίτηση στις ' + dm(req.date));
      const requests = old ? s.requests.map(x => (x === old ? req : x)) : [...s.requests, req];
      const what = req.leave ? 'άδεια ' + rangeHm(req.leave, dm) + (text ? ', ' + text : '') : text;
      return { state: { ...s, requests }, text: (old ? 'Άλλαξε αίτηση: ' : 'Αίτηση: ') + shortName(p) + ' – ' + what + ' (' + dm(req.date) + ')', files: [HK()] };
    }
    case 'deleteRequest': {
      const r = s.requests.find(x => x.id === c.id); if (!r) throw new Error('Δεν βρέθηκε η αίτηση');
      const p = pm.get(r.pid);
      // εγκεκριμένη αίτηση άδειας: φεύγει μαζί και η άδεια που έγινε από αυτή
      const st = r.sid ? s.statuses.find(x => x.id === r.sid) : undefined;
      return { state: { ...s, requests: s.requests.filter(x => x !== r), statuses: st ? s.statuses.filter(x => x !== st) : s.statuses }, text: 'Διαγράφηκε αίτηση' + (p ? ': ' + shortName(p) : '') + ' – ' + (r.leave ? 'άδεια ' + range(r.leave.from, r.leave.to) : r.text) + (st ? ', μαζί με την άδεια' : ''), files: st ? [HK(), 'Άδειες'] : [HK()] };
    }
    case 'decideRequest': {
      // κάθε αίτηση εγκρίνεται ή απορρίπτεται (1/11)· η αίτηση άδειας γίνεται και άδεια, η άλλη κρατά μόνο την απόφαση και την ημερομηνία της
      const r = s.requests.find(x => x.id === c.id); if (!r) throw new Error('Δεν βρέθηκε η αίτηση');
      const p = pm.get(r.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      const lv = r.leave; const what = lv ? 'άδειας ' : ''; const of = shortName(p) + (lv ? ' (' + range(lv.from, lv.to) + ')' : ': ' + r.text);
      if (c.ok === null) {
        const st = r.sid ? s.statuses.find(x => x.id === r.sid) : undefined;
        const nr: PersonRequest = { ...r }; delete nr.decision; delete nr.decided; delete nr.sid;
        return { state: { ...s, requests: s.requests.map(x => (x === r ? nr : x)), statuses: st ? s.statuses.filter(x => x !== st) : s.statuses }, text: 'Αναίρεση απόφασης για την αίτηση ' + what + 'του ' + (lv ? shortName(p) : of) + (st ? ': η άδεια ' + range(st.from, st.to) + ' βγήκε' : ''), files: st ? [HK(), 'Άδειες'] : [HK()] };
      }
      if (r.decision) throw new Error('Η αίτηση έχει ήδη ' + (r.decision === 'ok' ? 'εγκριθεί' : 'απορριφθεί') + '. Αναίρεσε πρώτα την απόφαση.');
      // η απόφαση γράφεται στην ΗΚΑΙ της μέρας που πατήθηκε (όχι πριν από την ίδια την αίτηση)
      const decided = r.date > ctx.today ? r.date : ctx.today;
      const decide = (extra: Partial<PersonRequest> = {}) => s.requests.map(x => (x === r ? { ...r, decision: c.ok ? 'ok' as const : 'no' as const, decided, ...extra } : x));
      if (!c.ok || !lv) return { state: { ...s, requests: decide() }, text: (c.ok ? 'Εγκρίθηκε' : 'Απορρίφθηκε') + ' η αίτηση ' + what + 'του ' + of, files: [HK()] };
      // η ίδια άδεια έχει ήδη δηλωθεί απευθείας (Λ3): δένεται με την αίτηση, δεν γίνεται δεύτερη
      const same = sameLeave(s, r);
      if (same) {
        return { state: { ...s, statuses: s.statuses.map(x => (x === same ? { ...x, req: r.id } : x)), requests: decide({ sid: same.id }) }, text: 'Εγκρίθηκε η αίτηση άδειας του ' + of + ': η άδεια υπήρχε ήδη, δένεται με την αίτηση', files: [HK(), 'Άδειες'] };
      }
      // εγκρίθηκε: ίδια δήλωση με το «Δήλωσε κατάσταση» (ίδιοι έλεγχοι, βγαίνει από υπηρεσίες και εξόδους)
      const d = run(s, { t: 'declare', cmd: { ...leaveCmdOf(r)!, ...(c.top ? { top: true } : {}) } }, ctx);
      const had = new Set(s.statuses.map(x => x.id));
      const st = d.state.statuses.find(x => !had.has(x.id) && x.pid === p.id && x.type === lv.type && x.from === lv.from);
      if (!st) throw new Error('Δεν έγινε η άδεια');
      const statuses = d.state.statuses.map(x => (x === st ? { ...x, req: r.id } : x));
      return { ...d, state: { ...d.state, statuses, requests: decide({ sid: st.id }) }, text: 'Εγκρίθηκε η αίτηση άδειας του ' + of, files: [...new Set([HK(), ...d.files])] };
    }
    case 'setPersonMove': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      if (c.date && !/^\d{4}-\d{2}-\d{2}$/.test(c.date)) throw new Error('Λάθος ημερομηνία');
      const q: Person = { ...p }; if (c.date) q[c.field] = c.date; else delete q[c.field];
      const what = c.field === 'inOn' ? '1. Εγγραφές' : '2. Διαγραφές';
      return { state: { ...s, people: s.people.map(x => (x === p ? q : x)) }, text: HK() + ' ' + what + ': ' + shortName(p) + (c.date ? ' στις ' + dm(c.date) : ', να μη γραφτεί'), files: [HK()] };
    }
    case 'setPunInfo': {
      const st = s.statuses.find(x => x.id === c.id); if (!st || st.type !== 'PUN') throw new Error('Δεν βρέθηκε η ποινή');
      const next: Status = { ...st, on: c.on || undefined, by: c.by.trim() || undefined, reason: c.reason.trim() || undefined };
      (['on', 'by', 'reason'] as const).forEach(k => { if (next[k] === undefined) delete next[k]; });
      return { state: { ...s, statuses: s.statuses.map(x => (x === st ? next : x)) }, text: 'Στοιχεία ποινής: ' + shortName(pm.get(st.pid)!) + (next.by ? ', από ' + next.by : '') + (next.reason ? ', διότι ' + next.reason : ''), files: [] };
    }
    case 'setLeaveTop': {
      const st = s.statuses.find(x => x.id === c.id); if (!st || !(TYPES[st.type].cat === 'abs' || st.type === 'NOS')) throw new Error('Δεν βρέθηκε η άδεια');
      const top = nextTop(s.statuses, st.pid);
      return { state: { ...s, statuses: s.statuses.map(x => (x === st ? { ...x, top } : x)) }, text: 'Στα πλέγματα φαίνεται ' + statusLbl(st, s.settings.lists).toLowerCase() + ' ' + range(lvStart(st), st.to) + ' του ' + shortName(pm.get(st.pid)!) + ' (επικάλυψη αδειών)', files: [leaveFile(st), HK()] };
    }
    case 'setTimes': {
      const st = s.statuses.find(x => x.id === c.id); if (!st || !hasTimes(st.type)) throw new Error('Δεν βρέθηκε η καταχώρηση');
      // προαναχώρηση: preFrom = η μέρα που φεύγει· κενό = καμία προαναχώρηση (η άδεια ξεκινά την επίσημη μέρα)· λείπει = δεν αλλάζει
      let base: Status = st;
      if (c.preFrom !== undefined && (st.type === 'LEAVE' || st.type === 'HON')) {
        const pre = c.preFrom ? checkPre({ type: st.type, from: c.preFrom, to: st.to, leaveFrom: lvStart(st) }) : {};
        base = { ...st, from: pre.leaveFrom ? c.preFrom : lvStart(st) }; delete base.leaveFrom; if (pre.leaveFrom) base.leaveFrom = pre.leaveFrom;
      }
      const tm = checkTimes({ ...base, fromTime: c.fromTime, toTime: c.toTime });
      const next: Status = { ...base, ...tm };
      if (!tm.fromTime) delete next.fromTime;
      if (!tm.toTime) delete next.toTime;
      if (c.dest !== undefined && TYPES[st.type].cat === 'abs') { const d = cleanDest(c.dest); if (d) next.dest = d; else delete next.dest; }
      // υπηρεσίες που δεν γίνονται πια με τις νέες ώρες: η θέση μένει κενή, όπως στη δήλωση
      const plan = planStatusChange({ ...s, statuses: s.statuses.filter(x => x !== st) }, { type: st.type, pids: [st.pid], from: next.from, to: st.to, ...tm }, ctx.today);
      let out: AppState = { ...s, statuses: s.statuses.map(x => (x === st ? next : x)) };
      plan.conflicts.forEach(x => { out = setGuard(out, x.date, x.k, null); });
      const t = timesTxt(next), lv = TYPES[st.type].cat === 'abs';
      const dt = lv && (next.dest || '') !== (st.dest || '') ? (next.dest ? ', κατεύθυνση ' + next.dest : ', χωρίς κατεύθυνση') : '';
      return { state: out, text: 'Ώρες ' + (lv ? 'άδειας' : TYPES[st.type].label) + ' ' + range(lvStart(next), next.to) + ' του ' + shortName(pm.get(st.pid)!) + ': ' + (t || 'χωρίς ώρες') + dt, files: [leaveFile(st), ...plan.files.filter(f => f.fn.startsWith('Υπηρεσίες')).map(f => f.fn)] };
    }
    case 'endStatus': {
      const st = s.statuses.find(x => x.id === c.id); if (!st) throw new Error('Δεν βρέθηκε η καταχώρηση');
      const y = addDays(ctx.today, -1);
      const statuses = st.from > y ? s.statuses.filter(x => x !== st) : s.statuses.map(x => { if (x !== st) return x; const n = { ...x, to: y }; delete n.open; delete n.days; return n; });
      return { state: { ...s, statuses }, text: 'Τέλος από σήμερα: ' + (st.type === 'PUN' ? 'ποινή' : statusLbl(st, s.settings.lists)) + ' του ' + shortName(pm.get(st.pid)!), files: [st.type === 'PUN' ? 'Ποινές' : st.type === 'KOL' ? HK() : 'Ιατρικά'] };
    }
    case 'deleteStatus': {
      const st = s.statuses.find(x => x.id === c.id); if (!st) throw new Error('Δεν βρέθηκε η καταχώρηση');
      return { state: { ...s, statuses: s.statuses.filter(x => x !== st) }, text: 'Διαγράφηκε (μπήκε λάθος): ' + (st.type === 'PUN' ? 'ποινή' : statusLbl(st, s.settings.lists)) + ' ' + (st.open ? 'από ' + dm(st.from) + ' χωρίς λήξη' : range(st.from, st.to)) + ' του ' + shortName(pm.get(st.pid)!), files: [st.type === 'PUN' ? 'Ποινές' : leaveFile(st), HK()] };
    }
    case 'replaceStatus': {
      const st = s.statuses.find(x => x.id === c.id); if (!st) throw new Error('Δεν βρέθηκε η καταχώρηση');
      const leave = TYPES[st.type].cat === 'abs';
      if (!RECORD_CATS.includes(TYPES[st.type].cat) && st.type !== 'KOL' && !leave) throw new Error('Διορθώνονται εδώ μόνο ιατρικά, ποινές και άδειες');
      if (!c.cmds.length) throw new Error('Δεν διάλεξες κατάσταση');
      const base: AppState = { ...s, statuses: s.statuses.filter(x => x !== st) };
      const r = run(base, c.cmds.length > 1 ? { t: 'declareMany', cmds: c.cmds } : { t: 'declare', cmd: c.cmds[0] }, ctx);
      const was = (st.type === 'PUN' ? 'ποινή (' + punLbl(st.kind || PUN_KINDS[0]) + ')' : statusLbl(st, s.settings.lists)) + ' ' + (st.open ? 'από ' + dm(st.from) + ' χωρίς λήξη' : range(lvStart(st), st.to));
      // άδεια από αίτηση (Λ9): η σύνδεση με την αίτηση μένει, στη νέα άδεια
      let state = r.state;
      if (leave && st.req) {
        const had = new Set(base.statuses.map(x => x.id)); const ns = state.statuses.find(x => !had.has(x.id) && TYPES[x.type].cat === 'abs');
        if (ns) state = { ...state, statuses: state.statuses.map(x => (x === ns ? { ...x, req: st.req } : x)), requests: state.requests.map(q => (q.id === st.req ? { ...q, sid: ns.id } : q)) };
      }
      return { state, text: 'Διόρθωση: ' + r.text + ' (ήταν ' + was + ')', files: [...new Set([st.type === 'PUN' ? 'Ποινές' : leaveFile(st), ...r.files, ...(leave ? [HK()] : [])])] };
    }
    case 'cancelLeave': {
      const st = s.statuses.find(x => x.id === c.id); if (!st || !hasTimes(st.type)) throw new Error('Δεν βρέθηκε η άδεια');
      // από εγκεκριμένη αίτηση: η αίτηση μένει εγκεκριμένη, χωρίς άδεια (δεν γράφεται πια στην ΗΚΑΙ ως άδεια)
      const requests = s.requests.map(r => { if (r.sid !== st.id) return r; const n = { ...r }; delete n.sid; return n; });
      return { state: { ...s, statuses: s.statuses.filter(x => x !== st), requests }, text: (TYPES[st.type].cat === 'abs' ? 'Ακυρώθηκε η ' : 'Διαγράφηκε η ') + (st.type === 'LEAVE' ? leavePhrase(st) : TYPES[st.type].long).toLowerCase() + ' ' + range(st.from, st.to) + ' του ' + shortName(pm.get(st.pid)!), files: [leaveFile(st), HK()] };
    }
    case 'endLeave': {
      const st = s.statuses.find(x => x.id === c.id); if (!st || !hasTimes(st.type)) throw new Error('Δεν βρέθηκε η άδεια');
      const abs = TYPES[st.type].cat === 'abs', tn = timeNames(st.type);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date)) throw new Error('Λάθος ημερομηνία');
      const t = normTime(c.time); if (t == null) throw new Error('Η ώρα ' + tn.toG + ' «' + c.time + '» δεν διαβάζεται. Γράψε π.χ. 22:00.');
      const was = st.open ? 'χωρίς λήξη' : 'έως ' + dm(st.to) + (st.toTime ? ' ' + st.toTime : '');
      if (c.date < st.from || (c.date === st.from && st.fromTime && t && mins(t) <= mins(st.fromTime))) throw new Error((abs ? 'Η άδεια' : 'Η ' + TYPES[st.type].long.toLowerCase()) + ' ξεκινά ' + dm(st.from) + (st.fromTime ? ' ' + st.fromTime : '') + (abs ? '. Αν δεν έφυγε καθόλου, πάτα «Ακύρωση άδειας».' : '. Αν μπήκε λάθος, πάτα «Διαγραφή».'));
      // ίδια ή μεταγενέστερη επιστροφή: δεν είναι διακοπή (για παράταση άλλαξε την άδεια)
      if (!st.open && (c.date > st.to || (c.date === st.to && (!t || (!!st.toTime && mins(t) >= mins(st.toTime)))))) throw new Error((abs ? 'Η άδεια' : 'Η ' + TYPES[st.type].long.toLowerCase()) + ' είναι ήδη ' + was + '. Διάλεξε νωρίτερη ' + tn.to + '.');
      const n: Status = { ...st, to: c.date }; delete n.open; delete n.days;
      if (t) n.toTime = t; else delete n.toTime;
      return { state: { ...s, statuses: s.statuses.map(x => (x === st ? n : x)) }, text: 'Διακοπή: ' + (st.type === 'LEAVE' ? leavePhrase(st) : TYPES[st.type].long).toLowerCase() + ' του ' + shortName(pm.get(st.pid)!) + ', ' + tn.to + ' ' + dm(c.date) + (t ? ' ' + t : '') + ' (ήταν ' + was + ')', files: [leaveFile(st), HK()] };
    }
    case 'approvePun': {
      const st = s.statuses.find(x => x.id === c.id); if (!st) throw new Error('Δεν βρέθηκε η ποινή');
      return { state: { ...s, statuses: s.statuses.map(x => (x === st ? { ...x, pending: false } : x)) }, text: 'Εγκρίθηκε από τον Διοικητή η ποινή (' + punLbl(st.kind) + ') του ' + shortName(pm.get(st.pid)!), files: [HK(), 'Ποινές'] };
    }
    case 'assign': {
      const post = postBy(s, c.k); if (!post) throw new Error('Άγνωστη θέση');
      // Τίποτα δεν απαγορεύεται πλήρως (Michael, 17/10): κατάσταση (ΕΥ, άδεια…), ανάπαυση, ΣΚ, δυνατότητα και «ήδη σε άλλη
      // θέση» περνούν με αιτιολογία. move: η άλλη θέση του αδειάζει (μετακίνηση), αλλιώς μένει και στις δύο.
      let note = ''; let base = s;
      // στέλεχος που μπαίνει πρώτη φορά σε θέση: παίρνει εδώ τον μόνιμο αριθμό θέσης του (αρνητικός, δεν ξαναδίνεται)
      let pid = c.pid;
      if (pid && c.cid) {
        const cd = s.cadreList.find(x => x.id === c.cid); if (!cd) throw new Error('Δεν βρέθηκε το στέλεχος');
        if (cd.pid != null) pid = cd.pid;
        else { const np = nextCadrePid(s.cadreList); pid = np; base = { ...s, cadreList: s.cadreList.map(x => (x === cd ? { ...cd, pid: np } : x)) }; }
      }
      const pm = seatMap(base);
      if (pid) {
        if (!pm.get(pid)?.active) throw new Error('Το άτομο είναι εκτός δύναμης');
        const other = postOf(s, c.date, pid, c.k);
        if (c.move && other && other.k === c.move) { base = setGuard(base, c.date, c.move, null); note = ' (από ' + postTxt(other) + ')'; }
        const twice = !c.move && other ? (twoMode(s) === 'never' ? 'ήδη ' + postTxt(other) : alreadyOn(base, c.date, pid, c.k)) : null;   // μονάδα: 2η υπηρεσία αν χωρά
        const soft = dutyBlock(s.statuses, c.date, pid, post, s.settings.lists) || twice || capBlock(base, c.date, pid, post) || ruleBlock(base, c.date, pid, undefined, c.k);
        if (soft && !c.force) throw new Error(shortName(pm.get(pid)!) + ' δεν μπαίνει: ' + soft);
        if (soft) note += ' (παρά τον κανόνα: ' + soft + '. Αιτία: ' + c.force + ')';
        const lr = lastResort(s.statuses, c.date, pid, post, s.settings.lists) || strictOnly(s, c.date, pid, post) || statusWarn(s, c.date, pid) || rosterSameDay(base, c.date, pid) || secondDuty(s, c.date, pid, post.k); if (lr) note += ' (' + lr + ')';
      }
      const was = (s.guards[c.date] || {})[c.k];
      let next = setGuard(base, c.date, c.k, pid || null);
      // «Ως το τέλος της περιόδου»: το ίδιο άτομο στην ίδια θέση και στις επόμενες μέρες της περιόδου που είναι κενές ή τις έχει ο παλιός της ομάδας
      let toEndTxt = '';
      const ps = c.toEnd && pid ? stayPos(post.stay, c.date) : null;
      if (ps) {
        const old = new Set<number>([...(was ? [was] : []), ...(stayTeam(s, post, c.date) ? [stayTeam(s, post, c.date)!] : [])]); let m = 0;
        // όχι τις μέρες που λείπει (άδεια, έξοδος, εξαίρεση…, Michael 3/12): εκεί μένει ό,τι υπήρχε και μπαίνει αντικαταστάτης μόνο για τη μέρα
        const fr = stayFree(next, post, c.date, pid!);
        for (let d = addDays(c.date, 1); d <= ps.end; d = addDays(d, 1)) {
          const h = (next.guards[d] || {})[c.k];
          if ((h != null && !old.has(h)) || postOf(next, d, pid!, c.k) || fr.free[fr.days.indexOf(d)] === false) continue;
          next = setGuard(next, d, c.k, pid!); m++;
        }
        if (m) toEndTxt = ' και ως το τέλος της περιόδου (' + m + (m === 1 ? ' μέρα' : ' μέρες') + ')';
      }
      // είχε την ίδια μέρα υπηρεσία του ίδιου είδους χωρίς θέση (από Excel): τώρα έχει θέση
      const sl = pid ? (s.dutyLog[c.date] || []).filter(e => !(e.pid === pid && e.kind === post.kind)) : null;
      if (sl && sl.length !== (s.dutyLog[c.date] || []).length) { const dutyLog = { ...s.dutyLog, [c.date]: sl }; if (!sl.length) delete dutyLog[c.date]; next = { ...next, dutyLog }; }
      return { state: next, text: 'Υπηρεσίες ' + dm(c.date) + ': ' + (pid ? shortName(pm.get(pid)!) + ' σε ' : 'κενή η θέση ') + postTxt(post) + toEndTxt + note, files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'] };
    }
    case 'swapPosts': {
      const A = postBy(s, c.a), B = postBy(s, c.b); const g = s.guards[c.date] || {};
      const chk = swapCheck(s, c.date, c.a, c.b);
      if (chk.hard) throw new Error('Δεν γίνεται ανταλλαγή: ' + chk.hard);
      if (chk.soft && !c.force) throw new Error('Δεν γίνεται ανταλλαγή: ' + chk.soft);
      const pa = g[c.a], pb = g[c.b];
      const guards = { ...s.guards, [c.date]: { ...g, [c.a]: pb, [c.b]: pa } };
      return { state: { ...s, guards }, text: 'Υπηρεσίες ' + dm(c.date) + ': ανταλλαγή ' + shortName(pm.get(pa)!) + ' (' + postTxt(A!) + ') ↔ ' + shortName(pm.get(pb)!) + ' (' + postTxt(B!) + ')' + (chk.soft ? ' (παρά τον κανόνα: ' + chk.soft + '. Αιτία: ' + c.force + ')' : ''), files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'] };
    }
    case 'swapDuties': {
      const pl = swapPlan(s, c.a, c.b, ctx.today);
      if (pl.hard) throw new Error('Δεν γίνεται η ανταλλαγή: ' + pl.hard);
      if (pl.past.length && !c.unlock) throw new Error('Δεν γίνεται η ανταλλαγή: ' + pl.past.map(dm).join(', ') + ' πέρασε (ξεκλείδωσέ τη πρώτα)');
      if (pl.soft.length && !c.force?.trim()) throw new Error('Δεν γίνεται η ανταλλαγή: ' + pl.soft.join(' · '));
      const dutyOnce = swapOnce(s, pl.guards!, pl.moves);
      const dates = [...new Set([c.a.date, c.b.date])];
      return { state: { ...s, guards: pl.guards!, ...(dutyOnce !== s.dutyOnce ? { dutyOnce } : {}) }, text: 'Ανταλλαγή υπηρεσιών: ' + swapText(s, pl.moves) + (pl.soft.length ? ' (παρά τον κανόνα: ' + pl.soft.join(' · ') + '. Αιτία: ' + c.force!.trim() + ')' : c.force?.trim() ? ' (Λόγος: ' + c.force.trim() + ')' : ''), files: dates.map(d => 'Υπηρεσίες ' + dm(d)).concat('Έλεγχος υπηρεσιών') };
    }
    case 'assignDays': {
      // μία μέρα μετά την άλλη με την assign (κάθε μέρα ελέγχεται πάνω στις προηγούμενες), όλα μαζί ένα βήμα αναίρεσης
      const dates = [...new Set(c.dates)].sort(); if (!dates.length) throw new Error('Διάλεξε μέρες');
      const post = postBy(s, c.k); if (!post) throw new Error('Άγνωστη θέση');
      let st = s;
      for (const d of dates) st = run(st, { t: 'assign', date: d, k: c.k, pid: c.pid, ...(c.force?.trim() ? { force: c.force.trim() } : {}) }, ctx).state;
      return { state: st, text: 'Υπηρεσίες ' + range(dates[0], dates[dates.length - 1]) + ': ' + shortName(pm.get(c.pid)!) + ' σε ' + postTxt(post) + ' (' + dates.length + (dates.length === 1 ? ' μέρα' : ' μέρες') + ')' + (c.force?.trim() ? ' (Αιτία: ' + c.force.trim() + ')' : ''), files: ['Υπηρεσίες ' + dm(dates[0]), 'Έλεγχος υπηρεσιών'] };
    }
    case 'autofillRange': {
      // ΠΣΚ: μία μέρα μετά την άλλη, ώστε οι κανόνες (ανάπαυση, νούμερα, ΣΚ) να ισχύουν και ανάμεσά τους
      let st = s; const parts: string[] = []; let empty = 0; const warn: string[] = [];
      const rm = roomsOnly(c.rooms);
      for (const d of c.dates) { const r = fillDay(st, d, rm); st = { ...st, guards: r.guards, ...(r.cadreList ? { cadreList: r.cadreList } : {}) }; parts.push(dayNameIn(d, ctx.today) + ' ' + r.n); empty += r.empty.length; warn.push(...r.warn); }
      return { state: st, text: 'Υπηρεσίες ΠΣΚ ' + range(c.dates[0], c.dates[c.dates.length - 1]) + ': αυτόματη συμπλήρωση' + roomsTxt(rm) + ' (' + parts.join(', ') + ')' + (empty ? ', ' + empty + ' έμειναν κενές (κανείς δεν επιτρέπεται)' : '') + (warn.length ? '. Χωρίς άλλη επιλογή: ' + warn.join('· ') : ''), files: c.dates.map(d => 'Υπηρεσίες ' + dm(d)).concat('Έλεγχος υπηρεσιών') };
    }
    case 'fillMonth': {
      // «Συμπλήρωση μήνα…»: η οθόνη έχει γεμίσει τις μέρες μία-μία (shared/monthFill.ts) και στέλνει το αποτέλεσμα μαζί, για μία μόνο αναίρεση.
      // Μπαίνουν μόνο κενές θέσεις μελλοντικών ημερών· ό,τι είναι ήδη γραμμένο μένει.
      if (!c.days.length) throw new Error('Δεν υπάρχει τίποτα να συμπληρωθεί');
      const guards = { ...s.guards }; let n = 0; const used: ISODate[] = [];
      for (const x of [...c.days].sort((a, b) => (a.date < b.date ? -1 : 1))) {
        if (x.date < ctx.today) continue;
        const g = { ...(guards[x.date] || {}) }; let k0 = 0;
        const dp = postsOn(s.settings, x.date); const off = dp === postsOf(s.settings) ? null : new Set(postsOf(s.settings).filter(p => !dp.includes(p)).map(p => p.k));   // υπηρεσίες εκτός ημερομηνιών εκείνη τη μέρα
        for (const k in x.seats) { const pid = x.seats[k]; if (!g[k] && Number.isInteger(pid) && postBy(s, k) && !off?.has(k)) { g[k] = pid; k0++; } }
        if (k0) { guards[x.date] = g; n += k0; used.push(x.date); }
      }
      if (!n) throw new Error('Οι θέσεις δεν είναι πια κενές');
      const empty = used.reduce((a, d) => a + postsOn(s.settings, d).filter(x => !guards[d][x.k]).length, 0);
      return { state: { ...s, guards, ...(c.cadreList ? { cadreList: c.cadreList } : {}) }, text: 'Υπηρεσίες ' + range(used[0], used[used.length - 1]) + ': συμπλήρωση μήνα, ' + n + ' θέσεις σε ' + used.length + (used.length === 1 ? ' μέρα' : ' μέρες') + (empty ? ', ' + empty + ' έμειναν κενές (κανείς δεν επιτρέπεται)' : '') + (c.warn?.length ? '. Χωρίς άλλη επιλογή: ' + c.warn.join('· ') : ''), files: used.map(d => 'Υπηρεσίες ' + dm(d)).concat('Έλεγχος υπηρεσιών') };
    }
    case 'stayNext': {
      // «Επόμενη ομάδα» (Michael, 3/12): γεμίζει μόνο τις κενές θέσεις της υπηρεσίας την 1η μέρα της περιόδου (σειρά δικαιοσύνης, ελεύθεροι όλες τις μέρες πρώτα,
      // ματιά μπροστά στον μήνα) και βάζει τον ίδιο στις κενές μέρες της περιόδου όπου είναι ελεύθερος. Θέση με άτομο δεν αλλάζει. Μία αναίρεση.
      if (c.date < ctx.today) throw new Error('Η περίοδος έχει ήδη αρχίσει');
      const posts = postsOn(s.settings, c.date).filter(x => x.block === c.block && x.stay); const ps = posts.length ? stayPos(posts[0].stay, c.date) : null;
      if (!ps || ps.n !== 1) throw new Error('Η μέρα δεν είναι η πρώτη μιας περιόδου «ίδια άτομα»');
      const g0 = s.guards[c.date] || {}; const only = new Set(posts.filter(x => !g0[x.k]).map(x => x.k));
      if (!only.size) throw new Error('Δεν υπάρχουν κενές θέσεις στην επόμενη ομάδα');
      const r = fillDay(s, c.date, null, only);   // με τη ματιά μπροστά του μήνα, όπως κάθε συμπλήρωση
      let next: AppState = { ...s, guards: r.guards }; let put = 0, days = 0;
      for (const x of posts) {
        const pid = only.has(x.k) ? r.guards[c.date]?.[x.k] : 0; if (!pid) continue;
        put++;
        const f = stayFree(next, x, c.date, pid);
        for (let i = 1; i < f.days.length; i++) if (f.free[i] && !(next.guards[f.days[i]] || {})[x.k]) { next = setGuard(next, f.days[i], x.k, pid); days++; }
      }
      if (!put) throw new Error('Κανείς δεν μπαίνει στις κενές θέσεις' + (r.warn.length ? ' (' + r.warn.join('· ') + ')' : ''));
      return { state: next, text: 'Υπηρεσίες ' + dm(c.date) + ': επόμενη ομάδα, ' + (blocksOf(s.settings).find(b => b.id === c.block)?.name || c.block) + ', ' + put + (put === 1 ? ' θέση' : ' θέσεις') + (days ? ' και ' + days + (days === 1 ? ' μέρα' : ' μέρες') + ' της περιόδου' : '') + (r.warn.length ? '. Χωρίς άλλη επιλογή: ' + r.warn.join('· ') : ''), files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'] };
    }
    case 'autofill': {
      const rm = roomsOnly(c.rooms); const r = fillDay(s, c.date, rm);
      return { state: { ...s, guards: r.guards, ...(r.cadreList ? { cadreList: r.cadreList } : {}) }, text: 'Υπηρεσίες ' + dm(c.date) + ': αυτόματη συμπλήρωση ' + r.n + ' θέσεων' + roomsTxt(rm) + (r.empty.length ? ', ' + r.empty.length + ' έμειναν κενές (κανείς δεν επιτρέπεται)' : '') + (r.warn.length ? '. Χωρίς άλλη επιλογή: ' + r.warn.join('· ') : ''), files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'] };
    }
    case 'clearDay': {
      const guards = { ...s.guards }; delete guards[c.date];
      return { state: { ...s, guards }, text: 'Υπηρεσίες ' + dm(c.date) + ': καθαρίστηκαν όλες οι θέσεις', files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'] };
    }
    case 'setRules': {
      // περιθώριο ένοπλης υπηρεσίας (Michael, 24/10): λεπτά, από 0 ως 240 (ARM_MAX)
      const rules = { ...c.rules };
      for (const k of ['armBefore', 'armAfter'] as const) if (rules[k] != null) { const n = Math.round(Number(rules[k])); if (!(n >= 0 && n <= ARM_MAX)) throw new Error('Το περιθώριο του όπλου είναι από 0 έως ' + ARM_MAX + ' λεπτά'); rules[k] = n; }
      // ποια νούμερα έχουν «ξανά στο ίδιο νούμερο» (Michael, 1/11): ακέραιοι 0..3, μοναδικοί, σε σειρά· [2, 3] (όπως πάντα) δεν αποθηκεύεται
      if (rules.numRots != null) {
        const v = [...new Set(rules.numRots)].sort((a, b) => a - b);
        if (!v.length || !v.every(n => Number.isInteger(n) && n >= 0 && n <= 3)) throw new Error('Τα νούμερα είναι από 1ο έως 4ο');
        if (v.join() === DEFAULT_NUM_ROTS.join()) delete rules.numRots; else rules.numRots = v;
      }
      // η σειρά των «Αυστηρά Άοπλοι»: τουλάχιστον ένα κλειδί, χωρίς διπλά· η προεπιλογή δεν αποθηκεύεται (κλειδιά υπηρεσιών που διαγράφηκαν αγνοούνται στη λογική)
      if (rules.strictOrder != null) {
        const v = [...new Set(rules.strictOrder)];
        if (!v.length || !v.every(k => typeof k === 'string' && k)) throw new Error('Η σειρά των Αυστηρά Άοπλοι θέλει τουλάχιστον μία υπηρεσία');
        if (v.join() === DEFAULT_STRICT_ORDER.join()) delete rules.strictOrder; else rules.strictOrder = v;
      }
      if (rules.newAvg != null) { if (rules.newAvg) rules.newAvg = true; else delete rules.newAvg; }
      // όριο υπηρεσιών στρατιώτη (Michael, 24/11): ακέραιος 1..999, κενό = χωρίς όριο· περίοδος: 'all' (προεπιλογή, δεν αποθηκεύεται) ή 'month'
      if (rules.dutyMax != null) {
        const n = Math.floor(Number(rules.dutyMax));
        if (!(n >= 1 && n <= 999)) throw new Error('Το όριο υπηρεσιών είναι από 1 έως 999');
        rules.dutyMax = n;
      } else delete rules.dutyMax;
      if (rules.dutyMaxPer !== 'month' || !rules.dutyMax) delete rules.dutyMaxPer;
      return { state: { ...s, rules }, text: 'Άλλαξαν οι κανόνες υπηρεσιών: ' + c.text, files: [] };
    }
    case 'setCap': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      const cur = { ...(s.caps[c.pid] || {}) };
      if (c.v === 'clear') delete cur[c.key]; else cur[c.key] = c.v === 'on' ? null : 'Από τον λοχία';
      const caps = { ...s.caps }; if (Object.keys(cur).length) caps[c.pid] = cur; else delete caps[c.pid];
      const col = capCols(s.settings).find(x => x.key === c.key);
      const what = col?.block ? col.block.name : (CAP_ACC as Record<string, string>)[c.key] || c.key;
      const next = { ...s, caps };
      const after = c.v === 'off' ? ' δεν κάνει ' : c.v === 'on' || !col || capCell(next, p, col).on ? ' κάνει ' : ' δεν κάνει (' + capCell(next, p, col).why + ') ';
      return { state: next, text: 'Δυνατότητα υπηρεσιών: ' + shortName(p) + after + what, files: [] };
    }
    case 'setOffDays': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      const days = WEEK.filter(d => c.days.includes(d));
      const next: Person = { ...p }; if (days.length) next.offDays = days; else delete next.offDays;
      return { state: { ...s, people: s.people.map(x => (x.id === p.id ? next : x)) }, text: 'Μέρες υπηρεσίας: ' + shortName(p) + (days.length ? ' όχι ' + days.map(d => DOW_FULL[d]).join(', ') : ' όλες τις μέρες'), files: [] };
    }
    case 'setSkip': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      if (!c.from || !c.to) throw new Error('Βάλε από ποια μέρα και έως ποια');
      if (c.to < c.from) throw new Error('Το «έως» είναι πριν από το «από»');
      const why = c.why?.trim(); const old = c.id ? p.skips?.find(k => k.id === c.id) : undefined;
      if (c.id && !old) throw new Error('Δεν βρέθηκε η εξαίρεση');
      const k: Skip = { id: old?.id || ctx.newId(), from: c.from, to: c.to, ...(why ? { why } : {}) };
      const skips = [...(p.skips || []).filter(x => x.id !== k.id), k].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1 : 0));
      return { state: { ...s, people: s.people.map(x => (x.id === p.id ? { ...p, skips } : x)) }, text: (old ? 'Άλλαξε η εξαίρεση από υπηρεσίες: ' : 'Εξαίρεση από υπηρεσίες: ') + shortName(p) + ' ' + skipTxt(k), files: [] };
    }
    case 'calMark': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      if (!c.from || !c.to || c.to < c.from) throw new Error('Βάλε από ποια μέρα και έως ποια');
      let next = s; const files: string[] = []; const texts: string[] = [];
      const seats = c.kind === 'clear' ? [] : calSeats(s, c.pid, c.from, c.to);
      if (seats.length) {
        if (!c.free) throw new Error(shortName(p) + ' έχει υπηρεσία ' + dm(seats[0].date) + ' (' + postTxt(postBy(s, seats[0].k)!) + ')');
        seats.forEach(x => { next = setGuard(next, x.date, x.k, null); });
        texts.push('βγήκε από ' + seats.length + (seats.length === 1 ? ' υπηρεσία' : ' υπηρεσίες'));
        files.push('Υπηρεσίες ' + dm(seats[0].date), 'Έλεγχος υπηρεσιών');
      }
      const step = (cmd: Command) => { const r = run(next, cmd, ctx); next = r.state; files.push(...r.files); return r; };
      let n = 0, blocked = 0;
      if (c.kind === 'OUT' || c.kind === 'DN') {
        // με αυτόματους εξοδούχους η «Έξοδος»/«ΔΝ» σε μέρα με «Μένει» το σβήνει (outs auto), όπως στους Εξοδούχους
        const au = autoOn(next) ? { auto: true as const } : {};
        for (let d = c.from; d <= c.to; d = addDays(d, 1)) { if (outBlock(next, d, c.pid)) { blocked++; continue; } step({ t: 'outs', date: d, changes: [{ pid: c.pid, from: null, to: c.kind }], ...au }); n++; }
        if (!n) throw new Error(shortName(p) + ' δεν βγαίνει έξοδο: ' + outBlock(next, c.from, c.pid));
        texts.unshift((c.kind === 'DN' ? 'ΔΝ ' : 'Έξοδος ') + n + (n === 1 ? ' μέρα' : ' μέρες'));
        if (blocked) texts.push(blocked + ' μέρες χωρίς έξοδο (λείπει ή έχει κάτι που τον κρατά μέσα)');
      } else if (c.kind === 'STAY') {
        // «Μένει μέσα»: μόνο οι μέρες που θα έβγαινε αυτόματα (ίδια λογική με το «Μένει» των Εξοδούχων: εντολή outs με auto)
        if (!autoOn(next)) throw new Error('Οι αυτόματοι εξοδούχοι είναι κλειστοί (Ρυθμίσεις › Μονάδα και έντυπα)');
        for (let d = c.from; d <= c.to; d = addDays(d, 1)) { if (!canAutoOut(next, d, c.pid)) { blocked++; continue; } step({ t: 'outs', date: d, changes: [{ pid: c.pid, from: null, to: null }], auto: true }); n++; }
        if (!n) throw new Error(shortName(p) + ' δεν βγαίνει αυτόματα σε αυτές τις μέρες, άρα δεν υπάρχει τι να μείνει');
        texts.unshift('μένει μέσα ' + n + (n === 1 ? ' μέρα' : ' μέρες'));
        if (blocked) texts.push(blocked + ' μέρες χωρίς αυτόματη έξοδο (δεν άλλαξαν)');
      } else if (c.kind === 'skip') {
        step({ t: 'setSkip', pid: c.pid, from: c.from, to: c.to, ...(c.why ? { why: c.why } : {}) }); texts.unshift('εξαίρεση από υπηρεσίες ' + range(c.from, c.to));
      } else {
        for (let d = c.from; d <= c.to; d = addDays(d, 1)) if (next.statuses.some(x => x.pid === c.pid && TYPES[x.type].cat === 'out' && x.from <= d && d <= x.to)) { step({ t: 'outs', date: d, changes: [{ pid: c.pid, from: null, to: null }] }); n++; }
        const hit = (next.people.find(x => x.id === c.pid)?.skips || []).filter(k => k.from <= c.to && c.from <= k.to);
        for (const k of hit) {
          step({ t: 'delSkip', pid: c.pid, id: k.id });
          if (k.from < c.from) step({ t: 'setSkip', pid: c.pid, from: k.from, to: addDays(c.from, -1), ...(k.why ? { why: k.why } : {}) });
          if (k.to > c.to) step({ t: 'setSkip', pid: c.pid, from: addDays(c.to, 1), to: k.to, ...(k.why ? { why: k.why } : {}) });
        }
        // τα «Μένει μέσα» του διαστήματος: η μέρα γυρίζει στο αυτόματο
        let stays = 0;
        for (let d = c.from; d <= c.to; d = addDays(d, 1)) if (isStay(next, d, c.pid)) { next = { ...next, outStay: withStay(next.outStay, d, [c.pid], false) }; stays++; }
        if (!n && !hit.length && !stays) throw new Error('Δεν υπάρχει έξοδος, «Μένει» ή εξαίρεση σε αυτές τις μέρες');
        texts.unshift('σβήστηκαν ' + [n && n + ' έξοδοι', stays && stays + ' «Μένει»', hit.length && hit.length + ' εξαιρέσεις'].filter(Boolean).join(' και '));
      }
      return { state: next, text: 'Ημερολόγιο μήνα: ' + shortName(p) + ' ' + range(c.from, c.to) + ': ' + texts.join(' · '), files: [...new Set(files)] };
    }
    case 'delSkip': {
      const p = pm.get(c.pid); const old = p?.skips?.find(k => k.id === c.id); if (!p || !old) throw new Error('Δεν βρέθηκε η εξαίρεση');
      const next: Person = { ...p, skips: p.skips!.filter(k => k.id !== c.id) }; if (!next.skips!.length) delete next.skips;
      return { state: { ...s, people: s.people.map(x => (x.id === p.id ? next : x)) }, text: 'Σβήστηκε η εξαίρεση από υπηρεσίες: ' + shortName(p) + ' ' + skipTxt(old), files: [] };
    }
    case 'setDutyProfile': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      const cur: Partial<Record<DutyKind, string | null>> = c.reset ? {} : { ...(s.caps[c.pid] || {}) };
      (c.on || []).forEach(k => { if (cur[k]) delete cur[k]; });
      (c.off || []).forEach(k => { cur[k] = 'Από τον λοχία'; });
      const caps = { ...s.caps }; if (Object.keys(cur).length) caps[c.pid] = cur as any; else delete caps[c.pid];
      const dset = c.reset ? [] : c.days;
      let people = s.people;
      if (dset) {
        const days = WEEK.filter(d => dset.includes(d)); const next: Person = { ...p };
        if (days.length) next.offDays = days; else delete next.offDays;
        people = s.people.map(x => (x.id === p.id ? next : x));
      }
      return { state: { ...s, caps, people }, text: 'Δυνατότητα υπηρεσιών: ' + shortName(p) + ' · ' + c.text, files: [] };
    }
    case 'setSettings': {
      const settings = { ...s.settings, ...c.settings };
      // επικεφαλίδες εγγράφων: καθαρίζονται και μένουν μόνο όσα υπάρχουν (docHead.ts)
      if ('heads' in c.settings || 'headUse' in c.settings) {
        settings.heads = cleanHeads(settings.heads); settings.headUse = cleanHeadUse(settings.headUse, settings.heads);
        if (!settings.heads) delete settings.heads; if (!settings.headUse) delete settings.headUse;
      }
      // Έντυπα: επικεφαλίδα που δεν υπάρχει πια (σβήστηκε) γυρνά στην «Όπως σήμερα»· οι εικόνες καθαρίζονται
      if (('heads' in c.settings || 'reports' in c.settings) && settings.reports?.some(r => r.hdId || r.images)) {
        const known = new Set((settings.heads || []).map(h => h.id));
        settings.reports = settings.reports.map(r => {
          const { hdId, images, ...rest } = r; const im = cleanImages(images);
          return { ...rest, ...(hdId && known.has(hdId) ? { hdId } : {}), ...(im ? { images: im } : {}) };
        });
      }
      // πρώτη φορά σε λειτουργία μονάδας: το έντυπο υπηρεσιών ξεκινά από το έντυπο ΦΡΟΥΡΑ (της ΣΠΕΝ, με όλες τις θέσεις)· τα δικά σου έντυπα μένουν
      // αλλαγή έντυπου με το χέρι στη μονάδα: ο χρήστης αποφάσισε, δεν το πειράζουμε στην επιστροφή
      if ('phase' in c.settings && c.settings.phase !== s.settings.phase) delete settings.unitSpen;
      if (c.settings.mode === 'unit' && s.settings.mode !== 'unit' && settings.phase === 'sven') { settings.phase = 'spen'; settings.unitSpen = true; }
      // πίσω στο κέντρο: αν το ΣΠΕΝ το έβαλε η μετάβαση (και δεν άλλαξε από τότε), γυρνά στη ΣΒΕΝ
      if (s.settings.mode === 'unit' && c.settings.mode !== undefined && c.settings.mode !== 'unit') { if (settings.unitSpen && settings.phase === 'spen') settings.phase = 'sven'; delete settings.unitSpen; }
      // πρώτη φορά σε λειτουργία μονάδας: οι νέοι ξεκινούν από τον μέσο όρο, μόνο αν δεν είχε οριστεί ποτέ (Michael, 13/11)
      if (c.settings.mode === 'unit' && s.settings.mode !== 'unit' && s.rules.newAvg === undefined)
        return { state: { ...s, settings, rules: { ...s.rules, newAvg: true } }, text: 'Ρυθμίσεις: ' + c.text + ' (άνοιξε και το «Οι νέοι ξεκινούν από τον μέσο όρο», γιατί δεν είχε οριστεί ποτέ)', files: [] };
      return { state: { ...s, settings }, text: 'Ρυθμίσεις: ' + c.text, files: [] };
    }
    case 'setHkRows': {
      const before = s.settings.lists; const lists = { ...(before || {}), hkRows: c.rows };
      const rows = new Set(hkRowList(lists));
      // άλλα ονόματα: μόνο για γραμμές που υπάρχουν, χωρίς κενά
      const names = Object.fromEntries(Object.entries(c.names || before?.hkNames || {}).map(([k, v]) => [k, (v || '').trim().replace(/\s+/g, ' ')]).filter(([k, v]) => v && rows.has(k)));
      if (Object.keys(names).length) lists.hkNames = names; else delete lists.hkNames;
      const cadreList = s.cadreList.map(x => {
        const claim = hkClaimOf(lists, x.rank, x.origin);
        if (claim) return claim === x.hk ? x : { ...x, hk: claim };
        // η γραμμή του σβήστηκε ή δεν μαζεύει πια τον βαθμό του: πάει εκεί που θα πήγαινε χωρίς αυτήν
        return !rows.has(x.hk) || hkClaimOf(before, x.rank, x.origin) === x.hk ? { ...x, hk: guessHk(x.rank, lists, x.origin) } : x;
      });
      const only = (o: Record<string, number> | undefined) => o && Object.fromEntries(Object.entries(o).filter(([k]) => rows.has(k)));
      const hkai = s.settings.hkai?.prov ? { ...s.settings.hkai, prov: only(s.settings.hkai.prov) } : s.settings.hkai;
      return { state: { ...s, cadreList, settings: { ...s.settings, lists, cadre: only(s.settings.cadre)!, hkai } }, text: 'Ρυθμίσεις: ' + c.text, files: [] };
    }
    case 'setHkCols': {
      const r = applyHkCols(s, c.cols, HK());
      return { state: r.state, text: r.text, files: [] };
    }
    case 'adaptTpl': {
      // ό,τι φτιάχτηκε με το «Δημιουργία»: με τις ίδιες εντολές των Ρυθμίσεων (γραμμές της ΗΚΑΙ, είδη άδειας)· ό,τι υπάρχει ήδη δεν διπλογράφεται
      let st = s; const made: string[] = [];
      for (const m of c.create || []) {
        const name = (m.name || '').trim().replace(/\s+/g, ' '); if (!name) continue;
        if (m.k === 'hkRow') {
          if (hkRowList(st.settings.lists).some(x => itemKey(x) === itemKey(name))) continue;
          const rows: HkRowDef[] = [...(st.settings.lists?.hkRows || []), { name, grp: m.grp, ...(m.after && hkRowList(st.settings.lists).includes(m.after) ? { after: m.after } : {}), ...(m.ranks?.length ? { ranks: m.ranks } : {}) }];
          st = run(st, { t: 'setHkRows', rows, text: 'γραμμή ' + name }, ctx).state; made.push('γραμμή «' + name + '»');
        } else if (m.k === 'leaveKind') {
          const have = listRows(st.settings.lists, 'leaveKinds').some(x => itemKey(x.name) === itemKey(name)); if (have) continue;
          const cur = st.settings.lists?.leaveKinds?.add || [];
          const lists = { ...(st.settings.lists || {}), leaveKinds: { ...(st.settings.lists?.leaveKinds || {}), add: [...cur, { name, col: m.col }] } };
          st = { ...st, settings: { ...st.settings, lists } }; made.push('κατάσταση «' + name + '»');
        } else if (m.k === 'subUnit') {
          if (listRows(st.settings.lists, 'subUnits').some(x => itemKey(x.name) === itemKey(name))) continue;
          const u = st.settings.lists?.subUnits || {};
          st = { ...st, settings: { ...st.settings, lists: { ...(st.settings.lists || {}), subUnits: { ...u, add: [...(u.add || []), { name }] } } } }; made.push('Λόχος / Ίλα «' + name + '»');
        } else if (m.k === 'placeWord') {
          const cfg = assetCfgOf(st.settings); if (cfg.places.some(x => itemKey(x.word) === itemKey(name))) continue;
          st = { ...st, settings: { ...st.settings, assets: { ...(st.settings.assets || {}), places: [...cfg.places, { word: name, means: m.means }] } } }; made.push('λέξη θέσης «' + name + '»');
        } else if (m.k === 'assetType' || m.k === 'assetCat') {
          const have = st.settings.assets?.cats?.length ? st.settings.assets.cats : assetCfgOf(st.settings).cats.filter(x => !x.id.startsWith(WT_CAT));
          const cats = have.map(x => ({ ...x }));
          if (m.k === 'assetCat') { if (cats.some(x => itemKey(x.name) === itemKey(name))) continue; cats.push({ id: newAssetCatId(cats), name, kind: m.kind, types: [], fields: [] }); made.push('κατηγορία «' + name + '»'); }
          else {
            const c = cats.find(x => x.id === m.cat || (m.cat.startsWith('new:') && itemKey(x.name) === itemKey(m.cat.slice(4)))); if (!c || cats.some(x => x.types.some(t => itemKey(t) === itemKey(name)))) continue;
            c.types = [...c.types, name]; made.push('τύπος «' + name + '» στην κατηγορία «' + c.name + '»');
          }
          st = { ...st, settings: { ...st.settings, assets: { ...(st.settings.assets || {}), cats } } };
        } else if (m.k === 'service') {
          // νέα υπηρεσία του ελέγχου υπηρεσιών: όπως από τις Ρυθμίσεις (δική της στήλη στις δυνατότητες), ανενεργή ώστε να μη μπαίνει μόνη της στο πρόγραμμα
          const ph = st.settings.phase;
          if (blocksOf(st.settings, ph).some(b => itemKey(b.name) === itemKey(name))) continue;
          st = run(st, { t: 'addBlock', phase: ph, name, kind: 'other', armed: false, n: 1, per: 1, hrs: '', off: true }, ctx).state; made.push('υπηρεσία «' + name + '»');
        }
      }
      // η θέση της νέας υπηρεσίας μπαίνει στο προφίλ στη θέση του «@new:όνομα»
      let profile0 = c.profile;
      if (profile0.duty) {
        const codes = Object.fromEntries(Object.entries(profile0.duty.codes).map(([key, m]) => {
          if (m.t !== 'seat' || !m.k.startsWith('@new:')) return [key, m];
          const b = blocksOf(st.settings, st.settings.phase).find(x => itemKey(x.name) === itemKey(m.k.slice(5)));
          return [key, b?.posts[0] ? { ...m, k: b.posts[0].k } : { t: 'ignore' as const, text: m.text }];
        }));
        profile0 = { ...profile0, duty: { ...profile0.duty, codes } };
      }
      // λίστες υπηρεσιών της μονάδας: η νέα υπηρεσία «blk:@new:όνομα» παίρνει το id του μπλοκ που μόλις φτιάχτηκε
      if (profile0.lst?.posts) {
        const posts = Object.fromEntries(Object.entries(profile0.lst.posts).map(([key, v]) => {
          if (!v.startsWith('blk:@new:')) return [key, v];
          const b = blocksOf(st.settings, st.settings.phase).find(x => itemKey(x.name) === itemKey(v.slice(9)));
          return [key, b ? 'blk:' + b.id : 'ignore'];
        }));
        profile0 = { ...profile0, lst: { ...profile0.lst, posts } };
      }
      const prof = sanitizeProfiles([profile0])[0]; if (!prof) throw new Error('Το πρότυπο δεν αποθηκεύεται (λάθος μορφή)');
      const all = profilesOf(st.settings); const at = all.findIndex(x => x.id === prof.id);
      const tplProfiles = at >= 0 ? all.map((x, i) => (i === at ? prof : x)) : [...all, prof];
      return { state: { ...st, settings: { ...st.settings, tplProfiles } }, text: 'Πρότυπο μονάδας: ' + c.text + (made.length ? ' (νέα: ' + made.join(', ') + ')' : ''), files: ['duties', 'services', 'outs', 'rooms'].includes(prof.kind) ? [] : [HK()] };
    }
    case 'setCellMap': {
      // ό,τι δεν διαβάζεται ολόκληρο δεν αποθηκεύεται· χάρτες που δεν διαβάζει αυτή η έκδοση (νεότερη) μένουν όπως είναι
      const map = cellMapsOf({ cellMaps: [c.map] })[0]; if (!map) throw new Error('Ο χάρτης του προτύπου δεν αποθηκεύεται (λάθος μορφή)');
      const gone = new Set((Array.isArray(c.drop) ? c.drop : []).filter(id => id !== map.id));
      const all = ((Array.isArray(s.settings.cellMaps) ? s.settings.cellMaps : []) as CellMap[]).filter(x => !gone.has(x?.id)); const at = all.findIndex(x => x?.id === map.id);
      return { state: { ...s, settings: { ...s.settings, cellMaps: at >= 0 ? all.map((x, i) => (i === at ? map : x)) : [...all, map] } }, text: 'Πρότυπο εντύπου: ' + c.text, files: [] };
    }
    case 'dropCellMap': {
      const all = (Array.isArray(s.settings.cellMaps) ? s.settings.cellMaps : []) as CellMap[];
      if (!all.some(x => x?.id === c.id)) return { state: s, text: '', files: [] };
      return { state: { ...s, settings: { ...s.settings, cellMaps: all.filter(x => x?.id !== c.id) } }, text: 'Πρότυπο εντύπου: ' + c.text, files: [] };
    }
    case 'printed':
      return { state: { ...s, printed: { ...s.printed, [c.date]: c.at } }, text: 'Βγήκε ' + c.files.join(', '), files: c.files, undoable: false };
    case 'importWeapons': return importWeapons(s, c.apply, c.source, c.date, ctx);
    case 'importPeople':
      return importPeople(s, c.rows, c.source, c.deactivateMissing);
    case 'importRecords': {
      // Από τα Αρχεία Excel: νέες εγγραφές και αλλαγές σε υπάρχουσες (ίδιο άτομο, ίδιο είδος, ίδια έναρξη)
      const byId = new Map(c.updates.map(u => [u.id, u.patch]));
      const adds = c.adds.filter(a => pm.has(a.pid) && TYPES[a.type] && a.from && a.to && a.to >= a.from);
      const del = new Set((c.deletes || []).filter(id => s.statuses.some(x => x.id === id)));
      if (!adds.length && !byId.size && !del.size) return { state: s, text: '', files: [] };
      // ώρα άδειας που σβήστηκε στο Excel: έρχεται κενή και φεύγει από την εγγραφή
      const tidy = (x: Status) => { if (x.fromTime === '') delete x.fromTime; if (x.toTime === '') delete x.toTime; if (x.leaveFrom === '') delete x.leaveFrom; if (x.dest === '') delete x.dest; return x; };
      // στέρηση εξόδου από Excel: η λήξη του Excel μένει όπως είναι, και μετακινείται μόνο για όσες υπηρεσίες ή βραδινές
      // εκπαιδεύσεις μπουν αργότερα μέσα στο διάστημα (οι ημέρες = όσες μετράνε τώρα από το «από» ως το «έως»)
      const days = (x: Status) => { if (!isDeprivation(x) || x.open) { delete x.days; return x; } const n = servedDays(s, x.pid, x.from, x.to); if (n > 0) x.days = n; else delete x.days; return x; };
      const moved = (x: Status, p: Partial<Status>) => p.to !== undefined || p.from !== undefined || p.open !== undefined || p.kind !== undefined;
      const statuses = [...s.statuses.filter(x => !del.has(x.id)).map(x => (byId.has(x.id) ? (moved(x, byId.get(x.id)!) ? days(tidy({ ...x, ...byId.get(x.id) })) : tidy({ ...x, ...byId.get(x.id) })) : x)), ...adds.map(a => days({ ...a, id: ctx.newId() }))];
      const parts = [adds.length && adds.length + (adds.length === 1 ? ' νέα' : ' νέες'), byId.size && byId.size + (byId.size === 1 ? ' αλλαγή' : ' αλλαγές'), del.size && del.size + (del.size === 1 ? ' σβήστηκε' : ' σβήστηκαν')].filter(Boolean).join(', ');
      return { state: { ...s, statuses }, text: 'Από Excel (' + c.source + '), ' + c.what + ': ' + parts, files: [], source: 'excel' };
    }
    case 'setPeopleFields': {
      // Από τα Αρχεία Excel (πόστα, εκτός δύναμης): μόνο αυτά τα πεδία, μόνο σε άτομα που υπάρχουν
      const by = new Map<number, Partial<Person>>();
      for (const ch of c.changes) {
        if (!pm.has(ch.pid)) continue;
        const pt: Partial<Person> = {};
        if ('post' in ch.patch) pt.post = ch.patch.post ? String(ch.patch.post) : null;
        if ('active' in ch.patch) pt.active = !!ch.patch.active;
        if ('notes' in ch.patch) pt.notes = String(ch.patch.notes ?? '');
        by.set(ch.pid, { ...(by.get(ch.pid) || {}), ...pt });
      }
      if (!by.size) return { state: s, text: '', files: [] };
      const people = s.people.map(p => (by.has(p.id) ? { ...p, ...by.get(p.id) } : p));
      return { state: { ...s, people }, text: 'Από Excel (' + c.source + '), ' + c.what + ': ' + by.size + (by.size === 1 ? ' αλλαγή' : ' αλλαγές'), files: [], source: 'excel' };
    }
    case 'importCaps': {
      const caps = { ...s.caps }; let n = 0;
      for (const ch of c.changes) {
        // βασικό είδος, ή δική σου υπηρεσία («b:» + id) που υπάρχει ακόμα στις Ρυθμίσεις
        if (!pm.has(ch.pid) || !(CAP_ACC[ch.kind as DutyKind] || capCols(s.settings).some(x => x.key === ch.kind))) continue;
        const cur = { ...(caps[ch.pid] || {}) };
        if (ch.reason) cur[ch.kind] = ch.reason; else delete cur[ch.kind];
        caps[ch.pid] = cur; n++;
      }
      for (const k of Object.keys(caps)) if (!Object.keys(caps[+k]).length) delete caps[+k];
      if (!n) return { state: s, text: '', files: [] };
      return { state: { ...s, caps }, text: 'Από Excel (' + c.source + '), δυνατότητα υπηρεσιών: ' + n + (n === 1 ? ' αλλαγή' : ' αλλαγές'), files: [], source: 'excel' };
    }
    case 'importDuties': {
      // Από τον έλεγχο υπηρεσιών: μπαίνει ό,τι λείπει από την εφαρμογή (mergeDuties, όπως στην προεπισκόπηση), για
      // μέρες ως σήμερα· ό,τι διαφέρει μένει της εφαρμογής. Μέρα με ίδιο κωδικό θέσης δύο φορές δεν περνά.
      const guards = { ...s.guards }; const dutyLog = { ...s.dutyLog }; let n = 0, days = 0;
      for (const [d, cells] of Object.entries(c.days || {})) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > ctx.today || !Array.isArray(cells)) continue;
        const ok = cells.filter(e => pm.has(e.pid) && KIND_NAME[e.kind]).map(e => (e.k && !postBy(s, e.k) ? { ...e, k: undefined } : e));
        const r = mergeDuties(s, d, ok); if (r.dup || !r.adds.length) continue;
        n += r.adds.length; days++;
        if (Object.keys(r.day.seats).length) guards[d] = r.day.seats; else delete guards[d];
        if (r.day.seatless.length) dutyLog[d] = r.day.seatless; else delete dutyLog[d];
      }
      if (!n) return { state: s, text: '', files: [] };
      return { state: { ...s, guards, dutyLog }, text: 'Από Excel (' + c.source + '), έλεγχος υπηρεσιών: ' + n + (n === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' σε ' + days + (days === 1 ? ' μέρα' : ' μέρες'), files: ['Έλεγχος υπηρεσιών'], source: 'excel' };
    }
    case 'removeDutyLog': {
      const p = pm.get(c.pid); const list = s.dutyLog[c.date] || []; const i = list.findIndex(e => e.pid === c.pid && e.kind === c.kind);
      if (i < 0) return { state: s, text: '', files: [] };
      const dutyLog = { ...s.dutyLog, [c.date]: list.filter((_, j) => j !== i) }; if (!dutyLog[c.date].length) delete dutyLog[c.date];
      return { state: { ...s, dutyLog }, text: 'Υπηρεσίες ' + dm(c.date) + ': βγήκε ' + (p ? shortName(p) : 'άτομο') + ' (' + KIND_NAME[c.kind].toLowerCase() + ' χωρίς θέση, από Excel)', files: ['Έλεγχος υπηρεσιών'] };
    }
    case 'setBaselines': {
      // ο έλεγχος των προηγούμενων υπηρεσιών μετά την αναβάθμιση: όλα μαζί, μία αναίρεση
      const baseline = { ...s.baseline }; let n = 0;
      for (const [id, b] of Object.entries(c.baselines)) {
        const pid = Number(id); if (!pm.has(pid) && !baseline[pid]) continue;
        const clean: Baseline = {}; for (const [k, v] of Object.entries(b || {})) { const x = Math.max(0, Math.floor(Number(v) || 0)); if (x) (clean as Record<string, number>)[k] = x; }
        if (JSON.stringify(clean) === JSON.stringify(baseline[pid] || {})) continue;
        if (Object.keys(clean).length) baseline[pid] = clean; else delete baseline[pid];
        n++;
      }
      const settings = s.settings.baselineReviewed ? s.settings : { ...s.settings, baselineReviewed: true };
      if (!n && settings === s.settings) return { state: s, text: '', files: [] };
      return { state: { ...s, baseline: n ? baseline : s.baseline, settings }, text: n ? 'Προηγούμενες υπηρεσίες: άλλαξαν σε ' + n + (n === 1 ? ' άτομο' : ' άτομα') : 'Προηγούμενες υπηρεσίες: έμειναν όπως ήταν', files: n ? ['Έλεγχος υπηρεσιών'] : [] };
    }
    case 'setDutyHand': {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(c.ym)) throw new Error('Ο μήνας δεν είναι σωστός');
      const num = (v: unknown) => Math.max(0, Math.min(99, Math.floor(Number(v) || 0)));
      let last: ISODate = c.ym + '-28'; while (addDays(last, 1).slice(0, 7) === c.ym) last = addDays(last, 1);   // τελευταία μέρα του μήνα
      const on = ctx.today < last ? ctx.today : last;
      const month = { ...(s.dutyHand?.[c.ym] || {}) }; let n = 0;
      for (const [id, r] of Object.entries(c.rows || {})) {
        const pid = Number(id); if (!Number.isInteger(pid) || (!pm.has(pid) && !month[pid] && !cadreOf(s, pid))) continue;
        const clean: DutyHandRow['n'] = {}; for (const [k, v] of Object.entries(r?.n || {})) { const x = num(v); if (x && k.length <= 40) clean[k] = x; }
        const hol = num(r?.hol); const old = month[pid];
        if (!Object.keys(clean).length && !hol) { if (old) { delete month[pid]; n++; } continue; }
        if (old && JSON.stringify(old.n) === JSON.stringify(clean) && (old.hol || 0) === hol) continue;
        month[pid] = { on, n: clean, ...(hol ? { hol } : {}) }; n++;
      }
      if (!n) return { state: s, text: 'Υπηρεσίες με το χέρι, ' + MONTHS[+c.ym.slice(5) - 1] + ' ' + c.ym.slice(0, 4) + ': έμειναν όπως ήταν', files: [] };
      const dutyHand = { ...(s.dutyHand || {}) }; if (Object.keys(month).length) dutyHand[c.ym] = month; else delete dutyHand[c.ym];
      return { state: { ...s, dutyHand }, text: 'Υπηρεσίες με το χέρι, ' + MONTHS[+c.ym.slice(5) - 1] + ' ' + c.ym.slice(0, 4) + ': άλλαξαν σε ' + n + (n === 1 ? ' άτομο' : ' άτομα'), files: [] };
    }
    case 'updatePerson': {
      const old = pm.get(c.person.id); if (!old) throw new Error('Δεν βρέθηκε το άτομο');
      // όριο υπηρεσιών τον μήνα (ΕΠΟΠ/ΟΒΑ): ακέραιος πάνω από 0, αλλιώς χωρίς όριο
      const person: Person = withOrigin({ ...c.person }, s.settings.lists); const mx = Math.floor(Number(person.monthMax)); if (mx > 0) person.monthMax = mx; else delete person.monthMax;
      // δικό του όριο υπηρεσιών (Michael, 24/11): ακέραιος από 1, αλλιώς ισχύει το όριο των κανόνων
      const dx = Math.floor(Number(person.dutyMax)); if (dx >= 1) person.dutyMax = dx; else delete person.dutyMax;
      // εκτός δύναμης από την καρτέλα (4/11): η σημείωση γίνεται «Εκτός δύναμης: <λόγος>», όπως όσων ήρθαν από το φύλλο ΕΚΤΟΣ ΔΥΝΑΜΗΣ,
      // ώστε να γράφεται στο φύλλο ΕΚΤΟΣ ΔΥΝΑΜΗΣ και να μη γυρίζει σε δύναμη με την επόμενη εισαγωγή του Δυναμολογίου (mergeRow).
      // Ξανά σε δύναμη: φεύγει μόνο η λέξη, ο λόγος μένει στη σημείωση.
      const nt = (person.notes || '').trim();
      if (old.active && !person.active && !nt.startsWith(OUT_NOTE)) person.notes = OUT_NOTE + (nt ? ': ' + nt : '');
      else if (!old.active && person.active && nt.startsWith(OUT_NOTE)) person.notes = nt.slice(OUT_NOTE.length).replace(/^[:\s]+/, '');
      // «Ήρθε από» με κεφαλαία· ημερομηνία εισαγωγής μόνο σωστή (μονάδα)
      const came = upper((person.came || '').replace(/\s+/g, ' ').trim()); if (came) person.came = came; else delete person.came;
      person.sub = (person.sub || '').replace(/\s+/g, ' ').trim(); if (!person.sub) delete person.sub;
      if (person.inOn && !/^\d{4}-\d{2}-\d{2}$/.test(person.inOn)) delete person.inOn;
      // οι κινήσεις δύναμης αλλάζουν μόνο με τις δικές τους εντολές· θητεία 9 μηνών ή τίποτα (12)
      if (old.moves) person.moves = old.moves; else delete person.moves;
      if (person.serve !== 9) delete person.serve;
      let next: AppState = { ...s, people: s.people.map(p => (p.id === person.id ? person : p)), settings: rememberChoices(s.settings, person, old) };
      // βγήκε εκτός δύναμης: φεύγει από τις υπηρεσίες από σήμερα και μετά (οι περασμένες μένουν όπως έγιναν)
      const gone = old.active && !person.active ? Object.keys(s.guards).filter(d => d >= ctx.today).flatMap(d => Object.entries(s.guards[d] || {}).filter(([, pid]) => pid === old.id).map(([k]) => ({ d, k }))) : [];
      gone.forEach(x => { next = setGuard(next, x.d, x.k, null); });
      const text = old.active && !person.active ? shortName(person) + ': εκτός δύναμης' + (gone.length ? ' (βγήκε από ' + gone.length + (gone.length === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ')' : '') : !old.active && person.active ? shortName(person) + ': ξανά σε δύναμη' : 'Άλλαξαν τα στοιχεία: ' + shortName(person);
      return { state: next, text, files: gone.length ? ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [] };
    }
    case 'renameEid': {
      const to = itemName(c.to, 'eids'); const k = itemKey(c.from);
      if (!to) throw new Error('Γράψε το νέο όνομα');
      if (/[,"]/.test(to)) throw new Error('Χωρίς κόμμα ή εισαγωγικά: το Excel τα χρησιμοποιεί για να χωρίζει τις τιμές της λίστας.');
      if (itemKey(to) !== k && listRows(s.settings.lists, 'eids').some(r => itemKey(r.name) === itemKey(to))) throw new Error('Υπάρχει ήδη «' + to + '» στη λίστα');
      const u = s.settings.lists?.eids || {}; const kt = itemKey(to);
      const lists = { ...(s.settings.lists || {}), eids: { ...u, add: (u.add || []).map(x => (itemKey(x.name) === k ? { ...x, name: to } : x)), ...(u.hide ? { hide: u.hide.map(x => (itemKey(x) === k ? to : x)) } : {}) } };
      let n = 0, m = 0; const people = s.people.map(p => { if (p.eid && itemKey(p.eid) === k) { n++; return { ...p, eid: to }; } return p; });
      const cadreList = s.cadreList.map(x => { if (x.eid && itemKey(x.eid) === k) { m++; return { ...x, eid: to }; } return x; });
      // φίλτρα εντύπων (και των επιπλέον πινάκων τους) και αποθηκευμένες λίστες του Προσωπικού
      const pick = <P extends { eids?: string[]; from?: string }>(p: P): P => {
        if (!p) return p; let q = p;
        if (p.eids?.some(x => itemKey(x) === k)) q = { ...q, eids: p.eids.map(x => (itemKey(x) === k ? to : x)) };
        if (p.from === 'eid:' + k) q = { ...q, from: 'eid:' + kt };
        return q;
      };
      const reports = s.settings.reports?.map(r => { const p = pick(r.pick); const more = r.more?.map(t => { const q = pick(t.pick); return q === t.pick ? t : { ...t, pick: q }; }); return p === r.pick && !more?.some((t, i) => t !== r.more![i]) ? r : { ...r, pick: p, ...(more ? { more } : {}) }; });
      const views = s.settings.views?.map(v => (v.filter === 'eid:' + k ? { ...v, filter: 'eid:' + kt } : v));
      const settings = { ...s.settings, lists, ...(reports ? { reports } : {}), ...(views ? { views } : {}) };
      return { state: { ...s, people, cadreList, settings }, text: 'Ειδικότητες: «' + c.from + '» → «' + to + '»' + (n || m ? ' (άλλαξε σε ' + [n && n + (n === 1 ? ' άτομο' : ' άτομα'), m && m + (m === 1 ? ' στέλεχος' : ' στελέχη')].filter(Boolean).join(' και ') + ')' : ''), files: [] };
    }
    case 'renameSub': {
      const to = c.to.replace(/\s+/g, ' ').trim(); const k = itemKey(c.from);
      if (!to) throw new Error('Γράψε το νέο όνομα');
      if (/[,"]/.test(to)) throw new Error('Χωρίς κόμμα ή εισαγωγικά: το Excel τα χρησιμοποιεί για να χωρίζει τις τιμές της λίστας.');
      if (itemKey(to) !== k && listRows(s.settings.lists, 'subUnits').some(r => itemKey(r.name) === itemKey(to))) throw new Error('Υπάρχει ήδη «' + to + '» στη λίστα');
      const u = s.settings.lists?.subUnits || {};
      const lists = { ...(s.settings.lists || {}), subUnits: { ...u, add: (u.add || []).map(x => (itemKey(x.name) === k ? { ...x, name: to } : x)), ...(u.hide ? { hide: u.hide.map(x => (itemKey(x) === k ? to : x)) } : {}) } };
      let n = 0; const people = s.people.map(p => { if (p.sub && itemKey(p.sub) === k) { n++; return { ...p, sub: to }; } return p; });
      return { state: { ...s, people, settings: { ...s.settings, lists } }, text: 'Λόχοι / Ίλες: «' + c.from + '» → «' + to + '»' + (n ? ' (άλλαξε σε ' + n + (n === 1 ? ' άτομο)' : ' άτομα)') : ''), files: [] };
    }
    case 'setPersonal': {
      // Έξτρα στοιχεία (IBAN, ΑΜΚΑ, ΑΦΜ, e-mail, ομάδα αίματος): γράφονται μόνα τους στο Δυναμολόγιο/ΣΤΕΛΕΧΗ (kindsForPeople)· όχι τα νούμερα στο ιστορικό ενεργειών
      const keys = ['iban', 'amka', 'afm'] as const;
      const patch = <T extends Person | Cadre>(o: T): T => { const q: T = { ...o }; for (const k of keys) { if (c[k] === undefined) continue; const v = normPersonal(k, c[k]); if (v) q[k] = v; else delete q[k]; } if (c.religion !== undefined) { const v = itemName(c.religion, 'religions'); if (v) q.religion = v; else delete q.religion; } if (c.eid !== undefined) { const v = itemName(c.eid, 'eids'); if (v) q.eid = v; else delete q.eid; } return q; };
      const same = (a: Person | Cadre, b: Person | Cadre) => keys.every(k => a[k] === b[k]) && a.religion === b.religion && a.eid === b.eid && XKEYS.every(k => (a as Person)[k] === (b as Person)[k]);
      if (c.cid) {
        const o = s.cadreList.find(x => x.id === c.cid); if (!o) throw new Error('Δεν βρέθηκε το στέλεχος');
        const q = patch(o); if (same(o, q)) return { state: s, text: '', files: [] };
        return { state: { ...s, cadreList: s.cadreList.map(x => (x === o ? q : x)) }, text: 'Έξτρα στοιχεία: ' + rankTxt(o) + ' ' + o.last, files: [] };
      }
      const o = c.pid != null ? s.people.find(x => x.id === c.pid) : undefined; if (!o) throw new Error('Δεν βρέθηκε το άτομο');
      const q = patch(o); for (const k of XKEYS) { if (c[k] === undefined) continue; const v = normExtra(k, c[k]); if (v) q[k] = v; else delete q[k]; } if (same(o, q)) return { state: s, text: '', files: [] };
      return { state: { ...s, people: s.people.map(x => (x === o ? q : x)) }, text: 'Έξτρα στοιχεία: ' + shortName(o), files: [] };
    }
    case 'setEke': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      const why = ekeWhy(c.from, c.to); if (why) throw new Error(why);
      const e = cleanEke(c.from, c.to);
      if (e?.from === p.eke?.from && e?.to === p.eke?.to) return { state: s, text: '', files: [] };
      const q: Person = { ...p }; if (e) q.eke = e; else delete q.eke;
      return { state: { ...s, people: s.people.map(x => (x === p ? q : x)) }, text: 'ΕΚΕ ' + shortName(p) + ': ' + (e ? [e.from && 'από ' + dmy(e.from), e.to && 'έως ' + dmy(e.to)].filter(Boolean).join(' ') : 'βγήκε από ΕΚΕ'), files: [] };
    }
    case 'setWeapons': {
      const F = { weapon: normWeapon, wtype: (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim().toUpperCase(), rack: normRack, wpos: normPos } as const;
      const by = new Map<number, Person>();
      for (const ch of c.changes) {
        const p0 = pm.get(ch.pid); if (!p0) throw new Error('Δεν βρέθηκε το άτομο');
        const q: Person = { ...(by.get(p0.id) || p0) };
        for (const f of ['weapon', 'wtype', 'rack', 'wpos'] as const) { if (ch[f] === undefined) continue; const v = F[f](ch[f]); if (v) q[f] = v; else delete q[f]; }
        if (q.weapon !== p0.weapon || q.wtype !== p0.wtype || q.rack !== p0.rack || q.wpos !== p0.wpos) by.set(p0.id, q); else by.delete(p0.id);
      }
      if (!by.size) return { state: s, text: '', files: [] };
      const people = s.people.map(p => by.get(p.id) || p);
      const [pid, q] = [...by][0]; const p = pm.get(pid)!;
      const one = [q.weapon !== p.weapon && (q.weapon ? 'όπλο ' + q.weapon : 'χωρίς όπλο' + (p.weapon ? ' (ήταν ' + p.weapon + ')' : '')),
        q.wtype !== p.wtype && 'τύπος ' + (q.wtype || '—'), q.rack !== p.rack && 'οπλοβαστός ' + (q.rack || '—'), q.wpos !== p.wpos && 'θέση ' + (q.wpos || '—')].filter(Boolean).join(', ');
      const onlyNum = q.wtype === p.wtype && q.rack === p.rack && q.wpos === p.wpos;
      const text = by.size === 1 ? (onlyNum ? 'Όπλο ' + shortName(p) + ': ' + (q.weapon || 'χωρίς όπλο' + (p.weapon ? ' (ήταν ' + p.weapon + ')' : '')) : 'Οπλισμός ' + shortName(p) + ': ' + one) : 'Οπλισμός' + (c.what ? ', ' + c.what : '') + ': άλλαξε σε ' + by.size + ' άτομα';
      return { state: { ...s, people }, text, files: [] };
    }
    case 'weaponOut': {
      const reason = wReason(c.reason); if (!reason) throw new Error('Διάλεξε τον λόγο εξόδου');
      const time = wTime(c.time, 'εξόδου'); const log = s.weaponLog || [];
      const open = new Set(log.filter(m => !m.inDay).map(m => m.pid));
      const add: WeaponMove[] = []; const noW: string[] = []; const already: string[] = [];
      for (const pid of [...new Set(c.pids)]) {
        const p = pm.get(pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
        if (!p.weapon) noW.push(shortName(p)); else if (open.has(pid)) already.push(shortName(p));
        else add.push({ id: ctx.newId(), pid, weapon: p.weapon, reason, outDay: c.day, outTime: time, ...(c.note?.trim() ? { note: c.note.trim() } : {}) });
      }
      if (!add.length) throw new Error(noW.length && !already.length ? 'Δεν έχει αριθμό όπλου: ' + noW.join(', ') : 'Είναι ήδη εκτός: ' + already.join(', ') + (noW.length ? ' · χωρίς αριθμό όπλου: ' + noW.join(', ') : ''));
      const skip = [noW.length && 'χωρίς αριθμό όπλου: ' + noW.join(', '), already.length && 'ήδη εκτός: ' + already.join(', ')].filter(Boolean).join(' · ');
      return { state: { ...s, weaponLog: [...log, ...add] }, text: 'Έξοδος όπλων (' + reason + ') ' + dm(c.day) + ' ' + time + ': ' + whoNames(s, add.map(m => m.pid)) + (skip ? ' (δεν βγήκαν, ' + skip + ')' : ''), files: [] };
    }
    case 'weaponIn': {
      const time = wTime(c.time, 'εισόδου'); const ids = new Set(c.ids); const lists = s.settings.lists;
      const done: WeaponMove[] = [];
      const weaponLog = (s.weaponLog || []).map(m => {
        if (!ids.has(m.id) || m.inDay) return m;
        if (c.day + ' ' + time < m.outDay + ' ' + m.outTime) throw new Error('Η είσοδος (' + dm(c.day) + ' ' + time + ') είναι πριν την έξοδο (' + dm(m.outDay) + ' ' + m.outTime + ') για ' + shortName(pm.get(m.pid) || { last: '?', first: '' } as Person));
        const x: WeaponMove = { ...m, inDay: c.day, inTime: time, inReason: wReason(c.reason) || weaponBack(m.reason, lists) }; done.push(x); return x;
      });
      if (!done.length) return { state: s, text: '', files: [] };
      const rs = [...new Set(done.map(m => m.inReason))];
      return { state: { ...s, weaponLog }, text: 'Είσοδος όπλων (' + rs.join(', ') + ') ' + dm(c.day) + ' ' + time + ': ' + whoNames(s, done.map(m => m.pid)), files: [] };
    }
    case 'editWeaponMove': {
      const log = s.weaponLog || []; const m = log.find(x => x.id === c.id); if (!m) throw new Error('Δεν βρέθηκε η κίνηση');
      const x = editedMove(s, m, c.patch);
      if (JSON.stringify(x) === JSON.stringify(m)) return { state: s, text: '', files: [] };
      const p = pm.get(m.pid);
      return { state: { ...s, weaponLog: log.map(y => (y.id === x.id ? x : y)) }, text: 'Διόρθωση κίνησης όπλου' + (p ? ' ' + shortName(p) : '') + ': ' + x.reason + ' ' + dm(x.outDay) + ' ' + x.outTime + (x.inDay ? ' → ' + (x.inReason || '') + ' ' + dm(x.inDay) + ' ' + x.inTime : ' (εκτός)'), files: [] };
    }
    case 'editWeaponMoves': {
      // Όλες μαζί ή καμία: αν μία δεν βγαίνει (π.χ. η νέα ώρα είναι μετά την είσοδό της), το μήνυμα λέει ποια
      const log = s.weaponLog || []; const pt = c.patch; const ids = [...new Set(c.ids)];
      if (!ids.length) throw new Error('Διάλεξε κινήσεις');
      if (pt.reason === undefined && pt.outDay === undefined && pt.outTime === undefined) throw new Error('Άλλαξε τον λόγο ή την ώρα εξόδου');
      const by = new Map<string, WeaponMove>();
      for (const id of ids) {
        const m = log.find(y => y.id === id); if (!m) throw new Error('Δεν βρέθηκε η κίνηση');
        try { const x = editedMove(s, m, pt); if (JSON.stringify(x) !== JSON.stringify(m)) by.set(id, x); }
        catch (e: any) { throw new Error((pm.get(m.pid) ? shortName(pm.get(m.pid)!) + ': ' : '') + e.message); }
      }
      if (!by.size) return { state: s, text: '', files: [] };
      const part = [pt.reason !== undefined && 'λόγος ' + wReason(pt.reason), (pt.outDay || pt.outTime !== undefined) && 'έξοδος ' + [pt.outDay && dm(pt.outDay), pt.outTime !== undefined && wTime(pt.outTime, 'εξόδου')].filter(Boolean).join(' ')].filter(Boolean).join(', ');
      return { state: { ...s, weaponLog: log.map(y => by.get(y.id) || y) }, text: 'Διόρθωση κινήσεων όπλων (' + part + '): ' + whoNames(s, [...by.values()].map(m => m.pid)), files: [] };
    }
    case 'deleteWeaponMove': {
      const log = s.weaponLog || []; const m = log.find(x => x.id === c.id); if (!m) throw new Error('Δεν βρέθηκε η κίνηση');
      const p = pm.get(m.pid);
      return { state: { ...s, weaponLog: log.filter(x => x.id !== c.id) }, text: 'Σβήστηκε κίνηση όπλου' + (p ? ' ' + shortName(p) : '') + ': ' + m.reason + ' ' + dm(m.outDay) + ' ' + m.outTime, files: [] };
    }
    case 'fixDutyWeapon': {
      const row = armedRows(s, c.day).find(r => r.post === c.post && r.n === c.n);
      if (!row) throw new Error('Δεν υπάρχει αυτό το νούμερο ένοπλης υπηρεσίας (άλλαξαν οι υπηρεσίες;)');
      const fixes = s.dutyFix || []; const old = fixes.find(x => x.id === row.id);
      const pm = personMap(s.people); const who = pm.get(row.who);
      const lbl = row.reason + ' ' + dm(c.day) + (who ? ' (' + shortName(who) + ')' : '');
      if (c.reset) {
        if (!old) return { state: s, text: '', files: [] };
        return { state: { ...s, dutyFix: fixes.filter(x => x.id !== row.id) }, text: 'Ώρες ένοπλης υπηρεσίας ' + lbl + ': πίσω στο αυτόματο', files: [] };
      }
      const why = String(c.why ?? '').replace(/\s+/g, ' ').trim(); if (!why) throw new Error('Γράψε τον λόγο της διόρθωσης');
      for (const v of [c.out, c.in]) if (v != null && !okStamp(v)) throw new Error('Η ώρα δεν είναι σωστή');
      // ό,τι είναι ίδιο με το αυτόματο δεν γράφεται
      const out = c.out != null && stampMin(c.day, c.out) !== row.autoOut ? c.out : undefined, inn = c.in != null && stampMin(c.day, c.in) !== row.autoIn ? c.in : undefined;
      if (!out && !inn) throw new Error('Άλλαξε την ώρα εξόδου ή εισόδου (ή πάτα «Πίσω στο αυτόματο»)');
      if ((inn ? stampMin(c.day, inn) : row.autoIn) < (out ? stampMin(c.day, out) : row.autoOut)) throw new Error('Η είσοδος είναι πριν την έξοδο');
      const fix: DutyFix = { id: row.id, day: c.day, post: row.post, n: row.n, ...(out ? { out } : {}), ...(inn ? { in: inn } : {}), why };
      if (old && JSON.stringify(old) === JSON.stringify(fix)) return { state: s, text: '', files: [] };
      const t = (st: string | undefined, m: number) => dm(calDay(c.day, st ? stampMin(c.day, st) : m)) + ' ' + (st ? st.slice(11) : hmOf(m));
      return { state: { ...s, dutyFix: [...fixes.filter(x => x.id !== row.id), fix] }, text: 'Διόρθωση ωρών ένοπλης υπηρεσίας ' + lbl + ': έξοδος ' + t(out, row.autoOut) + ', είσοδος ' + t(inn, row.autoIn) + ' · λόγος: ' + why, files: [] };
    }
    case 'addNote': case 'editNote': case 'doneNote': case 'deleteNote': return noteCmd(s, c, ctx);
    case 'addPerson': {
      const p = makePerson(s, c.person, ctx.today);
      return { state: { ...s, people: [...s.people, p], settings: rememberChoices(s.settings, p) }, text: 'Νέος στρατιώτης: ' + (rankTxt(p) ? rankTxt(p) + ' ' : '') + p.last + ' ' + p.first, files: [] };
    }
    case 'addPeople': {
      // Γρήγορη εισαγωγή (Νέα ΕΣΣΟ): όλοι μαζί, μία αναίρεση και μία εγγραφή στο Δυναμολόγιο· αν ένας δεν μπαίνει, δεν μπαίνει κανείς
      if (!c.people.length) throw new Error('Δεν έγραψες κανέναν στρατιώτη');
      let st = s; const added: Person[] = [];
      c.people.forEach((x, i) => {
        let p: Person;
        try { p = makePerson(st, x, ctx.today); } catch (e) { throw new Error('Γραμμή ' + (i + 1) + ': ' + (e instanceof Error ? e.message : String(e))); }
        added.push(p); st = { ...st, people: [...st.people, p], settings: rememberChoices(st.settings, p) };
      });
      const names = added.slice(0, 5).map(p => p.last + ' ' + p.first).join(', ') + (added.length > 5 ? ' και άλλοι ' + (added.length - 5) : '');
      return { state: st, text: (added.length === 1 ? 'Νέος στρατιώτης: ' : added.length + ' νέοι στρατιώτες: ') + names, files: [] };
    }
    case 'setBaseline': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      const clean: Baseline = {}; let any = false;
      for (const [k, n] of Object.entries(c.baseline)) { const v = Math.max(0, Math.floor(Number(n) || 0)); if (v) { (clean as Record<string, number>)[k] = v; any = true; } }
      const baseline = { ...s.baseline }; if (any) baseline[c.pid] = clean; else delete baseline[c.pid];
      const txt = Object.entries(clean).map(([k, n]) => (k === 'hol' ? 'αργίες' : KIND_NAME[k as DutyKind] || k) + ' ' + n).join(', ') || 'καμία';
      // γραμμένες με το χέρι: ο έλεγχος μετά την αναβάθμιση (για όσες έβαζε η παλιά ανάγνωση του Excel) δεν χρειάζεται
      const settings = s.settings.baselineReviewed ? s.settings : { ...s.settings, baselineReviewed: true };
      return { state: { ...s, baseline, settings }, text: 'Προηγούμενες υπηρεσίες ' + shortName(p) + ': ' + txt, files: ['Έλεγχος υπηρεσιών'] };
    }
    case 'setHkaiManual': {
      // το «3. Άδειες» της μέρας (lv) μένει όπως είναι, αν δεν ήρθε μαζί
      const lv = c.manual.lv ?? s.hkaiManual[c.date]?.lv; const manual: HkaiManual = lv === undefined ? c.manual : { ...c.manual, lv };
      const hkaiManual = { ...s.hkaiManual, [c.date]: manual };
      return { state: { ...s, hkaiManual }, text: HK() + ' ' + dm(c.date) + ': χειροκίνητα στοιχεία', files: [HK()] };
    }
    case 'setHkaiLv': {
      const hkaiManual = { ...s.hkaiManual, [c.date]: withLv(s, c.date, c.on) };
      return { state: { ...s, hkaiManual }, text: HK() + ' ' + dm(c.date) + (c.on ? ': οι άδειες γράφονται στο 3. άδειες' : ': οι άδειες δεν γράφονται στο 3. άδειες'), files: [HK()] };
    }
    case 'freezeHkaiLv': {
      // Βγήκε Excel ή εκτύπωση: η τιμή που χρησιμοποιήθηκε μένει για τη μέρα, ώστε να ξαναβγεί ίδιο και αν αλλάξει η προεπιλογή. Αθόρυβα.
      if (s.hkaiManual[c.date]?.lv !== undefined) return { state: s, text: '', files: [], undoable: false };
      const hkaiManual = { ...s.hkaiManual, [c.date]: withLv(s, c.date, c.on) };
      return { state: { ...s, hkaiManual }, text: '', files: [], undoable: false };
    }
    case 'setPhase':
      if (c.phase === s.settings.phase) return { state: s, text: '', files: [] };
      if (!phaseList(s.settings).some(x => x.id === c.phase)) throw new Error('Δεν βρέθηκε το έντυπο υπηρεσιών');
      return { state: { ...s, settings: (({ unitSpen: _u, ...r }) => ({ ...r, phase: c.phase }))(s.settings) }, text: 'Έντυπο υπηρεσιών: ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase), files: [] };
    // Δικά σου έντυπα υπηρεσιών (Michael, 22/10): ξεκινούν ως αντίγραφο ενός άλλου, με τις ίδιες υπηρεσίες και θέσεις
    // (ίδια κλειδιά = ίδιο ιστορικό και δικαιοσύνη), και βγαίνουν στο Excel με το έντυπο εκείνου (ΣΒΕΝ ή ΣΠΕΝ)
    case 'addPhase': {
      const name = phaseNameOk(s.settings, c.name);
      if (!phaseList(s.settings, true).some(x => x.id === c.from)) throw new Error('Δεν βρέθηκε το έντυπο υπηρεσιών');
      const id = 'f' + ctx.newId().replace(/[^a-z0-9]/gi, '').slice(0, 8);
      const phases = [...(s.settings.phases || []), { id, name, base: phaseBase(s.settings, c.from), blocks: blocksOf(s.settings, c.from).filter(b => !b.gone).map(b => ({ ...b, posts: b.posts.map(p => ({ ...p })) })) }];
      return { state: { ...s, settings: { ...s.settings, phases } }, text: 'Νέο έντυπο υπηρεσιών: ΦΡΟΥΡΑ ' + name + ' (αντίγραφο της ΦΡΟΥΡΑ ' + phaseName(s.settings, c.from) + ')', files: [] };
    }
    case 'renamePhase': {
      const f = (s.settings.phases || []).find(x => x.id === c.id); if (!f) throw new Error('Η ΣΒΕΝ και η ΣΠΕΝ δεν αλλάζουν όνομα');
      const name = phaseNameOk(s.settings, c.name, c.id); if (name === f.name) return { state: s, text: '', files: [] };
      return { state: { ...s, settings: { ...s.settings, phases: s.settings.phases!.map(x => (x.id === c.id ? { ...x, name } : x)) } }, text: 'ΦΡΟΥΡΑ ' + f.name + ': λέγεται πια ΦΡΟΥΡΑ ' + name, files: [] };
    }
    case 'delPhase': {
      const f = (s.settings.phases || []).find(x => x.id === c.id && !x.gone); if (!f) throw new Error('Η ΣΒΕΝ και η ΣΠΕΝ δεν διαγράφονται (μόνο «Κρύψε»)');
      const why = phaseDelWhy(s, c.id); if (why) throw new Error(why);
      // θέσεις που έχει μόνο αυτό το έντυπο: αν έχουν μπει σε κάποια μέρα, το έντυπο μένει κρυμμένο (gone) για το ιστορικό, αλλιώς σβήνεται όπως πριν
      const mine = new Set(f.blocks.flatMap(b => b.posts.map(p => p.k)));
      for (const b of everyBlock({ ...s.settings, phases: (s.settings.phases || []).filter(x => x.id !== c.id) })) for (const p of b.posts) mine.delete(p.k);
      const used = mine.size > 0 && Object.values(s.guards).some(g => Object.keys(g).some(k => mine.has(k)));
      if (!used) return { state: { ...s, settings: { ...s.settings, phases: s.settings.phases!.filter(x => x.id !== c.id) } }, text: 'Διαγράφηκε το έντυπο υπηρεσιών ΦΡΟΥΡΑ ' + f.name, files: [] };
      // οι υπηρεσίες του από αύριο και μετά βγαίνουν (δεν φαίνονται πια πουθενά)· οι περασμένες μένουν
      const guards = { ...s.guards }; let gone = 0;
      for (const d in guards) if (d > ctx.today) {
        const g = guards[d]; const left = Object.fromEntries(Object.entries(g).filter(([k]) => !mine.has(k))); const n = Object.keys(g).length - Object.keys(left).length;
        if (n) { gone += n; if (Object.keys(left).length) guards[d] = left; else delete guards[d]; }
      }
      const phases = s.settings.phases!.map(x => (x.id === c.id ? { ...x, gone: ctx.today, blocks: x.blocks.map(b => goneBlock(b, ctx.today)) } : x));
      return { state: { ...s, guards: gone ? guards : s.guards, settings: { ...s.settings, phases } }, text: 'Διαγράφηκε το έντυπο υπηρεσιών ΦΡΟΥΡΑ ' + f.name + ' (μένει κρυμμένο για το ιστορικό' + (gone ? ', ' + (gone === 1 ? 'βγήκε 1 υπηρεσία' : 'βγήκαν ' + gone + ' υπηρεσίες') + ' από αύριο και μετά' : '') + ')', files: [] };
    }
    case 'hidePhase': {
      const cur = s.settings.phasesOff || []; if (c.hide === cur.includes(c.id)) return { state: s, text: '', files: [] };
      if (c.hide && (s.settings.phase || 'sven') === c.id) throw new Error('Ισχύει τώρα: διάλεξε πρώτα άλλο έντυπο στις Θέσεις');
      if (c.hide && phaseList(s.settings).length < 2) throw new Error('Πρέπει να μείνει τουλάχιστον ένα έντυπο υπηρεσιών');
      const list = c.hide ? [...cur, c.id] : cur.filter(x => x !== c.id); const settings = { ...s.settings };
      if (list.length) settings.phasesOff = list; else delete settings.phasesOff;
      return { state: { ...s, settings }, text: 'ΦΡΟΥΡΑ ' + PHASE_NAME[c.id] + (c.hide ? ': κρύφτηκε από τις λίστες (μένει ως βάση των δικών σου εντύπων)' : ': φαίνεται ξανά στις λίστες'), files: [] };
    }
    case 'addBlock': {
      const name = c.name.trim(); if (!name) throw new Error('Γράψε όνομα για τη νέα υπηρεσία');
      const n = Math.min(MAX_NUMS, Math.max(1, Math.floor(c.n) || 1)); const per = Math.min(MAX_PER, Math.max(1, Math.floor(c.per || 1) || 1));
      const id = 'x' + ctx.newId().replace(/[^a-z0-9]/gi, '').slice(0, 8);
      const sh = blockShift(c.shift, n);
      // κάθε δική σου υπηρεσία μετρά ως δική της (Michael, 22/10): είδος «άλλη», με δική της στήλη στον έλεγχο και στη σειρά
      // νούμερα × άτομα (Michael, 4/11): ίδιο σχήμα με την επεξεργασία (reshapeBlock)
      const seed: BlockDef = { id, kind: c.kind || 'other', name, armed: c.armed, custom: true, ...(c.armed && c.armWeapon === 'post' ? { armWeapon: 'post' as const } : {}), ...(!c.armed && c.only === 'unarmed' && c.kind !== 'ly' && c.who !== 'cadre' ? { only: 'unarmed' as const } : {}), ...(hkColFor(c.kind || 'other', c.hkCol, s.settings.lists) ? { hkCol: hkColFor(c.kind || 'other', c.hkCol, s.settings.lists) } : {}), posts: [{ k: id + '_1', label: name, short: name, hrs: c.hrs.trim() || 'ημέρα' }] };
      const b: BlockDef = { ...seed, ...(c.off ? { hidden: true } : {}), ...(sh ? { shift: sh } : {}), ...(cadreOnlyFor(s, c.who, c.cadreGroup, c.cadreAs) || {}), posts: reshapeBlock(seed, n, per, name, usedKeys(s.settings)) };
      return { state: { ...s, settings: fillCodes(withBlocks(s.settings, c.phase, [...blocksOf(s.settings, c.phase), b]), c.phase, id) }, text: 'Νέα υπηρεσία στη ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ': ' + name + ' (' + shapeTxt(n, per) + (c.armed ? ', ένοπλη' : c.only === 'unarmed' && b.only ? ', αυστηρά άοπλη' : '') + (c.off ? ', ανενεργή' : '') + ')', files: [] };
    }
    case 'editBlock': {
      // Επεξεργασία υπηρεσίας (Michael, 4/11: όλες εκτός Λ/Υ-Δ/Υ): όνομα, νούμερα, άτομα ανά νούμερο, ώρες, κωδικοί, βάρδιες, ένοπλη, ενεργή, όπλο
      const list = [...blocksOf(s.settings, c.phase)]; const i = list.findIndex(x => x.id === c.id); if (i < 0) throw new Error('Δεν βρέθηκε η υπηρεσία');
      const b = list[i]; const ly = b.kind === 'ly'; if (b.gone) throw new Error('Η υπηρεσία έχει διαγραφεί');
      if (c.move) {
        const j = i + c.move; if (j < 0 || j >= list.length || list[j].kind === 'ly' || b.kind === 'ly') return { state: s, text: '', files: [] };
        [list[i], list[j]] = [list[j], list[i]];
        return { state: { ...s, settings: withBlocks(s.settings, c.phase, list) }, text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ', ' + b.name + ': άλλαξε σειρά', files: [] };
      }
      const name = (!ly && c.name.trim()) || b.name;
      let posts = b.posts.map(p => (p.rot == null && c.hrs[p.k] != null ? { ...p, hrs: c.hrs[p.k].trim() || 'ημέρα' } : p));
      if (!ly) {
        const was = blockShape(b);
        // οι θέσεις που περισσεύουν κρύβονται (όχι διαγραφή), για να μη χαθεί το ιστορικό τους· ξαναμεγαλώνοντας ξαναβγαίνουν οι ίδιες
        posts = reshapeBlock({ ...b, posts }, c.nums ?? (c.n && c.n > 0 ? c.n : was.nums), c.per ?? was.per, name, usedKeys(s.settings));
      }
      // ώρες ανά νούμερο (Michael, 4/11): όλα τα άτομα του νούμερου έχουν τις ίδιες, και τα νέα νούμερα παίρνουν τις δικές τους
      if (!ly && c.hrsNum) { const hs = blockGroups(posts).flatMap((g, i) => (g[0].rot == null && c.hrsNum![i] != null ? g.map(p => [p.k, c.hrsNum![i].trim() || 'ημέρα'] as const) : [])); const m = new Map(hs); posts = posts.map(p => (m.has(p.k) ? { ...p, hrs: m.get(p.k) } : p)); }
      if (c.codes) posts = posts.map(p => (c.codes![p.k] != null ? { ...p, code: c.codes![p.k].trim() } : p));
      // άοπλες θέσεις (PR 7): η πλήρης λίστα των κλειδιών θέσεων που είναι άοπλες· οι υπηρεσίες που έχουν ήδη μπει μένουν, μετρά από την επόμενη συμπλήρωση
      if (!ly && c.unarmed) { const u = new Set(c.unarmed); posts = posts.map(p => { const { unarmed: _u, ...q } = p; return u.has(p.k) ? { ...q, unarmed: true } : q; }); }
      const nb: BlockDef = { ...b, name, posts };
      // «Πότε ισχύει» (Michael, 1/12): Από–έως, και τα δύο ή το ένα· δύο εκδόσεις της ίδιας υπηρεσίας δεν ισχύουν ποτέ την ίδια μέρα
      if (!ly && (c.from !== undefined || c.to !== undefined)) {
        const ok = (v: unknown) => (v == null || v === '' ? undefined : /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : (() => { throw new Error('Η μέρα δεν είναι σωστή'); })());
        if (c.from !== undefined) { const v = ok(c.from); if (v) nb.from = v; else delete nb.from; }
        if (c.to !== undefined) { const v = ok(c.to); if (v) nb.to = v; else delete nb.to; }
        if (nb.from && nb.to && nb.from > nb.to) throw new Error('Το «Από» είναι μετά το «Έως»');
        const root = b.of || b.id;
        const lap = list.find(x => x.id !== b.id && !x.gone && (x.of || x.id) === root && (!nb.to || !x.from || x.from <= nb.to) && (!x.to || !nb.from || x.to >= nb.from));
        if (lap) throw new Error('Οι μέρες πέφτουν πάνω στην άλλη έκδοση της υπηρεσίας (' + (lap.from ? dmy(lap.from) : 'πάντα') + ' – ' + (lap.to ? dmy(lap.to) : 'πάντα') + ')');
      }
      // «Ίδια άτομα για X μέρες» (Michael, 1/12): null = κλειστό. Οι υπηρεσίες που έχουν ήδη μπει δεν αλλάζουν· ισχύει από την επόμενη συμπλήρωση
      if (!ly && c.stay !== undefined) {
        if (c.stay === null) delete nb.stay;
        else {
          const d = c.stay.days;
          if (!Number.isInteger(d) || d < 2 || d > 31) throw new Error('Οι μέρες πρέπει να είναι από 2 ως 31');
          if (!/^\d{4}-\d{2}-\d{2}$/.test(String(c.stay.from))) throw new Error('Η μέρα έναρξης δεν είναι σωστή');
          // «Αλλαγή στις» (Michael, 3/12): ώρα ΩΩ:ΛΛ, κενό = όπως πριν
          const at = String(c.stay.at ?? '').trim();
          if (at && !/^([01]\d|2[0-3]):[0-5]\d$/.test(at)) throw new Error('Η ώρα αλλαγής «' + at + '» δεν διαβάζεται. Γράψε π.χ. 10:00.');
          nb.stay = { days: d, from: c.stay.from, ...(at ? { at } : {}) };
        }
      }
      if (!ly) {
        if (c.armed != null) nb.armed = c.armed;
        if (c.only !== undefined) { if (c.only === 'unarmed') nb.only = 'unarmed'; else delete nb.only; }
        if (c.armWeapon != null) { if (c.armWeapon === 'post') nb.armWeapon = 'post'; else delete nb.armWeapon; }
        if (c.hidden != null) { if (c.hidden) nb.hidden = true; else delete nb.hidden; }
        if (c.hkCol !== undefined) { const hk = hkColFor(nb.kind, c.hkCol, s.settings.lists); if (hk) nb.hkCol = hk; else delete nb.hkCol; }
        if (c.who !== undefined) { const co = cadreOnlyFor(s, c.who, c.cadreGroup, c.cadreAs); delete nb.who; delete nb.cadreGroup; delete nb.cadreAs; if (co) Object.assign(nb, co); }
        // «Αυστηρά άοπλη» ισχύει μόνο σε άοπλη υπηρεσία που δεν είναι «Μόνο στελέχη»
        if (nb.armed || nb.who === 'cadre') delete nb.only;
      }
      // βάρδιες (Michael, 20/10): null = όπως πριν (οι βάρδιες 2 ωρών του εντύπου, ή οι ώρες κάθε θέσης)
      // δικές μου βάρδιες (Michael, 24/10): το νούμερο κάθε βάρδιας μέσα στα νούμερα της υπηρεσίας
      if (c.shift !== undefined) { const sh = blockShift(c.shift, shiftGroups(nb).length); if (sh) nb.shift = sh; else delete nb.shift; }
      // το έντυπο έχει ώρες μόνο για 4 νούμερα (ROT): με άλλο πλήθος και χωρίς δικές βάρδιες, κάθε 2 ώρες ώστε να έχουν όλα ώρες (Michael, 4/11)
      if (!ly && nb.posts.some(p => p.rot != null) && shiftGroups(nb).length !== 4 && !hasShift(nb.shift)) nb.shift = { every: 120 };
      list[i] = nb;
      const settings = fillCodes(withBlocks(s.settings, c.phase, list), c.phase, b.id);
      const errs = codeErrors(settings, { phase: c.phase, id: b.id }); if (errs.length) throw new Error(errs[0]);
      // λιγότερα άτομα (Michael): οι θέσεις που κρύφτηκαν δεν μπορούν να μείνουν γεμάτες για αύριο και μετά (αόρατες υπηρεσίες που
      // θα μετρούσαν στη δικαιοσύνη και θα έκαναν το άτομο «Ήδη» απασχολημένο)· όπως στο setBlock, η σημερινή μένει και μόνο στο έντυπο που ισχύει
      const nowHidden = new Set(posts.filter(p => p.hidden && !b.posts.find(o => o.k === p.k)?.hidden).map(p => p.k));
      if (nb.hidden && !b.hidden) for (const p of b.posts) nowHidden.add(p.k);
      let { guards, gone } = dropFutureGuards(s, ctx, c.phase, nowHidden);
      // νέες μέρες ισχύος: όσες υπηρεσίες έχουν μπει για μέρες εκτός τους (από αύριο και μετά) βγαίνουν, όπως στην «Ανενεργή»
      if ((nb.from !== b.from || nb.to !== b.to) && (nb.from || nb.to)) {
        const r = dropFutureGuards({ ...s, guards }, ctx, c.phase, new Set(nb.posts.map(p => p.k)), d => !blockOn(nb, d)); guards = r.guards; gone += r.gone;
      }
      return { state: { ...s, guards, settings }, text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ', ' + name + ': άλλαξαν τα στοιχεία' + (gone ? ', βγήκαν ' + gone + (gone === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' από αύριο και μετά' : ''), files: [] };
    }
    case 'blockVersion': {
      const list = blocksOf(s.settings, c.phase); const i = list.findIndex(x => x.id === c.id); const b = list[i];
      if (!b || b.gone) throw new Error('Δεν βρέθηκε η υπηρεσία');
      if (b.kind === 'ly') throw new Error('Ο Λ/Υ και ο Δ/Υ δεν έχουν εκδόσεις');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(c.from)) throw new Error('Η μέρα δεν είναι σωστή');
      if (c.from <= ctx.today) throw new Error('Η νέα έκδοση ξεκινά από αύριο και μετά (οι περασμένες υπηρεσίες δεν αλλάζουν)');
      if (!blockOn(b, c.from) || (b.from && b.from >= c.from)) throw new Error('Η μέρα πρέπει να είναι μέσα στις μέρες της υπηρεσίας, μετά την πρώτη τους');
      const id = 'x' + ctx.newId().replace(/[^a-z0-9]/gi, '').slice(0, 8); const used = usedKeys(s.settings);
      const keys = b.posts.map((p, q) => { let k = id + '_' + (q + 1); while (used.has(k)) k += 'x'; used.add(k); return k; });
      const copy: BlockDef = { ...b, id, of: b.of || b.id, from: c.from, posts: b.posts.map((p, q) => ({ ...p, k: keys[q] })) };
      delete copy.gone;
      const old: BlockDef = { ...b, to: addDays(c.from, -1) };
      const nl = [...list]; nl[i] = old; nl.splice(i + 1, 0, copy);
      // οι υπηρεσίες που έχουν μπει από τη μέρα και μετά περνούν στα κλειδιά της νέας έκδοσης (ίδια θέση, ίδιο άτομο)· ο μόνιμος της θέσης το ίδιο
      let guards = s.guards;
      if (c.phase === (s.settings.phase || 'sven')) {
        guards = { ...s.guards };
        for (const d in guards) if (d >= c.from) { const g = { ...guards[d] }; let m = false; b.posts.forEach((p, q) => { if (g[p.k] != null) { g[keys[q]] = g[p.k]; delete g[p.k]; m = true; } }); if (m) guards[d] = g; }
      }
      let settings = withBlocks(s.settings, c.phase, nl);
      const fx = s.settings.fixed; if (fx && b.posts.some(p => fx[p.k])) settings = { ...settings, fixed: { ...fx, ...Object.fromEntries(b.posts.filter(p => fx[p.k]).map((p, q) => [keys[b.posts.indexOf(p)], fx[p.k]])) } };
      return { state: { ...s, guards, settings }, text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ', ' + b.name + ': νέα έκδοση από ' + dmy(c.from) + ' (η παλιά τελειώνει ' + dmy(old.to!) + ')', files: [] };
    }
    case 'delBlock': {
      const list = blocksOf(s.settings, c.phase); const b = list.find(x => x.id === c.id); if (!b || b.gone) throw new Error('Δεν βρέθηκε η υπηρεσία');
      let nb: BlockDef, name = b.name, keys: string[];
      if (c.k) {
        // ο Λ/Υ ή ο Δ/Υ μόνος του: η θέση του κρύβεται και μένει με τη μέρα διαγραφής
        const p = b.kind === 'ly' ? b.posts.find(x => x.k === c.k) : undefined; if (!p || p.gone) throw new Error('Δεν βρέθηκε ο ' + (c.k === 'ly' ? 'Λ/Υ' : 'Δ/Υ'));
        nb = { ...b, posts: b.posts.map(x => (x.k === c.k ? { ...x, hidden: true, gone: ctx.today } : x)) }; name = p.label; keys = [p.k];
      } else {
        if (b.kind === 'ly') throw new Error('Ο Λ/Υ και ο Δ/Υ διαγράφονται ένας-ένας');
        nb = goneBlock(b, ctx.today); keys = b.posts.map(x => x.k);
      }
      // οι υπηρεσίες της από αύριο και μετά βγαίνουν (όπως στην «Ανενεργή»)· οι περασμένες μένουν στον Έλεγχο, με τους κωδικούς τους
      const { guards, gone } = dropFutureGuards(s, ctx, c.phase, new Set(keys));
      return { state: { ...s, guards, settings: withBlocks(s.settings, c.phase, list.map(x => (x.id === c.id ? nb : x))) }, text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ': διαγράφηκε η υπηρεσία ' + name + (gone ? ', ' + (gone === 1 ? 'βγήκε 1 υπηρεσία' : 'βγήκαν ' + gone + ' υπηρεσίες') + ' από αύριο και μετά' : ''), files: [] };
    }
    case 'restoreBlock': {
      const list = blocksOf(s.settings, c.phase); const b = list.find(x => x.id === c.id);
      if (!b || (c.k ? !b.posts.find(x => x.k === c.k)?.gone : !b.gone)) throw new Error('Δεν βρέθηκε διαγραμμένη υπηρεσία');
      const nb: BlockDef = c.k ? { ...b, posts: b.posts.map(x => { if (x.k !== c.k) return x; const { gone: _g, hidden: _h, ...r } = x; return r; }) } : (({ gone: _g, hidden: _h, ...r }) => r as BlockDef)(b);
      return { state: { ...s, settings: withBlocks(s.settings, c.phase, list.map(x => (x.id === c.id ? nb : x))) }, text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ': ξαναμπήκε η υπηρεσία ' + (c.k ? (c.k === 'ly' ? 'Λ/Υ' : 'Δ/Υ') : b.name), files: [] };
    }
    case 'setLyPost': {
      const list = blocksOf(s.settings, c.phase); const b = list.find(x => x.kind === 'ly' && x.posts.some(p => p.k === c.k)); const p = b?.posts.find(x => x.k === c.k);
      if (!b || !p) throw new Error('Δεν βρέθηκε ο ' + (c.k === 'ly' ? 'Λ/Υ' : 'Δ/Υ')); if (p.gone) throw new Error('Έχει διαγραφεί');
      if (!!p.hidden === c.hidden) return { state: s, text: '', files: [] };
      const nb: BlockDef = { ...b, posts: b.posts.map(x => { if (x.k !== c.k) return x; const { hidden: _h, ...r } = x; return c.hidden ? { ...r, hidden: true } : r; }) };
      const { guards, gone } = c.hidden ? dropFutureGuards(s, ctx, c.phase, new Set([c.k])) : { guards: s.guards, gone: 0 };
      return { state: { ...s, guards, settings: withBlocks(s.settings, c.phase, list.map(x => (x.id === b.id ? nb : x))) }, text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ', ' + p.label + ': ' + (c.hidden ? 'ανενεργός' + (gone ? ', ' + (gone === 1 ? 'βγήκε 1 υπηρεσία' : 'βγήκαν ' + gone + ' υπηρεσίες') + ' από αύριο και μετά' : '') : 'ενεργός'), files: [] };
    }
    case 'setBlock': {
      const list = blocksOf(s.settings, c.phase); const b = list.find(x => x.id === c.id); if (!b) throw new Error('Δεν βρέθηκε η υπηρεσία');
      // «Ενεργή» (Michael, 20/10): ανενεργή = hidden, δεν σβήνεται. Δεν μπαίνει στις θέσεις, στην αυτόματη συμπλήρωση και
      // στο έντυπο· οι υπηρεσίες που έγιναν μένουν στον έλεγχο υπηρεσιών, στη δικαιοσύνη και στην καρτέλα. Όσες είχαν
      // μπει για αύριο και μετά βγαίνουν (αλλιώς θα μετρούσαν χωρίς να φαίνονται)· η σημερινή μένει, μπορεί να έγινε ήδη.
      // Μόνο στο έντυπο που ισχύει: οι θέσεις του άλλου εντύπου μπορεί να έχουν τα ίδια κλειδιά (θαλαμοφύλακες, μαγειρεία).
      if (b.gone) throw new Error('Η υπηρεσία έχει διαγραφεί');
      if (b.kind === 'ly') throw new Error('Ο Λ/Υ και ο Δ/Υ αλλάζουν ένας-ένας (ανενεργός ή διαγραφή)');
      const { guards, gone } = c.patch.hidden && !b.hidden ? dropFutureGuards(s, ctx, c.phase, new Set(b.posts.map(p => p.k))) : { guards: s.guards, gone: 0 };
      const what = c.patch.keep != null && c.patch.hidden == null ? (c.patch.keep ? 'ανενεργή, μένει στο έντυπο' : 'ανενεργή, φεύγει από το έντυπο') : c.patch.hidden != null ? (c.patch.hidden ? 'ανενεργή' + (gone ? ', βγήκαν ' + gone + (gone === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ' από αύριο και μετά' : '') : 'ενεργή') : c.patch.armed != null ? (c.patch.armed ? 'ένοπλη' : 'άοπλη') : c.patch.armWeapon != null ? (c.patch.armWeapon === 'post' ? 'το όπλο είναι της θέσης (περνά από χέρι σε χέρι)' : 'το κάθε άτομο βγάζει το δικό του όπλο') : 'άλλαξε';
      // «δικό του» είναι η προεπιλογή: δεν γράφεται στις ρυθμίσεις
      const nb = (x: BlockDef): BlockDef => { const y = { ...x, ...c.patch }; if (y.armWeapon !== 'post') delete y.armWeapon; if (y.armed) delete y.only; if (!y.keep || !y.hidden) delete y.keep; return y; };
      return { state: { ...s, guards, settings: withBlocks(s.settings, c.phase, list.map(x => (x.id === c.id ? nb(x) : x))) }, text: 'ΦΡΟΥΡΑ ' + phaseName(s.settings, c.phase) + ', ' + b.name + ': ' + what, files: [] };
    }
    case 'setNightTraining': {
      const nightTraining = { ...(s.nightTraining || {}) };
      if (c.on === !!nightTraining[c.date]) return { state: s, text: '', files: [] };
      if (c.on) nightTraining[c.date] = true; else delete nightTraining[c.date];
      return { state: { ...s, nightTraining }, text: (c.on ? 'Βραδινή εκπαίδευση ' : 'Βγήκε η βραδινή εκπαίδευση ') + dayWord(c.date, ctx.today) + ' ' + dm(c.date) + (c.on ? ' (δεν μετρά στη στέρηση εξόδου)' : ''), files: [] };
    }
    case 'setDutyOnce': {
      const cur = s.dutyOnce?.[c.date] || [];
      if (c.once === cur.includes(c.who)) return { state: s, text: '', files: [] };
      const list = c.once ? [...cur, c.who] : cur.filter(w => w !== c.who);
      const dutyOnce = { ...(s.dutyOnce || {}) }; if (list.length) dutyOnce[c.date] = list; else delete dutyOnce[c.date];
      const cd = c.who.startsWith('c:') ? (s.cadreList || []).find(x => x.id === c.who.slice(2)) : undefined; const p = cd ? undefined : personMap(s.people).get(Number(c.who));
      const name = cd ? rankTxt(cd) + ' ' + cd.last : p ? shortName(p) : c.who;
      return { state: { ...s, dutyOnce }, text: name + ', ' + dm(c.date) + ': οι υπηρεσίες της μέρας μετρούν για ' + (c.once ? '1' : '2'), files: [] };
    }
    case 'setWeekRules': {
      const week: Record<number, DayPlan> = {}; const parts: string[] = [];
      for (let w = 0; w < 7; w++) {
        const cur = weekRow(s.rules, w), nx: WeekRow = { ...cur, ...timesOf(c.week[w] || {}, DOW_FULL[w]) }; const def = defaultRow(w);
        checkOrder(nx, DOW_FULL[w]);
        parts.push(...planDiff(cur, nx).map(x => DOW_FULL[w] + ' ' + x));
        const row: DayPlan = {}; for (const k of ['out', 'backOut', 'backDn', 'train'] as const) if (nx[k] !== def[k]) (row as any)[k] = nx[k];
        if (Object.keys(row).length) week[w] = row;
      }
      if (!parts.length) return { state: s, text: '', files: [] };
      const rules = { ...s.rules }; if (Object.keys(week).length) rules.week = week; else delete rules.week;
      return { state: { ...s, rules }, text: 'Ώρες εξόδου και επιστροφής: ' + parts.join(' · '), files: ['Εξοδούχοι-Παραμένοντες'] };
    }
    case 'setDayPlan': {
      const base = baseOf(s, c.date), old = s.dayPlan?.[c.date];
      const day = DOW_FULL[weekday(c.date)] + ' ' + dm(c.date), nx: WeekRow = { ...base, ...timesOf(c.plan, day) }; checkOrder(nx, day);
      const row: DayPlan = {}; for (const k of ['out', 'backOut', 'backDn', 'train'] as const) if (nx[k] !== base[k]) (row as any)[k] = nx[k];
      if (JSON.stringify(row) === JSON.stringify(old || {})) return { state: s, text: '', files: [] };
      const dayPlan = { ...(s.dayPlan || {}) }; if (Object.keys(row).length) dayPlan[c.date] = row; else delete dayPlan[c.date];
      const what = Object.keys(row).length ? planDiff(base, nx).map(x => x.replace(/^(.*) (\S+) → (\S+)$/, '$1 $3 (αντί $2)')).join(', ') : 'πίσω στην προεπιλογή';
      return { state: { ...s, dayPlan }, text: 'Ώρες εξόδου ' + day + ': ' + what, files: ['Εξοδούχοι-Παραμένοντες'] };
    }
    case 'setHd': {
      const hd = { ...(s.hd || {}) }; const had = !!hd[c.date];
      if (c.doc) hd[c.date] = cleanHd(c.doc); else delete hd[c.date];
      if (!c.doc && !had) return { state: s, text: '', files: [] };
      return { state: { ...s, hd }, text: 'Ημερήσια Διαταγή ' + dm(c.date) + (c.doc ? ': βγήκε' : ': ξανά από τα δεδομένα'), files: [] };
    }
    case 'setImer': {
      const pm = personMap(s.people); const day = { ...(s.imer?.[c.date] || {}) }; const parts: string[] = [];
      for (const x of c.cells) {
        const p = pm.get(x.pid); if (!p) continue;
        const v = upper(x.text).replace(/\s+/g, ' ').trim().slice(0, 24);
        if ((day[x.pid] || '') === v) continue;
        if (v) day[x.pid] = v; else delete day[x.pid];
        parts.push(shortName(p) + (v ? ' → ' + v : ': πίσω στο αυτόματο'));
      }
      if (!parts.length) return { state: s, text: '', files: [] };
      const imer = { ...(s.imer || {}) }; if (Object.keys(day).length) imer[c.date] = day; else delete imer[c.date];
      return { state: { ...s, imer }, text: 'Ημερολόγιο κωλυομένων ' + dm(c.date) + ': ' + (parts.length > 3 ? parts.length + ' κελιά' : parts.join(', ')), files: [] };
    }
    case 'setDayPlans': {
      let next = s; const files: string[] = [], texts: string[] = [];
      for (const x of c.plans) { const r = run(next, { t: 'setDayPlan', date: x.date, plan: x.plan }, ctx); next = r.state; if (r.text) { texts.push(r.text); files.push(...r.files); } }
      return { state: next, text: texts.join(' · '), files: [...new Set(files)] };
    }
    case 'setBackFix': {
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      let o = statusesOn(s.statuses, c.pid, c.day).find(x => TYPES[x.type].cat === 'out'); let base = s;
      // αυτόματος εξοδούχος (autoOut.ts): πρώτα αποθηκεύεται η έξοδός του, και μετά η διόρθωση (η διόρθωση χρειάζεται αποθηκευμένη έξοδο)
      if (!o && autoOutsOn(s, c.day).outs.has(c.pid)) { o = { id: ctx.newId(), pid: c.pid, type: 'OUT', from: c.day, to: c.day }; base = { ...s, statuses: [...s.statuses, o] }; }
      if (!o) throw new Error(shortName(p) + ' δεν είναι εξοδούχος ή ΔΝ ' + dm(c.day));
      const why = String(c.why ?? '').replace(/\s+/g, ' ').trim(); if (!why) throw new Error('Γράψε τον λόγο της διόρθωσης');
      if (!!c.stay === !!c.at) throw new Error('Διάλεξε «δεν γυρνά, συνεχίζει» ή πότε γυρνά');
      let at: BackFix['at'];
      if (c.at) {
        const time = normTime(c.at.time); if (!time) throw new Error('Η ώρα επιστροφής δεν είναι σωστή');
        if (c.at.day < (o.type === 'DN' ? addDays(c.day, 1) : c.day)) throw new Error('Η επιστροφή είναι πριν από την έξοδο');
        at = { day: c.at.day, time };
      }
      const fix: BackFix = { id: c.pid + ':' + c.day, pid: c.pid, day: c.day, ...(at ? { at } : { stay: true as const }), why };
      const fixes = s.backFix || []; const old = fixes.find(x => x.id === fix.id);
      if (old && JSON.stringify(old) === JSON.stringify(fix)) return { state: s, text: '', files: [] };
      return { state: { ...base, backFix: [...fixes.filter(x => x.id !== fix.id), fix] }, text: 'Διόρθωση επιστροφής ' + shortName(p) + ' (' + outLbl(o) + ' ' + dm(c.day) + '): ' + (at ? 'γυρνά ' + DOW_FULL[weekday(at.day)] + ' ' + dm(at.day) + ' ' + at.time : 'δεν γυρνά, συνεχίζει') + ' · λόγος: ' + why, files: ['Εξοδούχοι-Παραμένοντες'] };
    }
    case 'delBackFix': {
      const fixes = s.backFix || []; const old = fixes.find(x => x.id === c.id); if (!old) return { state: s, text: '', files: [] };
      const p = pm.get(old.pid);
      return { state: { ...s, backFix: fixes.filter(x => x.id !== c.id) }, text: 'Διόρθωση επιστροφής' + (p ? ' ' + shortName(p) : '') + ' ' + dm(old.day) + ': πίσω στο αυτόματο', files: ['Εξοδούχοι-Παραμένοντες'] };
    }
    case 'addMove': {
      if (!isUnit(s.settings)) throw new Error('Οι κινήσεις δύναμης υπάρχουν μόνο στη Λειτουργία μονάδας');
      const p = pm.get(c.pid); if (!p) throw new Error('Δεν βρέθηκε το άτομο');
      if (!ISO.test(c.on)) throw new Error('Λάθος ημερομηνία');
      if (c.back && (!ISO.test(c.back) || c.back <= c.on)) throw new Error('Η επιστροφή πρέπει να είναι μετά την ημέρα που φεύγει');
      if (c.on > addDays(ctx.today, 366)) throw new Error('Η ημερομηνία δεν μπορεί να είναι πάνω από ένα χρόνο μπροστά');
      if (c.dir === 'out' && !(c.why || '').trim()) throw new Error('Διάλεξε τον λόγο');
      const pend = (p.moves || []).filter(x => !x.done);
      if (c.dir === 'out' && !p.active && !pend.some(x => x.dir === 'in')) throw new Error(shortName(p) + ' είναι ήδη εκτός δύναμης');
      // Επιστροφή από λόγο που μένει σε δύναμη (Michael, 1/12): κλείνει το «έως» της κατάστασης την προηγούμενη μέρα (ή τη σβήνει, αν δεν είχε αρχίσει)
      const stay = c.dir === 'in' && p.active ? openStay(s, p) : undefined;
      if (c.dir === 'in' && p.active && !pend.some(x => x.dir === 'out') && !stay) throw new Error(shortName(p) + ' είναι ήδη σε δύναμη');
      if (stay && !pend.some(x => x.dir === 'out')) {
        if (c.on <= stay.st.from) {   // δεν είχε αρχίσει: σαν να μην έγινε η κίνηση
          const people = s.people.map(x => (x === p ? { ...p, moves: p.moves!.filter(m => m.id !== stay.m.id && m.of !== stay.m.id) } : x));
          return { state: { ...s, people, statuses: s.statuses.filter(x => x.id !== stay.st.id) }, text: 'Κίνηση δύναμης: ' + shortName(p) + ' δεν φεύγει πια (' + stay.m.why + ')', files: ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] };
        }
        const statuses = s.statuses.map(x => { if (x.id !== stay.st.id) return x; const y: Status = { ...x, to: addDays(c.on, -1) }; delete y.open; return y; });
        const moves = p.moves!.map(m => (m.id === stay.m.id ? { ...m, back: c.on } : m)); moves.push({ id: ctx.newId(), dir: 'in', why: 'ΕΠΙΣΤΡΟΦΗ', on: c.on, of: stay.m.id, done: true });
        return { state: { ...s, statuses, people: s.people.map(x => (x === p ? { ...p, moves } : x)) }, text: 'Κίνηση δύναμης: ' + shortName(p) + ' ξαναγυρνά ' + dm(c.on) + ' (' + stay.m.why + ' ως ' + dm(addDays(c.on, -1)) + ')', files: ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] };
      }
      const id = ctx.newId(); const why = upper((c.why || '').replace(/\s+/g, ' ').trim()); const where = upper((c.where || '').replace(/\s+/g, ' ').trim());
      // Απόσπαση (Michael, 18/11): μένει σε δύναμη ως απών (κατάσταση APS, στήλη «Αποσπασμένοι σε άλλη μονάδα» της ΗΚΑΙ), από την ημέρα της κίνησης ως την προηγούμενη της επιστροφής (χωρίς επιστροφή: χωρίς λήξη). Οι παλιές κινήσεις Απόσπασης μένουν όπως ήταν
      if (c.dir === 'out' && why === APS_WHY) {
        const r = run(s, { t: 'declare', cmd: { type: 'APS', pids: [p.id], from: c.on, to: c.back ? addDays(c.back, -1) : c.on, open: !c.back, ...(where ? { note: where } : {}) } }, ctx);
        return { ...r, text: 'Απόσπαση: ' + shortName(p) + (c.on > ctx.today ? ' φεύγει σε απόσπαση στις ' + dm(c.on) : ' σε απόσπαση από ' + dm(c.on)) + (where ? ' (' + where + ')' : '') + (c.back ? ', επιστρέφει ' + dm(c.back) : ', χωρίς λήξη') + ' · μένει σε δύναμη, απών' };
      }
      // Νέος λόγος κίνησης που μένει σε δύναμη (Michael, 1/12, Ρυθμίσεις › Λίστες › Λόγοι κίνησης): κατάσταση APS με kind = ο λόγος, όπως η Απόσπαση (απών, χωρίς υπηρεσίες και έξοδο)·
      // πώς μετρά στην ΗΚΑΙ το λέει ο λόγος. Η κίνηση γράφεται στο ιστορικό ως done· οι παλιές κινήσεις και οι λόγοι «Εκτός δύναμης» μένουν όπως ήταν
      if (c.dir === 'out' && moveStays(why, s.settings.lists)) {
        const r = run(s, { t: 'declare', cmd: { type: 'APS', kind: why, pids: [p.id], from: c.on, to: c.back ? addDays(c.back, -1) : c.on, open: !c.back, ...(where ? { note: where } : {}) } }, ctx);
        const old = new Set(s.statuses.map(x => x.id)); const made = r.state.statuses.find(x => !old.has(x.id) && x.pid === p.id && x.type === 'APS' && x.kind === why);
        const moves: Move[] = [...(p.moves || []), { id, dir: 'out', why, ...(where ? { where } : {}), on: c.on, ...(c.back ? { back: c.back } : {}), done: true, ...(made ? { st: made.id } : {}) }];
        if (c.back) moves.push({ id: ctx.newId(), dir: 'in', why: 'ΕΠΙΣΤΡΟΦΗ', on: c.back, of: id, done: true });
        // όσο λείπει δεν κάνει υπηρεσία: φεύγει από τις υπηρεσίες που είχε από την ημέρα της κίνησης (ή από σήμερα) ως την επιστροφή, όπως όποιος βγαίνει εκτός δύναμης
        let st2 = r.state; let gone = 0; const first = c.on > ctx.today ? c.on : ctx.today; const last = c.back ? addDays(c.back, -1) : '9999-12-31';
        for (const d of Object.keys(st2.guards).filter(d => d >= first && d <= last)) for (const [k, pid] of Object.entries(st2.guards[d] || {})) if (pid === p.id) { st2 = setGuard(st2, d, k, null); gone++; }
        return { ...r, files: gone ? [...new Set([...r.files, 'Υπηρεσίες', 'Έλεγχος υπηρεσιών'])] : r.files, state: { ...st2, people: st2.people.map(x => (x.id === p.id ? { ...x, moves } : x)) }, text: 'Κίνηση δύναμης: ' + shortName(p) + (c.on > ctx.today ? ' φεύγει στις ' + dm(c.on) : ' από ' + dm(c.on)) + ' (' + moveWhy(why, where) + ')' + (c.back ? ', επιστρέφει ' + dm(c.back) : ', χωρίς λήξη') + ' · ' + moveEffect(why, s.settings.lists, HK()) + (gone ? ' (βγήκε από ' + gone + (gone === 1 ? ' υπηρεσία)' : ' υπηρεσίες)') : '') };
      }
      const mv: Move = c.dir === 'out' ? { id, dir: 'out', why, ...(where ? { where } : {}), on: c.on, ...(c.back ? { back: c.back } : {}) } : { id, dir: 'in', why: why || 'ΕΠΙΣΤΡΟΦΗ', ...(where ? { where } : {}), on: c.on };
      const moves = [...(p.moves || []), mv];
      if (c.dir === 'out' && c.back) moves.push({ id: ctx.newId(), dir: 'in', why: 'ΕΠΙΣΤΡΟΦΗ', on: c.back, of: id });
      const state = { ...s, people: s.people.map(x => (x === p ? { ...p, moves } : x)) };
      const r = applyDueMoves(state, ctx.today, [p.id]);
      const sched = (c.dir === 'out' ? shortName(p) + ' φεύγει' : shortName(p) + ' ξαναμπαίνει σε δύναμη') + ' στις ' + dm(c.on) + (c.dir === 'out' ? ' (' + moveWhy(why, where) + ')' : '') + (c.back ? ', επιστρέφει ' + dm(c.back) : '') + heldNote(state, p.id);
      const text = r.texts.length ? 'Κίνηση δύναμης: ' + r.texts.join('; ') + (r.gone ? ' (βγήκε από ' + r.gone + (r.gone === 1 ? ' υπηρεσία' : ' υπηρεσίες') + ')' : '') + (c.back ? ', επιστρέφει ' + dm(c.back) : '') : 'Κίνηση δύναμης: ' + sched;
      return { state: r.state, text, files: r.gone ? ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [] };
    }
    case 'cancelMove': {
      const p = pm.get(c.pid); const m = p?.moves?.find(x => x.id === c.id);
      if (!p || !m) throw new Error('Δεν βρέθηκε η κίνηση');
      if (m.done) throw new Error('Η κίνηση έχει ήδη γίνει');
      const moves = p.moves!.filter(x => x.id !== c.id && x.of !== c.id); const q: Person = { ...p, moves }; if (!moves.length) delete q.moves;
      return { state: { ...s, people: s.people.map(x => (x === p ? q : x)) }, text: 'Ακυρώθηκε η κίνηση δύναμης: ' + shortName(p) + (m.dir === 'out' ? ' φεύγει' : ' ξαναμπαίνει') + ' στις ' + dm(m.on), files: [] };
    }
    case 'dischargeEsso': {
      if (!isUnit(s.settings)) throw new Error('Η απόλυση ΕΣΣΟ υπάρχει μόνο στη Λειτουργία μονάδας');
      if (!ISO.test(c.on)) throw new Error('Λάθος ημερομηνία');
      const e = parseEsso(c.esso); const ids = [...new Set(c.pids)];
      if (!ids.length) throw new Error('Διάλεξε τουλάχιστον έναν στρατιώτη');
      const people = s.people.map(p => {
        if (!ids.includes(p.id)) return p;
        if (!p.active) throw new Error(shortName(p) + ' είναι ήδη εκτός δύναμης');
        return { ...p, moves: [...(p.moves || []), { id: ctx.newId(), dir: 'out' as const, why: 'ΑΠΟΛΥΣΗ', on: c.on }] };
      });
      if (ids.some(id => !pm.has(id))) throw new Error('Δεν βρέθηκε το άτομο');
      const r = applyDueMoves({ ...s, people }, ctx.today, ids);
      const held = heldWarn(s, ids);   // Σ9: χρεωμένα του Μητρώου όσων φεύγουν (και αν η απόλυση είναι μελλοντική)
      return { state: r.state, text: 'Απόλυση ΕΣΣΟ ' + (e ? essoPersonTxt(e) : c.esso) + ': ' + ids.length + (ids.length === 1 ? ' στρατιώτης' : ' στρατιώτες') + ' ' + (c.on <= ctx.today ? 'εκτός δύναμης από ' : 'εκτός δύναμης στις ') + dm(c.on) + (held ? ' · ' + held : ''), files: r.gone ? ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [] };
    }
    case 'applyMoves': {
      const r = isUnit(s.settings) ? applyDueMoves(s, ctx.today) : { state: s, texts: [] as string[], gone: 0 };
      return { state: r.state, text: r.texts.length ? 'Κινήσεις δύναμης που έφτασε η ημέρα τους: ' + r.texts.join('; ') : '', files: r.gone ? ['Υπηρεσίες', 'Έλεγχος υπηρεσιών'] : [], source: 'auto', undoable: false };
    }
    case 'extendOpen': {
      // Εγγραφές χωρίς λήξη (κενό «έως» στο Excel): ισχύουν και σήμερα. Χωρίς γραμμή ιστορικού, δεν αναιρείται.
      const statuses = s.statuses.map(x => (x.open && x.to < ctx.today ? { ...x, to: ctx.today } : x));
      return { state: statuses.some((x, i) => x !== s.statuses[i]) ? { ...s, statuses } : s, text: '', files: [], source: 'auto', undoable: false };
    }
    case 'expire': {
      // Τα ιατρικά και οι ποινές που έληξαν «αφαιρούνται» (Κ-04, Κ-10): δεν αλλάζει κάτι στα δεδομένα, γράφεται μόνο στο
      // ιστορικό ώστε ο χρήστης να το δει. Όσα έληξαν από την προηγούμενη φορά (και όσο η εφαρμογή ήταν κλειστή) ως χθες.
      const since = s.lastExpire || addDays(ctx.today, -1);   // ίδια μέρα δεύτερη φορά: τίποτα
      const ex = s.statuses.filter(x => !x.pending && (s.lastExpire ? !x.open && RECORD_CATS.includes(TYPES[x.type].cat) && x.to >= since && x.to < ctx.today : isRecordExpiredOn(x, ctx.today)));
      return {
        state: s.lastExpire === ctx.today ? s : { ...s, lastExpire: ctx.today }, source: 'auto', undoable: false, files: [],
        text: ex.length ? 'Έληξαν και αφαιρέθηκαν ' + ex.length + ' καταχωρήσεις' : '',
        extra: ex.map(x => 'Έληξε: ' + (x.type === 'PUN' ? 'ποινή (' + punLbl(x.kind) + ')' : statusLbl(x, s.settings.lists)) + ' του ' + shortName(pm.get(x.pid)!) + ' (έως ' + dm(x.to) + ')')
      };
    }
  }
}

// Εισαγωγή/ενημέρωση από το Δυναμολόγιο: ταίριασμα με ΑΣΜ, αλλιώς με ονοματεπώνυμο + πατρώνυμο.
export const personKey = (p: { last: string; first: string; father: string }) => normGreek(p.last + '|' + p.first + '|' + p.father);
// Το άτομο μετά την εισαγωγή: αλλάζουν μόνο τα πεδία που έφερε η γραμμή. Χωρίς «σε δύναμη» στη γραμμή (το αρχείο δεν έχει
// φύλλο ΕΚΤΟΣ), όποιος είναι στο Δυναμολόγιο ξαναμπαίνει σε δύναμη, εκτός αν τον έβγαλε φύλλο ΕΚΤΟΣ ΔΥΝΑΜΗΣ (άλλο αρχείο).
// Όποιος ξαναμπαίνει σε δύναμη χάνει τη σημείωση «Εκτός δύναμης…» που είχε γράψει η εφαρμογή.
function mergeRow(ex: Person, r: ImportRow): Person {
  const auto = ex.notes.startsWith(OUT_NOTE);
  const active = r.active ?? (ex.active || !auto);
  const next: Person = { ...ex, ...r, id: ex.id, active };
  delete next.added; if (!next.origin) delete next.origin;
  for (const k of [...PKEYS, ...XKEYS]) if (!next[k]) delete next[k];   // κενό κελί IBAN/ΑΜΚΑ/ΑΦΜ (ή e-mail, ομάδας αίματος) στο αρχείο = χωρίς
  if (active && r.notes === undefined && auto) next.notes = '';
  return next;
}
const newPerson = (r: ImportRow, id: number): Person => { const p: Person = { post: null, attached: false, notes: '', ...r, id, active: r.active ?? true }; if (!p.origin) delete p.origin; for (const k of [...PKEYS, ...XKEYS]) if (!p[k]) delete p[k]; return p; };
function importPeople(s: AppState, rows: ImportRow[], source: string, deactivateMissing: boolean): Result {
  const byAsm = new Map(s.people.filter(p => p.asm).map(p => [p.asm, p]));
  const byName = new Map(s.people.map(p => [personKey(p), p]));
  let nextId = nextPersonId(s);
  const seen = new Set<number>();
  const updated = new Map<number, Person>();
  const added: Person[] = [];
  for (const r of rows) {
    const ex = (r.asm && byAsm.get(r.asm)) || byName.get(personKey(r));
    if (ex) { seen.add(ex.id); updated.set(ex.id, mergeRow(ex, r)); }
    else added.push(newPerson(r, nextId++));
  }
  // Όσοι λείπουν από το νέο Δυναμολόγιο: αν δεν έχουν καμία καταχώρηση ή υπηρεσία σβήνονται (π.χ. λάθος γραμμές
  // παλιάς εισαγωγής), αλλιώς γίνονται «εκτός δύναμης» για να μείνει το ιστορικό τους.
  const used = new Set<number>(s.statuses.map(x => x.pid));
  Object.values(s.guards).forEach(g => Object.values(g).forEach(id => used.add(id)));
  let deact = 0, removed = 0;
  const people = s.people.flatMap(p => {
    const u = updated.get(p.id); if (u) return [u];
    if (deactivateMissing && !used.has(p.id)) { removed++; return []; }
    // νέος από την εφαρμογή που δεν είναι στο Δυναμολόγιο: τον έσβησε ο λοχίας, δεν ξαναγράφεται εκεί
    if (deactivateMissing && p.active) { deact++; const q = { ...p, active: false }; delete q.added; return [q]; }
    return [p];
  }).concat(added);
  const caps = { ...s.caps }; for (const k of Object.keys(caps)) if (!people.some(p => p.id === +k)) delete caps[+k];
  const parts = [added.length + ' νέα', updated.size + ' ενημερώθηκαν'].concat(deact ? [deact + ' εκτός δύναμης'] : [], removed ? [removed + ' αφαιρέθηκαν'] : []);
  return { state: { ...s, people, caps }, text: 'Εισαγωγή από ' + source + ': ' + parts.join(', '), files: [source], source: 'import' };
}

// Τι αλλάζει στον καθένα με μια εισαγωγή προσωπικού (για την προεπισκόπηση: «ΠΑΠΑΔΟΠΟΥΛΟΣ Γ.: Σ.Ι Ι1 → Ι3»)
const ROSTER_FIELDS: [keyof ImportRow, string][] = [['rank', 'βαθμός'], ['origin', 'προέλευση'], ['spec', 'Ο/Σ'], ['last', 'επώνυμο'], ['first', 'όνομα'], ['father', 'πατρώνυμο'], ['asm', 'ΑΣΜ'],
  ['phone', 'τηλέφωνο'], ['room', 'θάλαμος'], ['si', 'Σ.Ι'], ['post', 'πόστο'], ['role', 'ρόλος'], ['dn', 'ΔΝ'], ['active', 'σε δύναμη'], ['iban', 'IBAN'], ['amka', 'ΑΜΚΑ'], ['afm', 'ΑΦΜ'], ['email', 'e-mail'], ['relEmail', 'e-mail συγγενή'], ['blood', 'ομάδα αίματος']];
// μονάδα: ΕΣΣΟ, ημερομηνία εισαγωγής και Λόχος/Ίλη από το Δυναμολόγιο (μόνο σε Λειτουργία μονάδας, για να μη αλλάξει η προεπισκόπηση του κέντρου)
const UNIT_ROSTER_FIELDS: [keyof ImportRow, string][] = [['essos', 'ΕΣΣΟ'], ['inOn', 'ημ. εισαγωγής'], ['sub', 'λόχος']];
const rv = (v: unknown) => (v == null || v === '' ? '—' : v === true ? 'ναι' : v === false ? 'όχι' : String(v));
export function rosterChanges(s: AppState, rows: ImportRow[]): { changes: { who: string; what: string }[]; same: number } {
  const byAsm = new Map(s.people.filter(p => p.asm).map(p => [p.asm, p]));
  const byName = new Map(s.people.map(p => [personKey(p), p]));
  const changes: { who: string; what: string }[] = []; let same = 0;
  for (const r of rows) {
    const ex = (r.asm && byAsm.get(r.asm)) || byName.get(personKey(r)); if (!ex) continue;
    const next = mergeRow(ex, r) as unknown as Record<string, unknown>; const cur = ex as unknown as Record<string, unknown>;
    const what = (isUnit(s.settings) ? [...ROSTER_FIELDS, ...UNIT_ROSTER_FIELDS] : ROSTER_FIELDS).filter(([k]) => (r[k] !== undefined || k === 'active') && rv(cur[k] ?? (k === 'dn' ? false : null)) !== rv(next[k] ?? (k === 'dn' ? false : null)))
      .map(([k, label]) => (PKEYS.includes(k as PKey) ? label + ' άλλαξε' : label + ' ' + rv(cur[k] ?? (k === 'dn' ? false : null)) + ' → ' + rv(next[k])));   // IBAN/ΑΜΚΑ/ΑΦΜ: χωρίς τα νούμερα στην προεπισκόπηση
    if (what.length) changes.push({ who: fullName(ex), what: what.join(', ') }); else same++;
  }
  return { changes, same };
}

export const describeDay = (d: ISODate, today: ISODate) => dayNameIn(d, today);
