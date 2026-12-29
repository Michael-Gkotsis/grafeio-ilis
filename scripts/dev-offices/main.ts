// The entry of the development package: opens one office, or the window that lists the offices.
//
// Purpose: with `--office=<folder>` it points `appData` and `documents` into that office and then requires the normal
//   app, so each office has its own database, settings and single-instance lock. With no `--office` it shows the
//   start window and starts each office as its own process.
// Does NOT: change anything of the app (`dist/` is the normal build) or read its data (offices.ts does the disk work).
// Owner layer: scripts (dev tool only).
// Why: the app has one profile per process; a second process with another `appData` is the smallest way to have many.
// Covering test: test/dev-offices.test.ts (rules); the windows are tried by hand on the unpacked package.
import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import { spawn } from 'child_process';
import os from 'os';
import path from 'path';
import { TIERS, tierRow } from '../../src/core/org';
import { createOffice, listOffices, officeDir, removeOffice, removeProblem, type NewOffice } from './offices';

const ROOT = path.resolve(process.env.GRAFEIO_DEV_ROOT || path.join(os.homedir(), 'Γραφείο Λοχία DEV'));
const ARG = '--office=';
const TITLE = 'Γραφείο Λοχία DEV';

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
  if (!officeDir(ROOT, folder)) return;
  const args = [ARG + folder, ...(app.commandLine.hasSwitch('no-sandbox') ? ['--no-sandbox'] : [])];
  spawn(process.execPath, args, { detached: true, stdio: 'ignore' }).unref();
}

async function toTrash(win: BrowserWindow, folder: string): Promise<void> {
  const why = removeProblem(ROOT, folder);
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
  const done = await removeOffice(ROOT, folder, (dir) => shell.trashItem(dir));
  if (!done.ok) await dialog.showMessageBox(win, { type: 'warning', message: done.error });
}

/** The «⋯» menu of a row (a native menu, so the keyboard works in it as in any menu). */
function rowMenu(win: BrowserWindow, folder: string): void {
  const dir = officeDir(ROOT, folder);
  if (!dir) return;
  Menu.buildFromTemplate([
    { label: 'Άνοιξε τον φάκελό του', click: () => void shell.openPath(dir) },
    { label: 'Στον κάδο…', click: () => void toTrash(win, folder) },
  ]).popup({ window: win });
}

function handlers(win: BrowserWindow): void {
  ipcMain.handle('dev:state', () => ({
    offices: listOffices(ROOT),
    tiers: TIERS.map((r) => ({ tier: r.tier, title: tierRow(r.tier).title })),
  }));
  ipcMain.handle('dev:create', (_e, input: NewOffice) =>
    createOffice(ROOT, {
      name: String(input?.name ?? ''),
      tier: Number(input?.tier),
      parent: input?.parent ? String(input.parent) : undefined,
    }),
  );
  ipcMain.handle('dev:open', (_e, folder: unknown) => startOffice(String(folder)));
  ipcMain.handle('dev:menu', (_e, folder: unknown) => rowMenu(win, String(folder)));
}

/** The start window. It has its own profile and lock, and closing it leaves the offices open. */
function runStart(): void {
  app.setPath('userData', path.join(ROOT, '.start'));
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return;
  }
  let win: BrowserWindow | null = null;
  app.on('second-instance', () => {
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({
      width: 720,
      height: 560,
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
    handlers(win);
    void win.loadFile(path.join(__dirname, 'start.html'));
  });
}

const office = process.argv.find((a) => a.startsWith(ARG));
if (office === undefined) runStart();
else runOffice(office.slice(ARG.length));
