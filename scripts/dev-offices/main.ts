// The entry of the development package: opens one office, or the window that lists the offices.
//
// Purpose: with `--office=<folder>` it points `appData` and `documents` into that office and then requires the normal
//   app, so each office has its own database, settings and single-instance lock. With no `--office` it shows the
//   start window and starts each office as its own process. On a new install with `tree.json` it makes that tree and
//   puts sample data in its «Λόχος / Ίλη» offices (sampleStart.ts).
// Does NOT: change anything of the app (`dist/` is the normal build) or read its data (offices.ts and empty.ts do).
// Owner layer: scripts (dev tool only).
// Why: the app has one profile per process; a second process with another `appData` is the smallest way to have many.
// Covering test: test/dev-offices.test.ts (rules); the windows are tried by hand on the unpacked package.
import { app, BrowserWindow, dialog, ipcMain, Menu, screen, shell } from 'electron';
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { TIERS, tierRow } from '../../src/core/org';
import { createOffice, listOffices, makeTree, officeDir, removeOffice, removeProblem, type NewOffice } from './offices';
import { emptyFolders, makeSampleJobs } from './sampleStart';

const ROOT = path.resolve(process.env.GRAFEIO_DEV_ROOT || path.join(os.homedir(), 'Γραφείο Λοχία DEV'));
const ARG = '--office=';
const TITLE = 'Γραφείο Λοχία DEV';
const WASM = path.join(__dirname, '..', 'dist', 'main', 'sql-wasm.wasm');
const TREE = path.join(__dirname, 'tree.json');

/** Runs the normal app inside the office `folder`. */
function runOffice(folder: string): void {
  const dir = officeDir(ROOT, folder);
  if (!dir) {
    void app.whenReady().then(() => {
      dialog.showErrorBox(TITLE, `Δεν υπάρχει γραφείο «${folder}» στον φάκελο ${ROOT}.`);
      app.exit(1);
    });
    return;
  }
  // both before the app is required: it reads them while it loads
  app.setPath('appData', dir);
  app.setPath('userData', path.join(dir, 'Γραφείο Ίλης'));
  app.setPath('documents', path.join(dir, 'Έγγραφα'));
  nameWindows(`${listOffices(ROOT).find((o) => o.folder === folder)?.name ?? folder} · ${TITLE}`);
  // a run-time path: the app must not be bundled into this file
  require(path.join(__dirname, '..', 'dist', 'main', 'main.js'));
}

/** Gives the main window the title of the office; print windows keep their own. */
function nameWindows(title: string): void {
  app.on('browser-window-created', (_e, win) => {
    win.on('page-title-updated', (event) => {
      if (!win.webContents.getURL().endsWith('/renderer/index.html')) return;
      event.preventDefault();
      win.setTitle(title);
    });
  });
}

/** Starts an office as its own process; when it is open already, its lock makes it focus its window. */
function startOffice(folder: string): void {
  if (!officeDir(ROOT, folder) || jobs.busy(folder)) return;
  const args = [ARG + folder, ...(app.commandLine.hasSwitch('no-sandbox') ? ['--no-sandbox'] : [])];
  spawn(process.execPath, args, { detached: true, stdio: 'ignore' }).unref();
}

async function toTrash(win: BrowserWindow, folder: string): Promise<void> {
  const why = removeProblem(ROOT, folder, jobs.busy);
  if (why) {
    await dialog.showMessageBox(win, { type: 'warning', message: why });
    return;
  }
  const answer = await dialog.showMessageBox(win, {
    type: 'question',
    message: `Να πάει το «${folder}» στον κάδο;`,
    detail: 'Μαζί του πάνε τα δεδομένα και τα έγγραφά του.',
    buttons: ['Άκυρο', 'Στον κάδο'],
    defaultId: 0,
    cancelId: 0,
  });
  if (answer.response !== 1) return;
  const done = await removeOffice(ROOT, folder, (dir) => shell.trashItem(dir), jobs.busy);
  if (!done.ok) await dialog.showMessageBox(win, { type: 'warning', message: done.error });
}

/** The «⋯» menu of a row (a native menu, so the keyboard works in it as in any menu). */
async function rowMenu(win: BrowserWindow, folder: string): Promise<void> {
  const dir = officeDir(ROOT, folder);
  if (!dir) return;
  const empty = (await emptyFolders(ROOT, WASM, jobs)).includes(folder);
  Menu.buildFromTemplate([
    { label: 'Άνοιξε τον φάκελό του', click: () => void shell.openPath(dir) },
    ...(empty ? [{ label: 'Βάλε δείγμα δεδομένων', click: () => void jobs.add(folder) }] : []),
    { label: 'Στον κάδο…', enabled: !jobs.busy(folder), click: () => void toTrash(win, folder) },
  ]).popup({ window: win });
}

/** The start window, or null after it closed (the jobs go on). */
let win: BrowserWindow | null = null;
/** Set when the window closed while jobs ran: quit when they are done. */
let quitAfterJobs = false;

const jobs = makeSampleJobs({
  root: ROOT,
  wasm: WASM,
  script: path.join(__dirname, 'sampleJob.js'),
  appVersion: app.getVersion(),
  failed: (name, error) => {
    const options = { type: 'error' as const, message: `Δεν μπήκε δείγμα στο «${name}».`, detail: error };
    void (win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options));
  },
  idle: () => {
    if (quitAfterJobs && !win) app.quit();
  },
});

async function state() {
  const empty = new Set(await emptyFolders(ROOT, WASM, jobs));
  return {
    offices: listOffices(ROOT).map((o) => ({ ...o, empty: empty.has(o.folder), busy: jobs.busy(o.folder) })),
    tiers: TIERS.map((r) => ({ tier: r.tier, title: tierRow(r.tier).title })),
  };
}

function handlers(): void {
  ipcMain.handle('dev:state', state);
  ipcMain.handle('dev:create', (_e, input: NewOffice) =>
    createOffice(
      ROOT,
      {
        name: String(input?.name ?? ''),
        tier: Number(input?.tier),
        parent: input?.parent ? String(input.parent) : undefined,
      },
      jobs.busy,
    ),
  );
  ipcMain.handle('dev:open', (_e, folder: unknown) => startOffice(String(folder)));
  ipcMain.handle('dev:menu', (_e, folder: unknown) => (win ? rowMenu(win, String(folder)) : undefined));
  ipcMain.handle('dev:sample', async () => {
    for (const folder of await emptyFolders(ROOT, WASM, jobs)) jobs.add(folder);
  });
}

/** The first start of a new install: the offices of `tree.json` (when the package has one), with sample data. */
async function firstTree(): Promise<void> {
  if (!fs.existsSync(TREE) || listOffices(ROOT).length) return;
  try {
    for (const why of makeTree(ROOT, JSON.parse(fs.readFileSync(TREE, 'utf8')))) console.error('tree', why);
    for (const folder of await emptyFolders(ROOT, WASM, jobs)) jobs.add(folder);
  } catch (e) {
    // a bad tree file must not stop the window
    console.error('tree', e);
  }
}

function openWindow(): void {
  // 860 when the screen has the room, so the offices show without a scroll
  const room = screen.getPrimaryDisplay().workAreaSize.height - 40;
  win = new BrowserWindow({
    width: 720,
    height: Math.min(860, room),
    minWidth: 560,
    minHeight: 420,
    title: TITLE,
    useContentSize: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('closed', () => {
    win = null;
  });
  void win.loadFile(path.join(__dirname, 'start.html'));
}

/** The start window. It has its own profile and lock, and closing it leaves the offices open. */
function runStart(): void {
  app.setPath('userData', path.join(ROOT, '.start'));
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  app.on('second-instance', () => {
    if (!win) openWindow();
    else {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  // a job goes on when the window closes; the app quits after the last one
  app.on('window-all-closed', () => {
    quitAfterJobs = true;
    if (!jobs.count()) app.quit();
  });
  void app.whenReady().then(async () => {
    Menu.setApplicationMenu(null);
    handlers();
    await firstTree();
    openWindow();
  });
}

const office = process.argv.find((a) => a.startsWith(ARG));
if (office === undefined) runStart();
else runOffice(office.slice(ARG.length));
