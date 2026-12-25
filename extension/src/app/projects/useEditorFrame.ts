/**
 * The editor page in the Projects section's iframe (src/viewer/, the same module as «Compare code»): what the section
 * sends it (shared/viewerProtocol.ts) and what it answers. Messages wait until the editor has drawn; a full
 * replacement (two texts, one file) drops what waited before it, and one that gives the editor the keyboard does not
 * take it from where the person put it meanwhile (`deferredFocus`). Only the answer to the latest request that changes
 * what is shown is taken, and the user's edits (no id) always are. The strip of the editor's buttons runs the editor's
 * commands through it (`command`, answered by `viewer/done` or `viewer/error`) and greys its buttons by what the module
 * last said the sides offer (`standing`). Completion's questions of level 2 and their cancels go to `onCompletion`
 * (../editor/useEditorCompletion.ts answers them). A name followed with ⌘-click or the key goes to `onDeclaration`
 * (./useEditorNavigation.ts finds where it is declared). A line of the blame's column clicked goes to `onBlameCommit`
 * (D71); `selection` asks which lines a side's selection covers (the history of a block of lines).
 */
import { TEXT } from './text';
import { isFromViewer, keepsThroughReplacement } from '@src/shared/viewerProtocol';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DiffShown, EditorCaret, EditorStanding, Side } from '@extension/review-wasm';
import type { FromViewer, KeyChord, ToViewer, ViewerCommand } from '@src/shared/viewerProtocol';
import type { RefObject } from 'react';

/** The editor's page (src/viewer/main.ts): a side's text, asked of it directly. */
type EditorWindow = Window & { devtabSideText?(side: Side): string };

type Request = Extract<ToViewer, { id: number }>;
type Replacing = 'viewer/compare' | 'viewer/show-diff' | 'viewer/show-file';

export interface EditorFrame {
  frame: RefObject<HTMLIFrameElement | null>;
  ready: boolean;
  /** The editor could not start: why, in the words the person sees in its place (the editor page's own). */
  failed: string | null;
  /** The latest result: what is shown (after a request, or after the user's edit). */
  shown: DiffShown | null;
  /** How many results have arrived (tests and the e2e wait on it). */
  shownCount: number;
  /** A request that changes what is shown; its id is made here. */
  request(make: (id: number) => Request): void;
  /** A message without an answer (edit mode, focus, a reveal, the keys). */
  post(message: Exclude<ToViewer, Request> | Request): void;
  /** The text of a side as the editor holds it now. */
  read(side: 'old' | 'new'): Promise<string>;
  /**
   * The same at once, also right after the editor's page is gone (what it held as it went); null where it is not known
   * — the page is loading, or has not drawn the latest request yet.
   */
  peek(side: 'old' | 'new'): string | null;
  /** The 0-based lines a side's selection covers, both included (the caret's line without a selection). */
  selection(side: 'old' | 'new'): Promise<{ start: number; end: number }>;
  /** What the sides offer the editor's commands, as the module last said (nothing before it has: all off). */
  standing: EditorStanding;
  /** Where each side's caret stands, as the module last said; null before it has (the status bar shows no numbers). */
  caret: EditorCaret | null;
  /** The side that last had the keyboard: the changed text's until the editor says otherwise. */
  focusedSide: Side;
  /** Runs an editor command on a side (Paste with its text); `copied`: what a Copy or Cut took. */
  command(side: Side, command: ViewerCommand, text?: string): Promise<{ copied?: string }>;
}

/** Before the module has said anything: nothing editable, nothing selected. */
export const NO_STANDING: EditorStanding = {
  old: { editable: false, empty: true, selection: false },
  new: { editable: false, empty: true, selection: false },
};

export interface EditorFrameHooks {
  /** A key the editor hands up (⌘S, the frame's shortcuts). */
  onKey?(chord: KeyChord): void;
  /** Every result, the user's edits included. */
  onShown?(shown: DiffShown): void;
  /** An error of the latest request. */
  onError?(message: string): void;
  /** Completion's question of level 2 (D66), or its cancel. */
  onCompletion?(message: Extract<FromViewer, { type: 'viewer/completion-request' | 'viewer/completion-cancel' }>): void;
  /** A name followed with ⌘-click (Ctrl-click) or the key (D64). */
  onDeclaration?(request: Extract<FromViewer, { type: 'viewer/declaration-request' }>['request']): void;
  /** A line of the blame's column clicked (D71): the id the page gave its commit. */
  onBlameCommit?(id: string): void;
}

const REPLACING = new Set<string>(['viewer/compare', 'viewer/show-diff', 'viewer/show-file'] satisfies Replacing[]);

/** Whether the message gives the editor the keyboard. */
const focuses = (message: ToViewer): boolean =>
  message.type === 'viewer/focus' || (message.type === 'viewer/set-editable' && message.focus);

/**
 * A message that waited for the editor to draw, as it goes once it has: one that gives the editor the keyboard does
 * not take it from where the person put it meanwhile — a field typed in, a menu opened (`asked`: what had the focus
 * when it was asked) — and keeps the rest of what it says; null: nothing left to send.
 */
export const deferredFocus = (
  message: ToViewer,
  asked: Element | null,
  now: Element | null,
  frame: Element | null,
): ToViewer | null => {
  const moved = now !== null && now !== asked && now !== frame && now !== now.ownerDocument.body;
  if (!moved || !focuses(message)) return message;
  return message.type === 'viewer/set-editable' ? { ...message, focus: false } : null;
};

/** How long leaving a file waits for an editor that does not answer (its page is being loaded again, or is gone). */
const READ_MS = 2000;

/** The editor's text; null when it is not known. Never rejects, and never waits for ever. */
export const textNow = (read: (side: 'new') => Promise<string>): Promise<string | null> =>
  new Promise(resolve => {
    const timer = setTimeout(() => resolve(null), READ_MS);
    const done = (text: string | null): void => {
      clearTimeout(timer);
      resolve(text);
    };
    read('new').then(done, () => done(null));
  });

export const useEditorFrame = (keys: KeyChord[], hooks: EditorFrameHooks): EditorFrame => {
  const frame = useRef<HTMLIFrameElement>(null);
  const readyRef = useRef(false);
  const outbox = useRef<ToViewer[]>([]);
  // What had the focus when a message that gives the editor the keyboard was put in the outbox.
  const askedAt = useRef(new WeakMap<ToViewer, Element | null>());
  const nextId = useRef(0);
  const latest = useRef(0);
  // The latest request the editor has drawn: what it holds is that text (and the person's edits of it).
  const drawn = useRef(0);
  const lastText = useRef<string | null>(null);
  const reads = useRef(new Map<number, { resolve: (text: string) => void; reject: (error: Error) => void }>());
  const selections = useRef(
    new Map<number, { resolve: (lines: { start: number; end: number }) => void; reject: (error: Error) => void }>(),
  );
  const commands = useRef(
    new Map<number, { resolve: (done: { copied?: string }) => void; reject: (error: Error) => void }>(),
  );
  const [standing, setStanding] = useState<EditorStanding>(NO_STANDING);
  const [caret, setCaret] = useState<EditorCaret | null>(null);
  const [focusedSide, setFocusedSide] = useState<Side>('new');
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [shown, setShown] = useState<{ shown: DiffShown | null; count: number }>({ shown: null, count: 0 });
  const hooksRef = useRef(hooks);
  hooksRef.current = hooks;
  const keysRef = useRef(keys);
  keysRef.current = keys;

  const send = (message: ToViewer): void => frame.current?.contentWindow?.postMessage(message, location.origin);
  const post = useCallback((message: ToViewer) => {
    if (readyRef.current) return send(message);
    if (focuses(message)) askedAt.current.set(message, document.activeElement);
    outbox.current = REPLACING.has(message.type)
      ? [...outbox.current.filter(keepsThroughReplacement), message]
      : [...outbox.current, message];
  }, []);
  const request = useCallback(
    (make: (id: number) => Request) => {
      const id = ++nextId.current;
      latest.current = id;
      post(make(id));
    },
    [post],
  );
  const read = useCallback(
    (side: 'old' | 'new') =>
      new Promise<string>((resolve, reject) => {
        if (!readyRef.current) return reject(new Error(TEXT.editorLoading));
        const id = ++nextId.current;
        reads.current.set(id, { resolve, reject });
        send({ type: 'viewer/read', id, side });
      }),
    [],
  );

  const peek = useCallback((side: 'old' | 'new'): string | null => {
    const page = frame.current?.contentWindow as EditorWindow | null | undefined;
    if (!page) return side === 'new' ? lastText.current : null;
    if (!latest.current || drawn.current !== latest.current) return null;
    try {
      return page.devtabSideText?.(side) ?? null;
    } catch {
      return null;
    }
  }, []);
  // Before the page's frame is taken away: what it holds, for whoever saves it after.
  useLayoutEffect(
    () => () => {
      lastText.current = peek('new');
    },
    [peek],
  );

  const selection = useCallback(
    (side: 'old' | 'new') =>
      new Promise<{ start: number; end: number }>((resolve, reject) => {
        if (!readyRef.current) return reject(new Error(TEXT.editorLoading));
        const id = ++nextId.current;
        selections.current.set(id, { resolve, reject });
        send({ type: 'viewer/read-selection', id, side });
      }),
    [],
  );

  const command = useCallback(
    (side: Side, name: ViewerCommand, text?: string) =>
      new Promise<{ copied?: string }>((resolve, reject) => {
        if (!readyRef.current) return reject(new Error(TEXT.editorLoading));
        // The keyboard goes where a key would have been pressed: into the frame (its document takes keys only while
        // its window is focused), and there into the side's editor (the editor page focuses it).
        frame.current?.focus();
        frame.current?.contentWindow?.focus();
        const id = ++nextId.current;
        commands.current.set(id, { resolve, reject });
        send({ type: 'viewer/command', id, side, command: name, ...(text !== undefined && { text }) });
      }),
    [],
  );

  const keyList = JSON.stringify(keys);
  useEffect(() => {
    if (readyRef.current) send({ type: 'viewer/keys', keys: keysRef.current });
  }, [keyList]);

  useEffect(() => {
    const onMessage = (event: MessageEvent): void => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      const data: unknown = event.data;
      if (!isFromViewer(data)) return;
      switch (data.type) {
        case 'viewer/ready':
          readyRef.current = true;
          setReady(true);
          // It draws after all: an error before its first frame was not the end of it.
          setFailed(null);
          for (const waited of [{ type: 'viewer/keys', keys: keysRef.current } as ToViewer, ...outbox.current]) {
            const message = deferredFocus(
              waited,
              askedAt.current.get(waited) ?? null,
              document.activeElement,
              frame.current,
            );
            if (message) send(message);
          }
          outbox.current = [];
          return;
        case 'viewer/shown':
          if (data.id === undefined ? data.shown.cause !== 'edit' : data.id !== latest.current) return;
          if (data.id !== undefined) drawn.current = data.id;
          setShown(s => ({ shown: data.shown, count: s.count + 1 }));
          hooksRef.current.onShown?.(data.shown);
          return;
        case 'viewer/text':
          reads.current.get(data.id)?.resolve(data.text);
          reads.current.delete(data.id);
          return;
        case 'viewer/selection':
          selections.current.get(data.id)?.resolve({ start: data.start, end: data.end });
          selections.current.delete(data.id);
          return;
        case 'viewer/blame-commit':
          hooksRef.current.onBlameCommit?.(data.id);
          return;
        case 'viewer/standing':
          setStanding(data.standing);
          return;
        case 'viewer/caret':
          setCaret(data.caret);
          return;
        case 'viewer/focused':
          setFocusedSide(data.side);
          return;
        case 'viewer/done':
          commands.current.get(data.id)?.resolve(data.copied !== undefined ? { copied: data.copied } : {});
          commands.current.delete(data.id);
          return;
        case 'viewer/error': {
          const pending =
            data.id !== undefined
              ? (reads.current.get(data.id) ?? commands.current.get(data.id) ?? selections.current.get(data.id))
              : undefined;
          if (pending) {
            pending.reject(new Error(data.message));
            reads.current.delete(data.id!);
            commands.current.delete(data.id!);
            selections.current.delete(data.id!);
          } else if (data.id === undefined && !readyRef.current) setFailed(data.message);
          else if (data.id === undefined || data.id === latest.current) hooksRef.current.onError?.(data.message);
          return;
        }
        case 'viewer/key':
          hooksRef.current.onKey?.(data.chord);
          return;
        case 'viewer/completion-request':
        case 'viewer/completion-cancel':
          hooksRef.current.onCompletion?.(data);
          return;
        case 'viewer/declaration-request':
          hooksRef.current.onDeclaration?.(data.request);
          return;
        default:
        // Drops and drags belong to «Compare code»; a grammar's note is the editor's own.
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return {
    frame,
    ready,
    failed,
    shown: shown.shown,
    shownCount: shown.count,
    request,
    post,
    read,
    peek,
    selection,
    standing,
    caret,
    focusedSide,
    command,
  };
};
