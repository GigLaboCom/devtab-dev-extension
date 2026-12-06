/**
 * The code the extension's pages load lazily — the shell, the projects page, the terminal section, the history, the tools' `detect`, the
 * start page's parts and keys, the settings' catalog, the companion's and the terminal's settings, Compare's examples and saver — loaded
 * once, before a test file's tests (`beforeAll`, awaited). A test's waits (`settle`, which counts turns) are then for the page — a render, a
 * resolved promise — never for the first transform of a module, which takes a number of turns that depends on the
 * machine. The page still loads each lazily, in the same order: the modules are only there already.
 */
import { TOOLS } from '@src/tools/registry';

export const preloadPage = async (tools: readonly string[] = []): Promise<void> => {
  await Promise.all([
    import('@src/app/Shell'),
    import('@src/app/sections/ProjectsPage'),
    import('@src/app/sections/TerminalPage'),
    import('@src/app/settings/catalog'),
    import('@src/app/settings/companion/CompanionSettings'),
    import('@src/app/settings/terminal/TerminalSettings'),
    import('@src/app/start/ShortcutForm'),
    import('@src/compare/examples.data'),
    import('@src/projects/compareSaver'),
    import('@src/history/behaviors'),
    import('@src/tools/detectors'),
    import('@src/shortcuts/startKeys'),
    ...Object.values(import.meta.glob('../start/parts/*.run.ts')).map(load => load()),
    ...TOOLS.filter(t => tools.includes(t.id)).map(t => t.load()),
  ]);
};

/** `beforeAll`'s limit for `preloadPage`: only against a hang — the loads are awaited, not timed. */
export const PRELOAD_LIMIT = 600_000;
