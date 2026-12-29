// launchd for a film in which the companion is installed. The installer runs for real, in the film's home, but launchd is
// the one of the person whose computer films: an agent loaded there would start at their logins, and their own companion
// has the same names. So on the film's PATH, where the companion's programs look first, `launchctl` is this: it asks the
// stage (the server below), which keeps which agents are loaded and starts what their files name the stage's way.
//
//   node launchd.mjs <socket> print|bootstrap|kickstart|bootout …    what the installer runs

import { readFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The program an agent's file starts, as launchd reads it. */
export const programOf = plist => {
  const after = plist.split('<key>ProgramArguments</key>')[1] ?? '';
  const [, program] = /<string>([^<]*)<\/string>/.exec(after) ?? [];
  if (!program) throw new Error('an agent’s file names no program');
  return program.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
};

/**
 * The film's launchd, on `socket`: `agents[<label>](program)` starts an agent when its file is loaded. An agent it does
 * not know is refused, as is anything else asked of it. Returns the server.
 */
export const openLaunchd = (socket, agents) => {
  const loaded = new Map();
  /** How a command ends: launchctl's exit code. */
  const answer = async ([command, ...rest]) => {
    const label = rest.at(-1)?.split('/').at(-1);
    if (command === 'print') return loaded.has(label) ? 0 : 113;
    if (command === 'bootstrap') {
      const name = basename(rest[1], '.plist');
      if (!agents[name] || loaded.has(name)) return 5;
      loaded.set(name, programOf(readFileSync(rest[1], 'utf8')));
      await agents[name](loaded.get(name));
      return 0;
    }
    if (command === 'kickstart') return loaded.has(label) ? 0 : 113;
    return 1;
  };
  return new Promise((ok, fail) => {
    const server = createServer(client =>
      client.once('data', data =>
        answer(JSON.parse(data))
          .catch(() => 1)
          .then(status => client.end(String(status))),
      ),
    );
    server.on('error', fail);
    server.listen(socket, () => ok(server));
  });
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [socket, ...args] = process.argv.slice(2);
  let said = '';
  connect(socket)
    .on('connect', function () {
      this.write(JSON.stringify(args));
    })
    .on('data', data => (said += data))
    .on('error', () => process.exit(1))
    .on('close', () => process.exit(Number(said || 1)));
}
