/**
 * The Unix Time tool's page (docs/tools/specs/unix-time.md §8): one field for a timestamp or a date with Now and Clear,
 * how it was read (notes) or why not (the error), Unit and Time zone, then every form of the instant with its copy
 * button. All rules are in @workspace/tool-logic-unix-time; the host wraps the page in the kit's ToolPage.
 *
 * The page itself does not follow the clock: an empty field shows the time now through `LiveResults` and
 * `LiveZoneLine`, a filled one has only its Relative row ticking (Results.tsx).
 *
 * History (D17, docs/tools/history.md §10): an edit of the field, the unit or the zone that reads as an instant is a
 * snapshot (`change`); Now and a copied row are commits; an entry the host opens comes back as the field, the unit and
 * the zone.
 *
 * Unit and Time zone are saved parameters (settings.ts; docs/tools/settings.md): the tool opens with what the person
 * chose last time where the host remembers it; an opened entry shows its own unit and zone for the visit only.
 */
import { convertDraft, readConvertPayload } from './entries';
import { unixTimeHistory } from './history';
import { EmptyResults, FixedResults, LiveResults, LiveZoneLine, ZoneLine } from './Results';
import { unixTimeSettings } from './settings';
import { noteWords, reasonWords, WORDS } from './text';
import { dateLocale } from '@workspace/i18n/format';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  browserTimeZone,
  formatIsoUtc,
  nowText,
  parseInput,
  resolveTimeZone,
  unitApplies,
  zoneOptions,
} from '@workspace/tool-logic-unix-time';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { Combobox } from '@workspace/ui/combobox';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@workspace/ui/select';
import { ToolMessage, ToolOptions } from '@workspace/ui/tool-page';
import { useEffect, useRef, useState } from 'react';
import type { ConvertPayload } from './entries';
import type { ParsedInput, UnitOption } from '@workspace/tool-logic-unix-time';
import type { HistoryDraft, ToolProps } from '@workspace/tools-host';
import type { ComboboxRows } from '@workspace/ui/combobox';
import type { ReactElement } from 'react';

const UNITS: UnitOption[] = ['auto', 's', 'ms', 'us', 'ns'];

type State = { input: string; unit: UnitOption; zone: string };

const draftOf = ({ input, unit, zone }: State, parsed: ParsedInput): HistoryDraft | null => {
  if (!parsed.ok || parsed.empty) return null;
  const payload: ConvertPayload = {
    input,
    unit,
    timeZone: zone,
    epochNs: String(parsed.epochNs),
    isoUtc: formatIsoUtc(parsed.epochNs),
  };
  return convertDraft(payload);
};

const UnixTimeBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = dateLocale(useLocale());
  const field = useRef<HTMLInputElement>(null);
  const [input, setInput] = useState(initial ?? '');
  const saved = useSavedSettings(host, 'unix-time', unixTimeSettings);
  const { unit, timeZone: zone } = saved.values;
  const [restored, setRestored] = useState<string | null>(null);
  const { history, recorder } = useToolHistory(host, 'unix-time', unixTimeHistory);

  // Cheap (§12: ≈ 0.1 ms) and no clock in it: once per render of the page, which does not tick.
  const parsed = parseInput(input, { timeZone: zone, unit });
  const state: State = { input, unit, zone };

  const edit = (next: Partial<State>): void => {
    const after = { ...state, ...next };
    if (next.input !== undefined) setInput(next.input);
    // The unit and the zone the person chose: shown and saved.
    if (next.unit !== undefined || next.zone !== undefined)
      saved.set({
        ...(next.unit !== undefined && { unit: next.unit }),
        ...(next.zone !== undefined && { timeZone: next.zone }),
      });
    setRestored(null);
    const draft = draftOf(after, parseInput(after.input, { timeZone: after.zone, unit: after.unit }));
    if (draft) recorder.change(draft);
  };

  // Text handed over from the start page is the first edit of this visit, with the unit and zone the page opened with.
  const handed = useRef({ input: initial ?? '', unit, zone });
  useEffect(() => {
    const first = handed.current;
    const draft = draftOf(first, parseInput(first.input, { timeZone: first.zone, unit: first.unit }));
    if (draft) recorder.change(draft);
  }, [recorder]);

  const now = (): void => {
    const text = nowText(Date.now(), unit);
    const after = { ...state, input: text };
    setInput(text);
    setRestored(null);
    field.current?.focus();
    const draft = draftOf(after, parseInput(text, { timeZone: zone, unit }));
    if (draft) void recorder.commit(draft);
  };

  const clear = (): void => {
    setInput('');
    setRestored(null);
    field.current?.focus();
  };

  const copied = (): void => {
    const draft = draftOf(state, parsed);
    if (draft) void recorder.commit(draft);
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored(
        opened.reason === 'locked'
          ? TEXT.restore.locked
          : opened.reason === 'newer-schema'
            ? TEXT.restore.newerSchema
            : TEXT.restore.failed,
      );
      return;
    }
    const p = readConvertPayload(opened.payload);
    setInput(p.input);
    // The entry's unit and zone for this visit; what is saved stays as it was.
    saved.visit({ unit: p.unit, timeZone: (p.timeZone && resolveTimeZone(p.timeZone)) || browserTimeZone() });
    setRestored(TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry));
  });

  // The zone picker's rows, for the instant shown when it opens (§8): the browser's zone and UTC first.
  const zoneRows = (): ComboboxRows => {
    const at = parsed.ok && !parsed.empty ? Number(parsed.epochNs / 1_000_000n) : Date.now();
    const options = zoneOptions(at);
    const mine = browserTimeZone();
    const find = (value: string) => options.find(o => o.value === value);
    const pinned = [{ ...find(mine)!, badge: TEXT.options.yourZone }, ...(mine === 'UTC' ? [] : [find('UTC')!])].filter(
      item => item.value !== undefined,
    );
    return { pinned, rest: options };
  };

  const messages = !parsed.ok ? (
    <ToolMessage tone="error" role={undefined}>
      {reasonWords(TEXT, parsed.reason, locale)}
    </ToolMessage>
  ) : parsed.empty ? (
    <ToolMessage role={undefined}>{TEXT.field.showingNow}</ToolMessage>
  ) : (
    parsed.noteReasons.map(reason => {
      const sentence = noteWords(TEXT, reason, locale);
      return (
        <ToolMessage key={sentence} role={undefined}>
          {sentence}
        </ToolMessage>
      );
    })
  );

  return (
    <div className="flex flex-col gap-3">
      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}
      <div className="flex flex-col gap-1">
        <Label htmlFor="unix-time-input">{TEXT.field.label}</Label>
        <div className="flex items-center gap-2">
          <Input
            ref={field}
            id="unix-time-input"
            className="flex-1 font-mono text-code"
            placeholder={TEXT.field.placeholder}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            aria-describedby="unix-time-messages"
            aria-invalid={parsed.ok ? undefined : true}
            value={input}
            onChange={e => edit({ input: e.target.value })}
          />
          <Button variant="outline" onClick={now}>
            {TEXT.field.now}
          </Button>
          <Button variant="ghost" onClick={clear} disabled={input === ''}>
            {TEXT.field.clear}
          </Button>
        </div>
        {/* Changes while typing: read out politely (status), as the recipe says — never an alert per keystroke. */}
        <div id="unix-time-messages" role="status" data-doc="status" className="flex flex-col">
          {messages}
        </div>
      </div>

      <ToolOptions className="items-start">
        <div className="flex items-center gap-2">
          <Label htmlFor="unix-time-unit" className="text-muted-foreground">
            {TEXT.options.unit}
          </Label>
          <Select
            value={unit}
            disabled={!unitApplies(input)}
            onValueChange={value => edit({ unit: value as UnitOption })}>
            <SelectTrigger id="unix-time-unit" className="min-w-36">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {UNITS.map(u => (
                <SelectItem key={u} value={u}>
                  {TEXT.options.units[u]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="ml-2 flex items-start gap-2">
          <Label htmlFor="unix-time-zone" className="mt-2 text-muted-foreground">
            {TEXT.options.timeZone}
          </Label>
          <div className="flex w-80 max-w-full flex-col gap-1">
            <Combobox
              id="unix-time-zone"
              value={zone}
              onValueChange={value => edit({ zone: value })}
              items={zoneRows}
              listLabel={TEXT.options.timeZones}
              empty={TEXT.options.noMatch}
              aria-describedby="unix-time-zone-line"
            />
            {parsed.ok && !parsed.empty ? (
              <ZoneLine id="unix-time-zone-line" epochNs={parsed.epochNs} zone={zone} />
            ) : (
              <LiveZoneLine id="unix-time-zone-line" zone={zone} />
            )}
          </div>
        </div>
      </ToolOptions>

      {!parsed.ok ? (
        <EmptyResults zone={zone} />
      ) : parsed.empty ? (
        <LiveResults zone={zone} />
      ) : (
        <FixedResults epochNs={parsed.epochNs} zone={zone} onCopied={copied} />
      )}
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const UnixTimeTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <UnixTimeBody {...props} />
  </ToolLanguage>
);

export default UnixTimeTool;
