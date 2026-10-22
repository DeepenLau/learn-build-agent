import { readFileSync, writeFileSync, renameSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { ContextStore } from '../context-store';

export function createContextStore(directory: string) {
  const file = join(directory, '.project-conversations.json');
  return new ContextStore(() => ({
    getItem: () => {
      try { return readFileSync(file, 'utf8'); }
      catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error; }
    },
    setItem: (_key, value) => {
      try { writeFileSync(file + '.tmp', value, { mode: 0o600 }); renameSync(file + '.tmp', file); }
      catch (error) { try { unlinkSync(file + '.tmp'); } catch {} throw error; }
    },
  }));
}
