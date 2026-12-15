/**
 * Whose a folder's view memory is (project-parts §4.1; D99, folder memory: «общая дефолт но переключение на кастом
 * индивид»): the memory of the folder's parts — the open file and the open folders (`projects.state.`), the bottom
 * panel's tiles (`projects.tiles.` and its localStorage copy), the last visit (`projects.lastSeen.`) and the terminal
 * panel's layouts (`terminalLayouts.`) — is shared by every project that holds the folder, or a project's own copy.
 *
 * `folderMemoryKeyOf` is the one place that says which: every read and write of a folder's view memory takes its key
 * from it, and no other module spells a memory prefix with an id (the memory modules themselves aside). Here it has one
 * branch, the shared one — the folder's id, the key every folder always had, so nothing moves when a folder is added
 * to, taken from or merged into a project. project-settings adds the second, the project's own copy
 * (`<project>~<folder>`, ./projectId.ts `folderMemoryKey`), by its setting.
 *
 * No imports but the key's form: the section's page and the shell's palette may load it.
 */
import { folderMemoryKey } from './projectId';

/** The key of the folder's view memory as `project` shows `folder`: here always the shared one, the folder's id. */
export const folderMemoryKeyOf = (_project: string, folder: string): string => folderMemoryKey(folder);
