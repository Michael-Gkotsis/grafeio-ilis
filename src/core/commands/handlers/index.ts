// The table of all command handlers.
//
// Purpose: `HANDLERS`: command type -> handler function. The mapped type makes a missing or misspelled key a compile
//   error.
// Does NOT: run anything itself; `run.ts` calls these.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: Phase 2.7 split of the old 3100-line commands.ts: the `switch` of `run` became a typed handler map, one
//   function per command type, grouped by topic, so every command can be read and tested on its own. The bodies are
//   the old `case` bodies, unchanged.
// Covering tests: test/golden-outputs.test.ts, test/rules.test.ts, test/duty-fuzz*.test.ts.
import { handleSaveMeasure, handleSetCadreSkip, handleSetCadreWho, handleSetMemberMeasure } from './measures';
import { handleApplyRanks, handleSetNewRanks } from './newRanks';
import { handleSetCadreRankRow } from './cadreRankRow';
import { handleSetRankSide } from './rankSide';
import { handleSetCadreGroup, handleSetCadreMember } from './cadreGroup';
import type { Command, Handler } from '../types';
import { handleDeclareMany, handleOuts } from './declare';
import { handleDeclareAny, handleReplaceAny } from './punDeclare';
import {
  handleEndStatus,
  handleDeleteStatus,
  handleCancelLeave,
  handleEndLeave,
  handleApprovePun,
  handleSetPunInfo,
  handleSetTimes,
  handleSetLeaveTop,
} from './statusEdits';
import { handleSaveRequest, handleDeleteRequest, handleDecideRequest } from './requests';
import {
  handleImportCadres,
  handleImportCadreAbs,
  handleOrderCadre,
  handleAddCadreAbs,
  handleDeleteCadreAbs,
} from './cadre';
import { handleDeleteCadre, handleDeletePerson } from './personDelete';
import {
  handleSaveCadreGrant,
  handleDeleteCadreGrant,
  handleSetCadreNoDuty,
  handleDeleteCadreNoDuty,
  handleClearCadrePlan,
} from './cadreLeave';
import { handleSaveCadreDuty, handleDeleteCadreDuty, handleSetCadreDuties, handleSetCadreDutyOf } from './cadreDuty';
import {
  handleAssign,
  handleSwapPosts,
  handleAutofillRange,
  handleFillMonth,
  handleAutofill,
  handleClearDay,
  handleRemoveDutyLog,
} from './duties';
import {
  handleSetRules,
  handleSetCap,
  handleSetOffDays,
  handleSetSkip,
  handleDelSkip,
  handleSetDutyProfile,
} from './dutyRules';
import { handleCalMark } from './calMark';
import { handleSwapDuties } from './swapDuties';
import { handleAssignDays } from './assignDays';
import { handleSetSettings, handleSetHkRows, handleSetHkCols, handlePrinted } from './settings';
import { handleAdaptTpl } from './adaptTpl';
import { handleSetCellMap, handleDropCellMap } from './cellMap';
import {
  handleSetPhase,
  handleAddPhase,
  handleRenamePhase,
  handleAddBlock,
  handleEditBlock,
  handleSetBlock,
} from './phases';
import { handleDelPhase, handleHidePhase, handleDelBlock, handleRestoreBlock, handleSetLyPost } from './blockDelete';
import { handleBlockVersion } from './blockVersion';
import { handleStayNext } from './stayNext';
import { handleRefillBroken } from './refillBroken';
import { handleSetServe } from './setServe';
import { handleSkipMany } from './skipMany';
import { handleMoveRoom } from './moveRoom';
import { handleApproveMany } from './approveMany';
import { handleEndLeaves } from './endLeaves';
import { handleClearStatuses } from './clearStatuses';
import {
  handleSetNightTraining,
  handleSetWeekRules,
  handleSetDayPlan,
  handleSetDayPlans,
  handleSetBackFix,
  handleDelBackFix,
} from './dayPlans';
import { handleSetOutRooms } from './outRooms';
import { handleSetDutyOnce } from './dutyOnce';
import { handleSetDutyHand } from './dutyHand';
import {
  handleUpdatePerson,
  handleAddPerson,
  handleAddPeople,
  handleSetBaseline,
  handleSetBaselines,
  handleSetPersonal,
  handleSetEke,
  handleSetPersonMove,
} from './people';
import {
  handleImportPeople,
  handleImportRecords,
  handleSetPeopleFields,
  handleImportCaps,
  handleImportDuties,
} from './imports';
import {
  handleAssetBulk,
  handleSaveAsset,
  handleDeleteAsset,
  handleRenameAssetType,
  handleAssetMaint,
  handleAssetState,
  handleAssetHolder,
  handleAssetGone,
} from './assets';
import { handleAssetFuel, handleAssetKm, handleAssetDriver } from './assetsVeh';
import { handleImportWeapons } from './assetsImport';
import { handleNote } from './notes';
import { handleBackDutyWeapons } from './backDutyWeapons';
import { handleView } from './tableViews';
import { handleProposal } from './proposals';
import { handleRoomPlan } from './roomPlans';
import { handleWeaponPlan } from './weaponPlans';
import { handleRoomPlace } from './roomPlaces';
import { handleClash } from './clash';
import { handleOwnField } from './ownFields';
import { handleDropApart, handleDropWish, handleSaveApart, handleSaveWish } from './wishes';
import { handleOrder } from './orders';
import { handleTakeExt } from './takeExt';
import { handleArriveFrom } from './arriveFrom';
import { handleCommon } from './common';
import {
  handleSetWeapons,
  handleWeaponOut,
  handleWeaponIn,
  handleEditWeaponMove,
  handleEditWeaponMoves,
  handleDeleteWeaponMove,
  handleFixDutyWeapon,
} from './weapons';
import { handleSetHd, handleSetImer, handleSetHkaiManual, handleSetHkaiLv, handleFreezeHkaiLv } from './hdHkai';
import { handleExtendOpen, handleExpire } from './auto';
import { handleAddMove, handleApplyMoves, handleCancelMove, handleDischargeEsso, handleRenameSub } from './unitMoves';
import { handleLeaveCadre, handleLeaveStrength, handleSaveCadreKeepOut } from './leaveStrength';
import { handleRenameEid } from './renameEid';
import { handleSwitchUnitKind } from './unitKind';
import { handleFirstSetup } from './firstSetup';
import { handleAddServices } from './addServices';

/**
 * Every command type and the function that runs it. The mapped type makes a missing or misspelled key a compile error.
 * @see run
 */
export const HANDLERS: { [T in Command['t']]: Handler<T> } = {
  declare: handleDeclareAny,
  declareMany: handleDeclareMany,
  outs: handleOuts,
  saveCadre: handleSaveCadreKeepOut,
  clashSeen: handleClash,
  clashTake: handleClash,
  importCadres: handleImportCadres,
  importCadreAbs: handleImportCadreAbs,
  orderCadre: handleOrderCadre,
  deleteCadre: handleDeleteCadre,
  deletePerson: handleDeletePerson,
  addCadreAbs: handleAddCadreAbs,
  deleteCadreAbs: handleDeleteCadreAbs,
  saveCadreGrant: handleSaveCadreGrant,
  deleteCadreGrant: handleDeleteCadreGrant,
  setCadreNoDuty: handleSetCadreNoDuty,
  deleteCadreNoDuty: handleDeleteCadreNoDuty,
  clearCadrePlan: handleClearCadrePlan,
  saveCadreDuty: handleSaveCadreDuty,
  deleteCadreDuty: handleDeleteCadreDuty,
  setCadreDuties: handleSetCadreDuties,
  setCadreDutyOf: handleSetCadreDutyOf,
  setCadreGroup: handleSetCadreGroup,
  setCadreMember: handleSetCadreMember,
  saveAsset: handleSaveAsset,
  assetBulk: handleAssetBulk,
  deleteAsset: handleDeleteAsset,
  renameAssetType: handleRenameAssetType,
  importWeapons: handleImportWeapons,
  assetMaint: handleAssetMaint,
  assetState: handleAssetState,
  assetHolder: handleAssetHolder,
  assetGone: handleAssetGone,
  assetFuel: handleAssetFuel,
  assetKm: handleAssetKm,
  assetDriver: handleAssetDriver,
  addRequest: handleSaveRequest,
  updateRequest: handleSaveRequest,
  deleteRequest: handleDeleteRequest,
  decideRequest: handleDecideRequest,
  approveMany: handleApproveMany,
  setPersonMove: handleSetPersonMove,
  setPunInfo: handleSetPunInfo,
  setTimes: handleSetTimes,
  setLeaveTop: handleSetLeaveTop,
  endStatus: handleEndStatus,
  deleteStatus: handleDeleteStatus,
  replaceStatus: handleReplaceAny,
  cancelLeave: handleCancelLeave,
  endLeave: handleEndLeave,
  endLeaves: handleEndLeaves,
  clearStatuses: handleClearStatuses,
  approvePun: handleApprovePun,
  assign: handleAssign,
  swapPosts: handleSwapPosts,
  swapDuties: handleSwapDuties,
  assignDays: handleAssignDays,
  autofillRange: handleAutofillRange,
  fillMonth: handleFillMonth,
  stayNext: handleStayNext,
  refillBroken: handleRefillBroken,
  autofill: handleAutofill,
  clearDay: handleClearDay,
  setRules: handleSetRules,
  setCap: handleSetCap,
  setOffDays: handleSetOffDays,
  setSkip: handleSetSkip,
  delSkip: handleDelSkip,
  calMark: handleCalMark,
  setDutyProfile: handleSetDutyProfile,
  setSettings: handleSetSettings,
  setHkRows: handleSetHkRows,
  setCadreRankRow: handleSetCadreRankRow,
  setRankSide: handleSetRankSide,
  saveMeasure: handleSaveMeasure,
  setMemberMeasure: handleSetMemberMeasure,
  setCadreSkip: handleSetCadreSkip,
  setCadreWho: handleSetCadreWho,
  setHkCols: handleSetHkCols,
  adaptTpl: handleAdaptTpl,
  setCellMap: handleSetCellMap,
  dropCellMap: handleDropCellMap,
  printed: handlePrinted,
  importPeople: handleImportPeople,
  importRecords: handleImportRecords,
  setPeopleFields: handleSetPeopleFields,
  importCaps: handleImportCaps,
  importDuties: handleImportDuties,
  removeDutyLog: handleRemoveDutyLog,
  setBaselines: handleSetBaselines,
  setDutyHand: handleSetDutyHand,
  updatePerson: handleUpdatePerson,
  renameEid: handleRenameEid,
  switchUnitKind: handleSwitchUnitKind,
  firstSetup: handleFirstSetup,
  renameSub: handleRenameSub,
  setPersonal: handleSetPersonal,
  setEke: handleSetEke,
  setWeapons: handleSetWeapons,
  weaponOut: handleWeaponOut,
  weaponIn: handleWeaponIn,
  backDutyWeapons: handleBackDutyWeapons,
  editWeaponMove: handleEditWeaponMove,
  editWeaponMoves: handleEditWeaponMoves,
  deleteWeaponMove: handleDeleteWeaponMove,
  fixDutyWeapon: handleFixDutyWeapon,
  addNote: handleNote,
  editNote: handleNote,
  doneNote: handleNote,
  deleteNote: handleNote,
  saveView: handleView,
  renameView: handleView,
  deleteView: handleView,
  copyView: handleView,
  takeSharedViews: handleView,
  saveWish: handleSaveWish,
  dropWish: handleDropWish,
  saveApart: handleSaveApart,
  dropApart: handleDropApart,
  saveOwnField: handleOwnField,
  moveOwnField: handleOwnField,
  setOwnVals: handleOwnField,
  setOwnMany: handleOwnField,
  saveRoomPlan: handleRoomPlan,
  deleteRoomPlan: handleRoomPlan,
  copyRoomPlan: handleRoomPlan,
  saveWeaponPlan: handleWeaponPlan,
  deleteWeaponPlan: handleWeaponPlan,
  giveBed: handleRoomPlace,
  leaveBed: handleRoomPlace,
  giveLocker: handleRoomPlace,
  leaveLockers: handleRoomPlace,
  setPlace: handleRoomPlace,
  spreadPlaces: handleRoomPlace,
  setLivesIn: handleRoomPlace,
  propose: handleProposal,
  answerProposal: handleProposal,
  seenProposal: handleProposal,
  cancelProposal: handleProposal,
  sendOrder: handleOrder,
  cancelOrder: handleOrder,
  takeOrders: handleOrder,
  takeExt: handleTakeExt,
  seenOrders: handleOrder,
  takeCommon: handleCommon,
  arriveFrom: handleArriveFrom,
  addPerson: handleAddPerson,
  addPeople: handleAddPeople,
  setBaseline: handleSetBaseline,
  setHkaiManual: handleSetHkaiManual,
  setHkaiLv: handleSetHkaiLv,
  freezeHkaiLv: handleFreezeHkaiLv,
  setPhase: handleSetPhase,
  addPhase: handleAddPhase,
  renamePhase: handleRenamePhase,
  delPhase: handleDelPhase,
  addBlock: handleAddBlock,
  addServices: handleAddServices,
  editBlock: handleEditBlock,
  setBlock: handleSetBlock,
  delBlock: handleDelBlock,
  blockVersion: handleBlockVersion,
  restoreBlock: handleRestoreBlock,
  setLyPost: handleSetLyPost,
  hidePhase: handleHidePhase,
  setNightTraining: handleSetNightTraining,
  setOutRooms: handleSetOutRooms,
  setDutyOnce: handleSetDutyOnce,
  setWeekRules: handleSetWeekRules,
  setDayPlan: handleSetDayPlan,
  setHd: handleSetHd,
  setImer: handleSetImer,
  setDayPlans: handleSetDayPlans,
  setBackFix: handleSetBackFix,
  delBackFix: handleDelBackFix,
  extendOpen: handleExtendOpen,
  expire: handleExpire,
  addMove: handleAddMove,
  cancelMove: handleCancelMove,
  dischargeEsso: handleDischargeEsso,
  applyMoves: handleApplyMoves,
  setNewRanks: handleSetNewRanks,
  applyRanks: handleApplyRanks,
  skipMany: handleSkipMany,
  moveRoom: handleMoveRoom,
  setServe: handleSetServe,
  leaveStrength: handleLeaveStrength,
  leaveCadre: handleLeaveCadre,
};
