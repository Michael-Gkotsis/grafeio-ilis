// The bridge of the start window of the development build.
//
// Purpose: `window.devOffices` = state, create, open, menu, sample. Nothing else reaches the page.
// Does NOT: hold rules (main.ts and offices.ts).
// Owner layer: scripts (dev tool only).
// Why: the page is sandboxed like every window of the app.
// Covering test: none of its own; the window is tried on the unpacked package.
import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('devOffices', {
  state: () => ipcRenderer.invoke('dev:state'),
  create: (input: unknown) => ipcRenderer.invoke('dev:create', input),
  open: (folder: string) => ipcRenderer.invoke('dev:open', folder),
  menu: (folder: string) => ipcRenderer.invoke('dev:menu', folder),
  sample: () => ipcRenderer.invoke('dev:sample'),
});
