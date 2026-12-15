// PR 2.27 follow-up: every message that says a file was written names its folder (P-172 a).
import { describe, expect, it } from 'vitest';
import { newFileText } from '../src/renderer/pages/settings/model/sourcesView';
import { exportToastText } from '../src/renderer/pages/cadre/model/view';
import { exportedText } from '../src/renderer/pages/people/model/peopleActions';
import { folderAction } from '../src/renderer/shared/lib/folderTail';

const FILE = 'E:\\ΦΡΟΥΡΑ\\2027-01\\Στελέχη.xlsx';
const WHERE = 'Στελέχη.xlsx στο E: › ΦΡΟΥΡΑ › 2027-01';

describe('file messages name the folder', () => {
  it('the cadre Excel', () => {
    expect(exportToastText(FILE, false, '2027-01-09', '2027-01-09')).toBe(
      'Βγήκε ' + WHERE + ': στελέχη, καταστάσεις, για σήμερα.',
    );
  });
  it('the people Excel', () => {
    expect(exportedText(FILE, '2027-01-09', '2027-01-09')).toContain('Βγήκε ' + WHERE + ':');
  });
  it('a new file of the settings', () => {
    expect(newFileText('punish', { file: FILE, sheet: 'S' })).toContain('Φτιάχτηκε το ' + WHERE + '.');
  });
  it('a file with no folder keeps the plain name', () => {
    expect(exportedText('F.xlsx', '2027-01-09', '2027-01-09')).toContain('Βγήκε F.xlsx:');
  });
  it('the button says «Φάκελος»', () => {
    expect(folderAction().label).toBe('Φάκελος');
  });
});
