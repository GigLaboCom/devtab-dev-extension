/**
 * An image opened from a path in the terminal (step 22; `#/projects/images/<id>`), shown read only in the Projects
 * section in the editor's place — as a file opened from the system is; the list of open files and the tree do not
 * change (an image is not an open file). No new page; the extension's manifest and content security policy as they are.
 *
 * The bytes come from the companion (`terminal.readImage`, over the section's own connection), read again from the disk
 * by every call: a reload of the tab and «Reload» show the file as it is now, while the companion remembers the image.
 * Before a pixel is decoded the bytes are checked (src/projects/imageView/check.ts): the type by the bytes themselves —
 * the same the companion named, and one the viewer shows (seam `ImageKinds`) — and the size the header claims, at most
 * 100 megapixels. Decoding is the seam `ImageRenderer` (src/projects/imageView/renderer.ts, the root's): a module
 * worker's `createImageBitmap` with the EXIF orientation applied; the bitmap is drawn once on a `<canvas>` as large as
 * the picture and closed at once — no `<img>`, no `blob:`, no `data:`. A bitmap that arrives after the person left or
 * asked again is closed unseen.
 *
 * The scale is CSS (no `style` attribute): «Fit» — the default — draws it at most as large as the place, «1:1» a pixel
 * of the picture for a pixel of CSS, with scroll. Transparency shows the theme's checkerboard. The tab is titled with the
 * file's name. What cannot be shown says so in one line: the terminal not allowed, the image gone, too large, a format
 * Chrome does not show, too many pixels, not decodable. While no companion is connected the section's connection bar
 * says why and nothing is drawn.
 */
import { TEXT, formatSize, printable } from './text';
import { routeHash } from '../route';
import { checkImage } from '@src/projects/imageView/check';
import { isCompanionError } from '@src/projects/types';
import { parseBase64 } from '@workspace/tools-shared/base64';
import { Button } from '@workspace/ui/button';
import { Toggle } from '@workspace/ui/toggle';
import { RefreshCwIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ConnectionStatus, ProjectBackend } from '@src/projects/backend';
import type { ImageRenderer } from '@src/projects/imageView/renderer';
import type { CompanionError } from '@src/projects/types';
import type { ReactElement } from 'react';

export interface ImageViewProps {
  backend: ProjectBackend;
  status: ConnectionStatus;
  /** The companion's id of the image (`i_…`). */
  id: string;
  renderer: ImageRenderer;
}

/** What the bar says of the picture shown. */
interface Shown {
  name: string;
  path: string | null;
  type: string;
  width: number;
  height: number;
  size: number;
}

type ViewState =
  /** No companion to ask (yet): the connection bar says why. */
  | { kind: 'waiting' }
  | { kind: 'loading' }
  | { kind: 'shown'; image: Shown }
  /** One line in the picture's place; `state` names it for the page's tests and styles. */
  | { kind: 'refused'; state: string; text: string; name?: string; path?: string | null };

/** The states in which the section's companion answers. */
const CONNECTED: ReadonlySet<string> = new Set(['ready', 'ready-empty', 'not-initialised']);

const isAborted = (error: unknown): boolean => error instanceof DOMException && error.name === 'AbortError';

/** A refusal of `terminal.readImage` in the viewer's words. */
const refusal = (error: CompanionError): { state: string; text: string } => {
  const data = (error.data ?? {}) as Record<string, unknown>;
  const bytes = (value: unknown): string => formatSize(typeof value === 'number' ? value : 0);
  switch (error.code) {
    case 'terminal-not-allowed':
    case 'terminal-unsafe-peer':
      return { state: 'not-allowed', text: TEXT.imageView.notAllowed(TEXT.terminalAllowCommand) };
    case 'not-found':
    case 'unknown-method':
      return { state: 'gone', text: TEXT.imageView.gone };
    case 'too-large':
      return { state: 'too-large', text: TEXT.imageView.tooLarge(bytes(data.size), bytes(data.limit)) };
    case 'unsupported-image':
      // `other`: the file is no longer an image the page shows.
      return data.format === 'heic' || data.format === 'tiff'
        ? { state: 'unsupported', text: TEXT.imageView.unsupported(String(data.format).toUpperCase()) }
        : { state: 'unsupported', text: TEXT.imageView.notAnImage };
    default:
      return { state: 'failed', text: TEXT.failed(error.message) };
  }
};

export const ImageView = ({ backend, status, id, renderer }: ImageViewProps): ReactElement => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<ViewState>({ kind: 'waiting' });
  const [scale, setScale] = useState<'fit' | 'actual'>('fit');
  // Each «Reload» asks again.
  const [asked, setAsked] = useState(0);
  const demo = backend.capabilities().demo;
  const reachable = !demo && !status.connecting && CONNECTED.has(status.state);

  useEffect(() => {
    if (!reachable) {
      // What is shown stays while the companion is away; with nothing shown yet, the connection bar speaks.
      setView(was => (was.kind === 'loading' ? { kind: 'waiting' } : was));
      return;
    }
    const stop = new AbortController();
    setView(was => (was.kind === 'shown' ? was : { kind: 'loading' }));
    const refuse = (state: string, text: string, named?: { name: string; path: string | null }): void => {
      if (!stop.signal.aborted) setView({ kind: 'refused', state, text, ...named });
    };
    void (async () => {
      let image;
      try {
        image = await backend.call('terminal.readImage', { image: id });
      } catch (error) {
        if (stop.signal.aborted) return;
        const said = isCompanionError(error)
          ? refusal(error)
          : { state: 'failed', text: TEXT.failed(error instanceof Error ? error.message : String(error)) };
        return refuse(said.state, said.text);
      }
      if (stop.signal.aborted) return;
      const named = { name: image.name, path: image.place?.path ?? null };
      const parsed = parseBase64(image.data);
      if (!parsed.ok) return refuse('decode-failed', TEXT.imageView.decodeFailed, named);
      const checked = checkImage(parsed.bytes, image.type);
      if (!checked.ok) {
        if (checked.refused === 'too-many-pixels')
          return refuse('too-many-pixels', TEXT.imageView.tooManyPixels(checked.width, checked.height), named);
        if (checked.refused === 'no-size') return refuse('decode-failed', TEXT.imageView.decodeFailed, named);
        return refuse(
          'unsupported',
          checked.format ? TEXT.imageView.unsupported(checked.format) : TEXT.imageView.notAnImage,
          named,
        );
      }
      let bitmap: ImageBitmap;
      try {
        bitmap = await renderer.decode(parsed.bytes, checked.mime, stop.signal);
      } catch (error) {
        if (isAborted(error) || stop.signal.aborted) return;
        return refuse('decode-failed', TEXT.imageView.decodeFailed, named);
      }
      const target = canvas.current;
      // Left meanwhile: the bitmap is let go unseen.
      if (stop.signal.aborted || !target) return bitmap.close();
      target.width = bitmap.width;
      target.height = bitmap.height;
      target.getContext('2d')?.drawImage(bitmap, 0, 0);
      // Drawn once: the canvas keeps the pixels, the bitmap is let go at once.
      bitmap.close();
      setView({
        kind: 'shown',
        image: { ...named, type: checked.name, width: bitmap.width, height: bitmap.height, size: image.size },
      });
    })();
    return () => stop.abort();
  }, [backend, id, renderer, reachable, asked]);

  const shown = view.kind === 'shown' ? view.image : null;
  const name = shown?.name ?? (view.kind === 'refused' ? view.name : undefined);
  const path = shown ? shown.path : view.kind === 'refused' ? view.path : null;
  // The tab is titled with the file's name — set again after the shell's own title on each render.
  useEffect(() => {
    if (name) document.title = printable(name);
  });

  const card = view.kind === 'refused' ? view.text : view.kind === 'loading' ? TEXT.loading : null;
  return (
    <>
      <header className="kit-projects-bar" data-image-view={view.kind === 'refused' ? view.state : view.kind}>
        <a className="kit-projects-bar-back" href={routeHash({ section: 'projects' })}>
          {TEXT.allProjects}
        </a>
        {name && <h1 className="kit-projects-bar-title">{printable(name)}</h1>}
        {path && <span className="kit-projects-bar-path">{printable(path)}</span>}
        {shown && (
          <span className="kit-projects-bar-path" data-image-facts="">
            {TEXT.imageView.facts(shown.type, shown.width, shown.height, formatSize(shown.size))}
          </span>
        )}
        <span className="kit-projects-class" data-class="view">
          {TEXT.imageView.readOnly}
        </span>
        <div className="kit-projects-bar-actions">
          <Toggle
            size="sm"
            variant="outline"
            pressed={scale === 'fit'}
            disabled={!shown}
            onPressedChange={() => setScale('fit')}>
            {TEXT.imageView.fit}
          </Toggle>
          <Toggle
            size="sm"
            variant="outline"
            pressed={scale === 'actual'}
            disabled={!shown}
            onPressedChange={() => setScale('actual')}>
            {TEXT.imageView.actual}
          </Toggle>
          <Button
            variant="ghost"
            size="icon-sm"
            title={TEXT.imageView.reload}
            aria-label={TEXT.imageView.reload}
            disabled={!reachable || view.kind === 'loading'}
            onClick={() => setAsked(n => n + 1)}>
            <RefreshCwIcon aria-hidden="true" />
          </Button>
        </div>
      </header>
      <div className="kit-projects-workspace kit-projects-image" data-scale={scale}>
        <div className="kit-projects-image-stage">
          <canvas
            ref={canvas}
            className="kit-projects-image-canvas"
            data-scale={scale}
            hidden={!shown}
            aria-label={name ? printable(name) : undefined}
            role="img"
          />
        </div>
        {card && (
          <div className="kit-projects-card" role={view.kind === 'refused' ? 'status' : undefined}>
            <p>{card}</p>
          </div>
        )}
      </div>
    </>
  );
};
