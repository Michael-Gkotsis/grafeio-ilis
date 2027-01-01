// Public API of features/hk-veh-switch: the line «Τα οχήματα δεν μπαίνουν στην ΗΚΑΙ» with its switch (screens Οχήματα and ΗΚΑΙ).
// Import from here only (the architecture test rejects deep imports from other layers).
export { HkVehSwitch, useHkVeh } from './ui/HkVehSwitch';
export { REG_NOTE, vehSwitchShown } from './model/vehSwitch';
