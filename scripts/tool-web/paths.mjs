// Paths of the live tools' bundle (scripts/tool-web.mjs), compared by their real place: on macOS the temporary folder
// is /var/folders/…, while a module imported from it reports /private/var/folders/… (`import.meta.url` is the real
// path), so a plain `relative` of the two leads out of the folder.
import { realpathSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The path of a file (a path or a file: URL) inside `folder`, both taken at their real place. */
export const pathInFolder = (folder, file) =>
  relative(realpathSync(folder), realpathSync(file instanceof URL || /^file:/.test(file) ? fileURLToPath(file) : file));
