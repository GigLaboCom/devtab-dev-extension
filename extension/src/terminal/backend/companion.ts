/**
 * `companionTerminal` — seam `TerminalBackend` (./types.ts) over the extension's one connection to the companion
 * (../../projects/connection.ts; the terminal page's is ../connection.ts): each method is the companion's `terminal.*`
 * call as it is, its answer in the contract's shape, its error a `CompanionError` with the contract's code and data.
 * `attach` is a call with a stream, `detach` its cancellation (the worker's hub passes both on as they are).
 *
 * What the companion can do is what its `welcome` lists: no connection — `none`; a companion without `terminal.state`
 * — `old-companion`, and a method it does not list is refused here with `unknown-method`, never sent.
 */
import { toBase64 } from './base64';
import { DEFAULT_TERMINAL_LIMITS } from './types';
import { CompanionError } from '../../projects/types';
import type { AnnouncedLimits, ContractMethods } from '../../projects/api/types.gen';
import type { CallOptions } from '../../projects/companion/client';
import type { CompanionConnection } from '../../projects/connection';
import type {
  AttachPart,
  TerminalBackend,
  TerminalChange,
  TerminalLimits,
  TerminalOffer,
  TerminalReveal,
} from './types';

type TerminalMethod = Extract<keyof ContractMethods, `terminal.${string}`>;
type ParamsOf<M extends TerminalMethod> = ContractMethods[M]['params'];
type ResultOf<M extends TerminalMethod> = ContractMethods[M]['result'];

/** The states in which the page has a connected companion to call (../../projects/connection.ts). */
const CONNECTED: ReadonlySet<string> = new Set(['ready', 'ready-empty', 'not-initialised']);

/** Each limit of the seam and the name the companion announces it by. */
const ANNOUNCED = {
  maxSessions: 'maxTerminalSessions',
  ringBytes: 'terminalRingBytes',
  frameBytes: 'terminalFrameBytes',
  creditBytes: 'terminalCreditBytes',
  maxInputBytes: 'maxTerminalInputBytes',
  maxColumns: 'maxTerminalColumns',
  maxRows: 'maxTerminalRows',
  maxViewers: 'maxTerminalViewers',
  callsPerSecond: 'terminalCallsPerSecond',
} as const satisfies Record<keyof TerminalLimits, keyof AnnouncedLimits>;

/** The limits a `welcome` announces; one it does not announce (or not as a positive whole number) has the contract's. */
export const terminalLimitsOf = (announced: Partial<AnnouncedLimits> | undefined): TerminalLimits => {
  const limits = { ...DEFAULT_TERMINAL_LIMITS };
  for (const [name, field] of Object.entries(ANNOUNCED) as [keyof TerminalLimits, keyof AnnouncedLimits][]) {
    const value = announced?.[field];
    if (typeof value === 'number' && Number.isSafeInteger(value) && value > 0) limits[name] = value;
  }
  return limits;
};

export const companionTerminal = (connection: CompanionConnection): TerminalBackend => {
  const limits = (): TerminalLimits => terminalLimitsOf(connection.welcome()?.limits);

  const ask = async <M extends TerminalMethod>(
    method: M,
    params: ParamsOf<M>,
    options: CallOptions = {},
  ): Promise<ResultOf<M>> => {
    const client = await connection.client();
    if (!client.welcome.methods.includes(method))
      throw new CompanionError('unknown-method', `this companion does not offer ${method}`, { method });
    return (await client.call(method, params, options)) as ResultOf<M>;
  };

  return {
    offer(): TerminalOffer {
      const welcome = connection.welcome();
      if (!CONNECTED.has(connection.status().state) || !welcome) return 'none';
      return welcome.methods.includes('terminal.state') ? 'full' : 'old-companion';
    },
    limits,
    state: () => ask('terminal.state', {}),
    open: (columns, rows, start, background, options) =>
      ask('terminal.open', {
        columns,
        rows,
        start,
        ...(background && { background }),
        ...(options?.shellMarks && { shellMarks: true }),
      }),
    attach(session, from, onPart) {
      const controller = new AbortController();
      const done = ask('terminal.attach', from === null ? { session } : { session, from }, {
        signal: controller.signal,
        onStream: part => onPart(part as AttachPart),
      });
      return { done, detach: () => controller.abort() };
    },
    async ack(attachment, bytes) {
      await ask('terminal.ack', { attachment, bytes });
    },
    async input(attachment, data) {
      const most = limits().maxInputBytes;
      if (data.length > most) throw new RangeError(`at most ${most} bytes are typed at once, not ${data.length}`);
      await ask('terminal.input', { attachment, data: toBase64(data) });
    },
    resize: (attachment, columns, rows) => ask('terminal.resize', { attachment, columns, rows }),
    end: session => ask('terminal.end', { session }),
    setPosition: position => ask('terminal.setPosition', { position }),
    canSetLostAfter: () => connection.welcome()?.methods.includes('terminal.setLostAfter') === true,
    setLostAfter: after => ask('terminal.setLostAfter', { after }),
    onChanged: listener =>
      connection.onEvent(event => {
        if (event.name === 'terminal.changed') listener(event.data as TerminalChange);
      }),
    onConnection: listener => connection.onStatus(listener),
    // Step 21: links in the output.
    resolvePath: (session, text) => ask('terminal.resolvePath', { session, text }),
    async findPath(session, question) {
      // A companion that offers the method announces its limits; one that does not announce them is an older one.
      if (typeof connection.welcome()?.limits?.maxTerminalPathStarts !== 'number')
        throw new CompanionError('unknown-method', 'this companion does not offer terminal.findPath', {
          method: 'terminal.findPath',
        });
      return ask('terminal.findPath', { session, ...question });
    },
    openPath: (session, text, action, base) =>
      ask('terminal.openPath', { session, text, action, ...(base != null && { base }) }),
    openAddress: url => ask('terminal.openAddress', { url }),
    // Step 22: images from a path.
    readImage: image => ask('terminal.readImage', { image }),
    // Step 25.
    notifyOffered: () => {
      const welcome = connection.welcome();
      return CONNECTED.has(connection.status().state) && !!welcome?.methods.includes('terminal.notify');
    },
    notify: params => ask('terminal.notify', params),
    onReveal: listener =>
      connection.onEvent(event => {
        if (event.name === 'terminal.reveal') listener(event.data as TerminalReveal);
      }),
  };
};
