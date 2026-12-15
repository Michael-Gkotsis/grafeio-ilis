// PR 2.27: a folder that is not there (the USB stick is out): words, the stop, the temp print (P-173).
import fs from 'fs';
import os from 'os';
import path from 'path';
import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';
import {
  DirWriteError,
  dirErrorOf,
  folderWarn,
  isRemovable,
  missingText,
} from '../src/main/features/exports/dirProblem';
import { dirActions } from '../src/renderer/shared/model/useExportRunner';

vi.mock('../src/main/features/exports/outs', () => ({ sameOnDisk: async () => false }));

describe('words for a missing folder', () => {
  it('a stick is a drive other than C: or a mount point', () => {
    expect(isRemovable('E:\\ΦΡΟΥΡΑ', 'win32')).toBe(true);
    expect(isRemovable('C:\\Users\\x\\Documents', 'win32')).toBe(false);
    expect(isRemovable('\\\\server\\share', 'win32')).toBe(false);
    expect(isRemovable('/media/usb/χαρτιά', 'linux')).toBe(true);
    expect(isRemovable('/home/x/Documents', 'linux')).toBe(false);
  });
  it('the raw error becomes a Greek sentence with a stop; a lock or a bad file stays as it is', () => {
    const raw = Object.assign(new Error("ENOENT: no such file or directory, mkdir 'E:\\ΦΡΟΥΡΑ'"), {
      code: 'ENOENT',
      syscall: 'mkdir',
    });
    const r = dirErrorOf(raw, 'E:\\ΦΡΟΥΡΑ', () => false);
    expect(r?.error).toContain('Το USB δεν είναι στη θέση του');
    expect(r?.error).not.toContain('ENOENT');
    expect(r?.dirStop).toEqual({ dir: 'E:\\ΦΡΟΥΡΑ', usb: true });
    expect(dirErrorOf(raw, 'C:\\Χαρτιά', () => false)?.error).toBe(missingText('C:\\Χαρτιά', false));
    // the folder is there and the file is protected: not a folder problem
    const prot = Object.assign(new Error('EPERM'), { code: 'EPERM', syscall: 'rename' });
    expect(dirErrorOf(prot, 'C:\\Χαρτιά', () => true)).toBeUndefined();
    expect(dirErrorOf(new Error('Το αρχείο δεν διαβάζεται'), 'E:\\x', () => false)).toBeUndefined();
  });
  it('the warning of a paper that went to the default folder says so', () => {
    const w = folderWarn('E:\\ΦΡΟΥΡΑ', true, 'C:\\Έγγραφα\\Γραφείο Ίλης\\2027-01', 'old');
    expect(w).toContain('Το USB δεν είναι στη θέση του');
    expect(w).toContain('Το χαρτί γράφτηκε στο C:\\Έγγραφα\\Γραφείο Ίλης\\2027-01');
    expect(folderWarn('D:\\x', false, 'y', 'old')).toBe('old');
  });
});

describe('writing a paper when the folder cannot be made', () => {
  const xlsx = async () => {
    const z = new JSZip();
    z.file('xl/workbook.xml', '<workbook/>');
    z.file('[Content_Types].xml', '<Types/>');
    return z.generateAsync({ type: 'nodebuffer' });
  };
  it('a stop with the folder for a paper; a temp file for a print that goes with drop', async () => {
    const { writePaper } = await import('../src/main/features/exports/paperWrite');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'w227-'));
    const blocker = path.join(root, 'file');
    fs.writeFileSync(blocker, 'x'); // a file where the folder should be: mkdir fails (ENOTDIR)
    const dir = path.join(blocker, 'ΦΡΟΥΡΑ');
    const data = await xlsx();
    await expect(writePaper(dir, 'ΦΡΟΥΡΑ.xlsx', data, 'h', false, root)).rejects.toBeInstanceOf(DirWriteError);
    const p = await writePaper(dir, 'ΦΡΟΥΡΑ.xlsx', data, 'h', true, root);
    expect(p.warn).toContain('μόνο τυπώνεται');
    expect(fs.existsSync(p.out)).toBe(true);
    expect(p.out.startsWith(dir)).toBe(false);
    p.drop?.();
    expect(fs.existsSync(p.out)).toBe(false);
    // a good folder: the file is there, no temp
    const ok = await writePaper(path.join(root, 'good'), 'ΦΡΟΥΡΑ.xlsx', data, 'h', false, root);
    expect(ok.drop).toBeUndefined();
    expect(fs.existsSync(ok.out)).toBe(true);
  });
});

describe('the two buttons', () => {
  it('«Ξαναδοκίμασε» goes again in the same folder, the picker goes to the chosen one', async () => {
    const calls: (string | undefined)[] = [];
    const picked = vi.fn(async () => 'D:\\Άλλος');
    (globalThis as { window?: unknown }).window = { api: { dirPick: picked } };
    const [retry, other] = dirActions('E:\\ΦΡΟΥΡΑ', (d) => calls.push(d));
    expect([retry.label, other.label]).toEqual(['Ξαναδοκίμασε', 'Γράψε σε άλλο φάκελο…']);
    retry.fn();
    await other.fn();
    expect(picked).toHaveBeenCalledWith('E:\\ΦΡΟΥΡΑ');
    expect(calls).toEqual([undefined, 'D:\\Άλλος']);
  });
});
