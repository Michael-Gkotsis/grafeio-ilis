// The index of the «Βοήθεια» texts: every area in the order of the page, every job by id and the jobs of every day.
// Purpose: `HELP_AREAS`, `HELP_TASKS`, `DAILY`, `areaOfTask` and `areaOfTopic`.
// Does NOT: enter the first chunk of the app (only lazy code imports it; test/ux-names.test.ts) or decide what a closed
//   function hides (view.ts).
// Owner layer: renderer. Why: a new job goes into one area file (its `…Tasks` and a group of its `…Area`).
// Covering test: test/help-tasks.test.ts.
import { startArea, startTasks } from './areas/start';
import { homeArea, homeTasks } from './areas/home';
import { guardArea, guardTasks } from './areas/guard';
import { guardSetupTasks } from './areas/guardSetup';
import { guardCampTasks } from './areas/guardCamp';
import { outsArea, outsTasks } from './areas/outs';
import { peopleArea, peopleTasks } from './areas/people';
import { peopleRoomsTasks } from './areas/peopleRooms';
import { recordsArea, recordsTasks } from './areas/records';
import { recordsMoreTasks } from './areas/recordsMore';
import { cadreArea, cadreTasks } from './areas/cadre';
import { cadreDutyTasks } from './areas/cadreDuty';
import { hkaiArea, hkaiTasks } from './areas/hkai';
import { reportsArea, reportsTasks } from './areas/reports';
import { reportsPrintTasks } from './areas/reportsPrint';
import { analysesArea, analysesTasks } from './areas/analyses';
import { analysesOwnTasks } from './areas/analysesOwn';
import { analysesThingsTasks } from './areas/analysesThings';
import { weaponsArea, weaponsTasks } from './areas/weapons';
import { excelArea, excelTasks } from './areas/excel';
import { essoArea, essoTasks } from './areas/esso';
import { exchangeArea, exchangeTasks } from './areas/exchange';
import { templatesArea, templatesTasks } from './areas/templates';
import type { HelpArea, HelpTask } from './types';

export type { HelpArea, HelpTask };

/** The areas, in the order of the page. */
export const HELP_AREAS: readonly HelpArea[] = [
  startArea,
  homeArea,
  guardArea,
  outsArea,
  peopleArea,
  recordsArea,
  cadreArea,
  hkaiArea,
  reportsArea,
  analysesArea,
  weaponsArea,
  excelArea,
  essoArea,
  exchangeArea,
  templatesArea,
];

/** Every job by its id. */
export const HELP_TASKS: ReadonlyMap<string, HelpTask> = new Map(
  [
    ...startTasks,
    ...homeTasks,
    ...guardTasks,
    ...guardSetupTasks,
    ...guardCampTasks,
    ...outsTasks,
    ...peopleTasks,
    ...peopleRoomsTasks,
    ...recordsTasks,
    ...recordsMoreTasks,
    ...cadreTasks,
    ...cadreDutyTasks,
    ...hkaiTasks,
    ...reportsTasks,
    ...reportsPrintTasks,
    ...analysesTasks,
    ...analysesOwnTasks,
    ...analysesThingsTasks,
    ...weaponsTasks,
    ...excelTasks,
    ...essoTasks,
    ...exchangeTasks,
    ...templatesTasks,
  ].map((t) => [t.id, t]),
);

/** The list «Κάθε μέρα» of the front page. */
export const DAILY: readonly string[] = [
  'fill-day',
  'outs-day',
  'declare-leave',
  'back-from-leave',
  'hkai-make-day',
  'hd-make',
  'day-papers',
  'backup-usb',
];

/** @returns the area that lists the job, else undefined */
export const areaOfTask = (id: string): HelpArea | undefined =>
  HELP_AREAS.find((a) => a.groups.some((g) => g.tasks.includes(id)));

/** @returns the area that lists the reference topic, else undefined */
export const areaOfTopic = (id: string): HelpArea | undefined => HELP_AREAS.find((a) => a.refs.includes(id));
