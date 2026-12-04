/**
 * The Color tool's page (docs/tools/specs/color.md §8): a colour in any CSS notation — its swatch, what happens to it
 * outside sRGB, every notation with a copy button, its CSS name — and its WCAG contrast on a background. The host wraps
 * it in the kit's ToolPage (title, summary, the history line); this is the body. Logic: @workspace/tool-logic-color.
 * History: through the host — `recorder.change` when a person changes the colour or the background (typing, a picker,
 * Swap), `recorder.commit` when a format is copied; `useRestore` opens an entry the host asks for. No network, no
 * permission: the pickers are the browser's own (`<input type="color">`, `EyeDropper` where Chrome has it).
 */
import { colorDraft, isColorPayload } from './entries';
import { colorHistory } from './history';
import { ContrastSample, Swatch } from './swatches';
import { WORDS, gamutWords, parseWords, ratioWords } from './text';
import { useLocale, useText } from '@workspace/i18n/react';
import { colorName, contrast, convertColor, parseColor, pickerValue } from '@workspace/tool-logic-color';
import { ToolLanguage, useRestore, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@workspace/ui/table';
import { ToolMessage, ToolPane } from '@workspace/ui/tool-page';
import { CircleCheckIcon, CircleXIcon } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ColorPayload } from './history';
import type { ColorText } from './text';
import type { Color, ColorName, Contrast, Formats, ParseColorResult } from '@workspace/tool-logic-color';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

/** The background the page opens with (§4). */
export const DEFAULT_BACKGROUND = '#ffffff';
/** What a picker shows for an empty or unreadable field (§5.8). */
const PICKER_EMPTY = '#000000';

/** The rows of the table: the notations' own names (never translated); the name's row is worded by the tool. */
const ROWS: ReadonlyArray<{ key: keyof Formats | 'name'; label: string | null }> = [
  { key: 'hex', label: 'HEX' },
  { key: 'rgb', label: 'RGB' },
  { key: 'hsl', label: 'HSL' },
  { key: 'hwb', label: 'HWB' },
  { key: 'lab', label: 'LAB' },
  { key: 'lch', label: 'LCH' },
  { key: 'oklab', label: 'OKLAB' },
  { key: 'oklch', label: 'OKLCH' },
  { key: 'p3', label: 'Display P3' },
  { key: 'name', label: null },
];

const CHECKS = [
  { key: 'aaNormal', threshold: '4.5:1' },
  { key: 'aaLarge', threshold: '3:1' },
  { key: 'aaaNormal', threshold: '7:1' },
  { key: 'aaaLarge', threshold: '4.5:1' },
  { key: 'nonText', threshold: '3:1' },
] as const satisfies ReadonlyArray<{ key: keyof Contrast; threshold: string }>;

/** Chrome's screen colour picker (95+); not in every browser, so the button is there only when it is. */
interface EyeDropperApi {
  open(): Promise<{ sRGBHex: string }>;
}
type EyeDropperWindow = Window & { EyeDropper?: new () => EyeDropperApi };
const eyeDropper = (): (new () => EyeDropperApi) | undefined =>
  typeof window === 'undefined' ? undefined : (window as EyeDropperWindow).EyeDropper;

const nameText = (TEXT: ColorText, name: ColorName): string =>
  'exact' in name ? name.exact.join(' / ') : TEXT.table.nearest(name.nearest);

/** The words under a field: its error, or how a bare hex was read. */
const FieldMessage = ({ parsed }: { parsed: ParseColorResult }): ReactElement => {
  const said = parseWords(useText(WORDS), parsed);
  // Live while typing: read out politely (status), not as an alert on every keystroke (the recipe over §8).
  return said?.tone === 'error' ? (
    <ToolMessage tone="error" role="status">
      {said.text}
    </ToolMessage>
  ) : (
    <ToolMessage>{said?.text ?? null}</ToolMessage>
  );
};

/** A system colour picker next to a field: `#rrggbb` of the field's colour, or black. */
const Picker = ({
  label,
  color,
  onPick,
}: {
  label: string;
  color: Color | null;
  onPick: (hex: string) => void;
}): ReactElement => (
  <input
    type="color"
    aria-label={label}
    title={label}
    className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-input bg-background p-0.5"
    value={color ? pickerValue(color) : PICKER_EMPTY}
    onChange={e => onPick(e.target.value)}
  />
);

const ColorBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const code = useLocale();
  // What records reads the words through a ref: a change of the language is not an edit.
  const words = useRef(TEXT);
  words.current = TEXT;
  const [colorText, setColorText] = useState(initial ?? '');
  const [backgroundText, setBackgroundText] = useState(DEFAULT_BACKGROUND);
  const [restored, setRestored] = useState<
    { kind: 'refused'; reason: 'locked' | 'newer-schema' | 'failed' } | { kind: 'opened'; label: string | null } | null
  >(null);
  // Every change of a field: a copy button says "Copied" until the next one (§8), even if a value comes back.
  const [version, setVersion] = useState(0);
  const { history, recorder } = useToolHistory(host, 'color', colorHistory);
  const ids = useId();
  const Dropper = useMemo(eyeDropper, []);

  const parsed = useMemo(() => parseColor(colorText), [colorText]);
  const background = useMemo(() => parseColor(backgroundText), [backgroundText]);
  const color = parsed.ok ? parsed.color : null;
  const bg = background.ok ? background.color : null;
  const formats = useMemo(() => (color ? convertColor(color) : null), [color]);
  const name = useMemo(() => (color ? colorName(color) : null), [color]);
  const ratio = useMemo(() => (color && bg ? contrast(color, bg) : null), [color, bg]);

  // What the history keeps of the current state: both fields as typed, once the colour reads.
  const draft = useMemo(
    (): HistoryDraft | null =>
      color ? colorDraft(words.current, { color: colorText, background: backgroundText }) : null,
    [color, colorText, backgroundText],
  );
  // A snapshot only after a person's edit (handed text counts as one), never after an entry is opened.
  const edited = useRef(Boolean(initial));
  useEffect(() => {
    if (edited.current && draft) recorder.change(draft);
  }, [recorder, draft]);
  const commit = (): void => {
    if (draft) void recorder.commit(draft);
  };

  const edit = (next: { color?: string; background?: string }): void => {
    edited.current = true;
    setRestored(null);
    setVersion(v => v + 1);
    if (next.color !== undefined) setColorText(next.color);
    if (next.background !== undefined) setBackgroundText(next.background);
  };

  const pickFromScreen = (): void => {
    if (!Dropper) return;
    new Dropper().open().then(
      result => edit({ color: result.sRGBHex }),
      // Esc or a click elsewhere (AbortError): nothing to say.
      () => undefined,
    );
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored({
        kind: 'refused',
        reason: opened.reason === 'locked' ? 'locked' : opened.reason === 'newer-schema' ? 'newer-schema' : 'failed',
      });
      return;
    }
    const p: ColorPayload = isColorPayload(opened.payload)
      ? opened.payload
      : { color: '', background: DEFAULT_BACKGROUND };
    edited.current = false;
    setVersion(v => v + 1);
    setColorText(p.color);
    setBackgroundText(p.background);
    setRestored({ kind: 'opened', label: opened.label ?? null });
  });

  const value = (key: keyof Formats | 'name'): string =>
    !formats || !name ? '' : key === 'name' ? nameText(TEXT, name) : String(formats[key] ?? '');

  return (
    <div className="flex flex-col gap-4">
      {restored && (
        <ToolMessage data-restored>
          {restored.kind === 'opened'
            ? TEXT.restore.opened(restored.label ?? TEXT.restore.anEntry)
            : restored.reason === 'locked'
              ? TEXT.restore.locked
              : restored.reason === 'newer-schema'
                ? TEXT.restore.newer
                : TEXT.restore.failed}
        </ToolMessage>
      )}

      <ToolPane label={TEXT.panes.color} htmlFor="color-input">
        <div className="flex items-center gap-2">
          <Input
            id="color-input"
            className="flex-1 font-mono text-code"
            spellCheck={false}
            autoComplete="off"
            placeholder={TEXT.placeholder}
            value={colorText}
            onChange={e => edit({ color: e.target.value })}
          />
          <Picker label={TEXT.options.pickColor} color={color} onPick={hex => edit({ color: hex })} />
          {Dropper && (
            <Button variant="outline" onClick={pickFromScreen}>
              {TEXT.options.pickFromScreen}
            </Button>
          )}
        </div>
        <FieldMessage parsed={parsed} />
      </ToolPane>

      <div className="flex items-start gap-3">
        <Swatch formats={formats} translucent={color !== null && (color.alpha ?? 1) < 1} />
        <ToolMessage className="flex-1" data-gamut data-doc="gamut">
          {formats && !formats.inSrgb ? gamutWords(TEXT, formats) : null}
        </ToolMessage>
      </div>

      <Table aria-label={TEXT.table.formats}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-28">{TEXT.table.format}</TableHead>
            <TableHead>{TEXT.table.value}</TableHead>
            <TableHead className="w-24">
              <span className="sr-only">{TEXT.table.copy}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {ROWS.map(row => {
            const shown = value(row.key);
            const labelId = `${ids}-format-${row.key}`;
            const buttonId = `${ids}-copy-${row.key}`;
            return (
              <TableRow key={row.key}>
                <TableCell id={labelId} className="text-muted-foreground">
                  {row.label ?? TEXT.table.name}
                </TableCell>
                <TableCell className="font-mono text-code break-all" data-format={row.key}>
                  {shown}
                  {row.key === 'name' && name && 'nearest' in name && (
                    <span className="ml-2 font-sans text-xs text-muted-foreground">(ΔE {name.distance})</span>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <CopyButton
                    key={version}
                    id={buttonId}
                    aria-labelledby={`${buttonId} ${labelId}`}
                    value={shown}
                    onCopied={commit}
                  />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <ToolPane label={TEXT.panes.contrast}>
        <div className="flex flex-col gap-1">
          <Label htmlFor="color-background">{TEXT.options.background}</Label>
          <div className="flex items-center gap-2">
            <Input
              id="color-background"
              className="flex-1 font-mono text-code"
              spellCheck={false}
              autoComplete="off"
              value={backgroundText}
              onChange={e => edit({ background: e.target.value })}
            />
            <Picker label={TEXT.options.pickBackground} color={bg} onPick={hex => edit({ background: hex })} />
            <Button
              variant="outline"
              aria-label={TEXT.options.swapLabel}
              onClick={() => edit({ color: backgroundText, background: colorText })}>
              {TEXT.options.swap}
            </Button>
          </div>
          <FieldMessage parsed={background} />
        </div>
        {ratio && (
          <div className="flex flex-wrap items-start gap-4" data-contrast>
            <ContrastSample foreground={ratio.foreground} background={ratio.background} />
            <div className="flex min-w-60 flex-1 flex-col gap-2">
              <p className="m-0 text-lg font-semibold tabular-nums" data-ratio data-doc="ratio">
                {ratioWords(TEXT, ratio, code)}
              </p>
              {ratio.foregroundBlended && (
                <ToolMessage>{TEXT.messages.foregroundBlended(ratio.foreground)}</ToolMessage>
              )}
              {ratio.backgroundBlended && (
                <ToolMessage>{TEXT.messages.backgroundBlended(ratio.background)}</ToolMessage>
              )}
              <ul className="m-0 flex list-none flex-col gap-1 p-0" aria-label={TEXT.checks.list}>
                {CHECKS.map(check => {
                  const pass = ratio[check.key] === true;
                  return (
                    <li key={check.key} className="flex items-center gap-3 text-sm" data-check={check.key}>
                      <span className="flex-1">{TEXT.checks[check.key]}</span>
                      <span className="w-12 text-right text-muted-foreground tabular-nums">{check.threshold}</span>
                      <span className={`flex w-16 items-center gap-1 ${pass ? 'text-success' : 'text-destructive'}`}>
                        {pass ? (
                          <CircleCheckIcon aria-hidden="true" className="size-4" />
                        ) : (
                          <CircleXIcon aria-hidden="true" className="size-4" />
                        )}
                        {pass ? TEXT.checks.pass : TEXT.checks.fail}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </ToolPane>
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const ColorTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <ColorBody {...props} />
  </ToolLanguage>
);

export default ColorTool;
