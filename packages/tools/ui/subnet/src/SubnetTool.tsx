/**
 * The Subnet Calculator's page (docs/tools/specs/subnet.md §8): the Task switch, then one of four bodies — Explain
 * (the Block field and its rows), Match (two lists and a table), Split (the Block field, how to split, a paged table)
 * and Summarize (a list and the blocks it comes to). Each task's input lives while the page is open. All rules are in
 * @workspace/tool-logic-subnet; the host wraps the page in the kit's ToolPage. Nothing here touches the network: an
 * address is a number.
 *
 * History (D17, docs/tools/history.md §10): an edit that reads is a snapshot (`change`) of the task's kind — for the
 * lists, once their answer came; a copy is a commit; an opened entry comes back as its task and fields.
 *
 * The task and Split by are saved parameters (settings.ts; docs/tools/settings.md): the page opens with what the person
 * chose last; a paste from the start page (Explain or Summarize) and an opened entry choose for the visit only.
 */
import { ChunkedRows } from './ChunkedRows';
import { explainDraft, matchDraft, readEntry, splitDraft, summarizeDraft } from './entries';
import { ExplainRows } from './ExplainRows';
import { subnetHistory } from './history';
import { Pager } from './Pager';
import { subnetSettings } from './settings';
import { numberIn, plural, WORDS } from './text';
import { useListAnswer, useRunner } from './useListAnswer';
import { dateLocale } from '@workspace/i18n/format';
import { useLocale, useText } from '@workspace/i18n/react';
import {
  BITS,
  blockSize,
  detectedTask,
  explain,
  formatBlock,
  matchCopyText,
  MAX_COPY_ROWS,
  MAX_ENTRIES,
  MAX_LIST_CHARS,
  PAGE_ROWS,
  parseEntry,
  planSplit,
  splitRows,
  splitText,
  usableHosts,
} from '@workspace/tool-logic-subnet';
import { ToolLanguage, useRestore, useSavedSettings, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { CopyButton } from '@workspace/ui/copy-button';
import { Input } from '@workspace/ui/input';
import { Label } from '@workspace/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@workspace/ui/table';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolMessage, ToolOptions, ToolPane, ToolPanes } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Task } from './entries';
import type { ListJob } from './runner';
import type { SubnetText } from './text';
import type {
  Block,
  Entry,
  ListReport,
  MatchCopy,
  SplitPlan,
  SummarizeResult,
  TextError,
} from '@workspace/tool-logic-subnet';
import type { ToolProps } from '@workspace/tools-host';
import type { ReactElement } from 'react';

/** The tasks in the order the switch lists them; each is named by `TEXT.tasks[…]`. */
const TASKS: readonly Task[] = ['explain', 'match', 'split', 'summarize'];

const isTask = (v: string): v is Task => (TASKS as readonly string[]).includes(v);

/** The logic's diagnosis of a text, with the column in the tool's language (the diagnosis itself is the logic's English). */
const errorLine = (TEXT: SubnetText, e: TextError): string =>
  e.start < 0 ? e.message : TEXT.messages.columnAt(e.start + 1, e.message);

type SplitBy = 'prefix' | 'count';

type PlanState =
  | { kind: 'none' }
  | { kind: 'ask'; message: string }
  | { kind: 'error'; message: string }
  | { kind: 'plan'; plan: Extract<SplitPlan, { ok: true }> };

/**
 * What the Split parameter says for this block (§6: empty — a prompt, not a number — an error). A split the logic
 * refuses is worded here from the block and what was asked (the logic's `message` is its English).
 */
const planOf = (
  TEXT: SubnetText,
  locale: string,
  block: Block | null,
  by: SplitBy,
  prefix: string,
  count: string,
): PlanState => {
  if (!block) return { kind: 'none' };
  const bits = BITS[block.family];
  if (by === 'prefix') {
    const text = prefix.trim().replace(/^\//, '');
    if (text === '') return { kind: 'ask', message: TEXT.split.askPrefix(block.prefix, bits) };
    if (!/^[0-9]{1,4}$/.test(text)) return { kind: 'error', message: TEXT.split.prefixNotNumber };
    let n = 0;
    for (const d of text) n = n * 10 + (d.charCodeAt(0) - 48);
    const plan = planSplit(block, { by: 'prefix', prefix: n });
    if (plan.ok) return { kind: 'plan', plan };
    return {
      kind: 'error',
      message:
        n > bits
          ? TEXT.split.prefixTooLong(block.family, bits, String(n))
          : TEXT.split.prefixTooShort(n, block.prefix, bits),
    };
  }
  const text = count.trim();
  const size = blockSize(block);
  if (text === '') return { kind: 'ask', message: TEXT.split.askCount(numberIn(locale, size)) };
  if (!/^[0-9]{1,40}$/.test(text)) return { kind: 'error', message: TEXT.split.countNotNumber };
  const asked = BigInt(text);
  const plan = planSplit(block, { by: 'count', count: asked });
  if (plan.ok) return { kind: 'plan', plan };
  return {
    kind: 'error',
    message:
      asked < 1n
        ? TEXT.split.countTooSmall
        : TEXT.split.countTooBig(Number(size), block.prefix, numberIn(locale, size), numberIn(locale, asked)),
  };
};

/** The line under a split: `4 subnets /26 · 64 addresses each · 62 usable hosts each` and the count that was asked. */
const splitWords = (TEXT: SubnetText, locale: string, block: Block, plan: Extract<SplitPlan, { ok: true }>): string => {
  const sub: Block = { family: block.family, network: block.network, prefix: plan.prefix };
  const size = blockSize(sub);
  const hosts = usableHosts(sub).count;
  const subnets = (n: bigint): string => plural(TEXT.split.subnets, locale, n);
  const addresses = plural(TEXT.split.addresses, locale, size);
  const line = TEXT.split.line(
    subnets(plan.count),
    plan.prefix,
    addresses,
    plural(TEXT.split.usableHosts, locale, hosts),
  );
  if (plan.asked === undefined) return line;
  const spare = plan.count - plan.asked;
  const asked = TEXT.split.asked(subnets(plan.asked), plan.prefix, subnets(plan.count), addresses);
  return spare === 0n ? TEXT.split.askedExact(asked) : TEXT.split.askedSpare(asked, numberIn(locale, spare));
};

/** `3 of 4 addresses are in a block.` and its two edge cases. */
const matchWords = (TEXT: SubnetText, inside: number, total: number): string =>
  inside === 0 ? (total === 1 ? TEXT.match.noneOne : TEXT.match.none) : TEXT.match.some(inside, total);

/** `4 entries → 2 blocks · 1,280 addresses`, or both families. */
const summaryWords = (TEXT: SubnetText, locale: string, result: SummarizeResult): string => {
  const { v4, v6 } = result.addresses;
  const addresses =
    v4 && v6
      ? TEXT.summarize.bothFamilies(numberIn(locale, v4), numberIn(locale, v6))
      : plural(TEXT.summarize.addresses, locale, v4 || v6);
  return TEXT.summarize.status(
    plural(TEXT.summarize.entries, locale, result.list.entries),
    plural(TEXT.summarize.blocks, locale, result.blocks),
    addresses,
  );
};

const readBlock = (
  text: string,
): { entry: Extract<Entry, { kind: 'block' }> | null; error: TextError | null; range: boolean } => {
  if (!text.trim()) return { entry: null, error: null, range: false };
  const read = parseEntry(text);
  if (!read.ok) return { entry: null, error: read.error, range: false };
  // A range is not one block: the page says so in its own words and offers Summarize.
  if (read.entry.kind === 'range') return { entry: null, error: null, range: true };
  return { entry: read.entry, error: null, range: false };
};

const SubnetBody = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = dateLocale(useLocale());
  const handed = initial?.trim() ? initial : '';
  const saved = useSavedSettings(host, 'subnet', subnetSettings, {
    // A paste opens Summarize (several blocks) or Explain for this visit; what is saved stays as it was.
    opening: handed ? { task: detectedTask(handed) === 'summarize' ? 'summarize' : 'explain' } : undefined,
  });
  const { task, by } = saved.values;
  const [blockText, setBlockText] = useState(() => (handed && detectedTask(handed) !== 'summarize' ? handed : ''));
  const [prefixText, setPrefixText] = useState('');
  const [countText, setCountText] = useState('');
  const [addressesText, setAddressesText] = useState('');
  const [blocksText, setBlocksText] = useState('');
  const [listText, setListText] = useState(() => (handed && detectedTask(handed) === 'summarize' ? handed : ''));
  const [restored, setRestored] = useState<string | null>(null);
  const { history, recorder } = useToolHistory(host, 'subnet', subnetHistory);
  const runner = useRunner();

  const block = useMemo(() => readBlock(blockText), [blockText]);
  const explanation = useMemo(() => (block.entry ? explain(block.entry) : null), [block.entry]);
  const planState = useMemo(
    () => planOf(TEXT, locale, block.entry?.block ?? null, by, prefixText, countText),
    [TEXT, locale, block.entry, by, prefixText, countText],
  );
  const plan = planState.kind === 'plan' ? planState.plan : null;
  const [page, setPage] = useState<{ plan: typeof plan; from: bigint }>({ plan: null, from: 0n });
  const from = page.plan === plan ? page.from : 0n;

  const matchJob = useMemo<ListJob | null>(
    () =>
      task === 'match' && addressesText.trim() && blocksText.trim()
        ? { task: 'match', addresses: addressesText, blocks: blocksText }
        : null,
    [task, addressesText, blocksText],
  );
  const summarizeJob = useMemo<ListJob | null>(
    () => (task === 'summarize' && listText.trim() ? { task: 'summarize', list: listText } : null),
    [task, listText],
  );
  const listState = useListAnswer(matchJob ?? summarizeJob, runner);
  const match = listState.answer?.task === 'match' ? listState.answer.result : null;
  const summary = listState.answer?.task === 'summarize' ? listState.answer.result : null;
  const [matchPage, setMatchPage] = useState<{ rows: unknown; from: bigint }>({ rows: null, from: 0n });
  const matchFrom = match && matchPage.rows === match.rows ? matchPage.from : 0n;

  // Drafts of the history, from the state as it is.
  const explainNow = () =>
    explanation && block.entry
      ? explainDraft(
          blockText,
          formatBlock(block.entry.block),
          explanation.rows.find(r => r.id === 'kind')?.value ?? '',
        )
      : null;
  const splitNow = () =>
    plan && block.entry
      ? splitDraft(
          TEXT,
          locale,
          { block: blockText, by, prefix: prefixText, count: countText, subnets: plan.count.toString() },
          formatBlock(block.entry.block),
          plan.prefix,
        )
      : null;
  const matchNow = () =>
    match && match.rows.length
      ? matchDraft(TEXT, locale, addressesText, blocksText, {
          addresses: match.rows.length,
          blocks: match.blocks.entries,
          inside: match.inside,
        })
      : null;
  const summarizeNow = () =>
    summary && summary.blocks
      ? summarizeDraft(TEXT, locale, listText, { entries: summary.list.entries, blocks: summary.blocks })
      : null;
  const draftNow = () =>
    task === 'explain' ? explainNow() : task === 'split' ? splitNow() : task === 'match' ? matchNow() : summarizeNow();

  // An edit is recorded once the state it made reads (for the lists: once their answer came).
  const edited = useRef(Boolean(handed));
  const draftKey = task === 'match' ? match : task === 'summarize' ? summary : task === 'split' ? plan : explanation;
  const latestDraft = useRef(draftNow);
  latestDraft.current = draftNow;
  useEffect(() => {
    if (!edited.current) return;
    const draft = latestDraft.current();
    if (draft) recorder.change(draft);
  }, [draftKey, recorder]);

  const edit = (apply: () => void): void => {
    edited.current = true;
    setRestored(null);
    apply();
  };
  const copied = (): void => {
    const draft = draftNow();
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
    edited.current = false;
    const r = readEntry(opened.entry.kind, opened.payload);
    // The entry's task (and a split's Split by) for this visit; what is saved stays as it was.
    saved.visit(r.by ? { task: r.task, by: r.by } : { task: r.task });
    if (r.block !== undefined) setBlockText(r.block);
    if (r.prefix !== undefined) setPrefixText(r.prefix);
    if (r.count !== undefined) setCountText(r.count);
    const text = (name: string): Promise<string> => opened.blobs[name]?.text() ?? Promise.resolve('');
    const done = (): void => setRestored(TEXT.restore.opened(opened.label ?? TEXT.restore.anEntry));
    if (r.task === 'match')
      void Promise.all([text('addresses'), text('blocks')]).then(([a, b]) => {
        setAddressesText(a);
        setBlocksText(b);
        done();
      });
    else if (r.task === 'summarize')
      void text('list').then(l => {
        setListText(l);
        done();
      });
    else done();
  });

  const blockField = (
    <div className="flex flex-col gap-1">
      <Label htmlFor="subnet-block">{TEXT.fields.block}</Label>
      <Input
        id="subnet-block"
        className="font-mono text-code"
        placeholder={TEXT.fields.blockPlaceholder}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        aria-invalid={block.error || block.range ? true : undefined}
        aria-describedby="subnet-block-hint subnet-block-message"
        value={blockText}
        onChange={e => edit(() => setBlockText(e.target.value))}
      />
      <p id="subnet-block-hint" className="text-muted-foreground">
        {TEXT.fields.blockHint}
      </p>
      {/* Changes while typing: read out politely (status), never an alert per keystroke. */}
      <div id="subnet-block-message" role="status" data-field="block" className="flex flex-col gap-1">
        {block.error && (
          <ToolMessage tone="error" role={undefined}>
            {errorLine(TEXT, block.error)}
          </ToolMessage>
        )}
        {block.range && (
          <ToolMessage tone="error" role={undefined}>
            {TEXT.messages.rangeNotBlock}
          </ToolMessage>
        )}
        {block.range && (
          <div>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                edit(() => {
                  setListText(t => (t.trim() ? `${t.replace(/\n*$/, '')}\n${blockText.trim()}` : blockText.trim()));
                  saved.set({ task: 'summarize' });
                })
              }>
              {TEXT.fields.summarizeRange}
            </Button>
          </div>
        )}
        {block.entry?.notes.map(n => (
          <ToolMessage key={n.kind} role={undefined} data-note={n.kind}>
            {n.text}
          </ToolMessage>
        ))}
      </div>
    </div>
  );

  const total = plan?.count ?? 0n;
  const rows = useMemo(
    () => (plan && block.entry ? splitRows(block.entry.block, plan.prefix, from, PAGE_ROWS, plan.count) : []),
    [plan, block.entry, from],
  );
  const copyable = plan !== null && plan.count <= BigInt(MAX_COPY_ROWS);
  const splitCopy = (table: boolean) => () =>
    plan && block.entry ? (splitText(block.entry.block, plan.prefix, table) ?? '') : '';

  const matchRows = match ? match.rows.slice(Number(matchFrom), Number(matchFrom) + PAGE_ROWS) : [];
  const copyMatch = (what: MatchCopy) => () => (match ? matchCopyText(match.rows, what) : '');

  return (
    <div className="flex flex-col gap-4">
      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}
      <ToolOptions>
        <ToggleGroup
          type="single"
          variant="segmented"
          aria-label={TEXT.tasks.label}
          value={task}
          onValueChange={v => {
            if (isTask(v) && v !== task) {
              setRestored(null);
              saved.set({ task: v });
            }
          }}>
          {TASKS.map(id => (
            <ToggleGroupItem key={id} value={id}>
              {TEXT.tasks[id]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </ToolOptions>

      {task === 'explain' && (
        <div className="flex flex-col gap-4" data-task="explain">
          {blockField}
          {explanation && <ExplainRows explanation={explanation} onCopied={copied} />}
        </div>
      )}

      {task === 'split' && (
        <div className="flex flex-col gap-4" data-task="split">
          {blockField}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-muted-foreground" id="subnet-split-by">
              {TEXT.fields.splitBy}
            </span>
            <ToggleGroup
              type="single"
              variant="segmented"
              aria-labelledby="subnet-split-by"
              value={by}
              onValueChange={v => {
                if ((v === 'prefix' || v === 'count') && v !== by) edit(() => saved.set({ by: v }));
              }}>
              <ToggleGroupItem value="prefix">{TEXT.fields.byPrefix}</ToggleGroupItem>
              <ToggleGroupItem value="count">{TEXT.fields.byCount}</ToggleGroupItem>
            </ToggleGroup>
            {by === 'prefix' ? (
              <>
                <Label htmlFor="subnet-prefix" className="ml-2">
                  {TEXT.fields.newPrefix}
                </Label>
                <Input
                  id="subnet-prefix"
                  className="w-20 font-mono text-code"
                  inputMode="numeric"
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={
                    block.entry ? String(Math.min(block.entry.block.prefix + 2, BITS[block.entry.block.family])) : ''
                  }
                  aria-invalid={planState.kind === 'error' || undefined}
                  aria-describedby="subnet-split-message"
                  value={prefixText}
                  onChange={e => edit(() => setPrefixText(e.target.value))}
                />
              </>
            ) : (
              <>
                <Label htmlFor="subnet-count" className="ml-2">
                  {TEXT.fields.count}
                </Label>
                <Input
                  id="subnet-count"
                  className="w-28 font-mono text-code"
                  inputMode="numeric"
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={TEXT.placeholderCount}
                  aria-invalid={planState.kind === 'error' || undefined}
                  aria-describedby="subnet-split-message"
                  value={countText}
                  onChange={e => edit(() => setCountText(e.target.value))}
                />
              </>
            )}
          </div>
          <div id="subnet-split-message" role="status" data-field="split" data-doc="split-status">
            {planState.kind === 'error' && (
              <ToolMessage tone="error" role={undefined}>
                {planState.message}
              </ToolMessage>
            )}
            {planState.kind === 'ask' && <ToolMessage role={undefined}>{planState.message}</ToolMessage>}
            {plan && block.entry && <p data-status="split">{splitWords(TEXT, locale, block.entry.block, plan)}</p>}
          </div>
          {plan && block.entry && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-1">
                <CopyButton
                  label={TEXT.split.copySubnets}
                  value={splitCopy(false)}
                  resetKey={plan}
                  disabled={!copyable}
                  variant="ghost"
                  size="sm"
                  onCopied={copied}
                />
                <CopyButton
                  label={TEXT.split.copyTable}
                  value={splitCopy(true)}
                  resetKey={plan}
                  disabled={!copyable}
                  variant="ghost"
                  size="sm"
                  onCopied={copied}
                />
              </div>
              {!copyable && (
                <ToolMessage data-copy-limit>
                  {TEXT.messages.copyLimit(numberIn(locale, MAX_COPY_ROWS), numberIn(locale, total))}
                </ToolMessage>
              )}
              <Table aria-label={TEXT.tables.subnets}>
                <TableHeader>
                  <TableRow>
                    <TableHead>{TEXT.tables.index}</TableHead>
                    <TableHead>{TEXT.tables.subnet}</TableHead>
                    <TableHead>{TEXT.tables.first}</TableHead>
                    <TableHead>{TEXT.tables.last}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <ChunkedRows
                    rows={rows}
                    render={r => (
                      <TableRow key={r.index.toString()}>
                        <TableCell className="text-muted-foreground">{numberIn(locale, r.index + 1n)}</TableCell>
                        <TableCell className="font-mono text-code break-all">{r.subnet}</TableCell>
                        <TableCell className="font-mono text-code break-all">{r.first}</TableCell>
                        <TableCell className="font-mono text-code break-all">{r.last}</TableCell>
                      </TableRow>
                    )}
                  />
                </TableBody>
              </Table>
              <Pager
                noun={TEXT.pager.subnets}
                from={from}
                size={BigInt(PAGE_ROWS)}
                total={total}
                onPage={f => setPage({ plan, from: f })}
              />
            </div>
          )}
        </div>
      )}

      {task === 'match' && (
        <div className="flex flex-col gap-4" data-task="match">
          <ToolPanes>
            <ToolPane label={TEXT.fields.addresses} htmlFor="subnet-addresses">
              <Textarea
                id="subnet-addresses"
                className="h-48 resize-y font-mono text-code field-sizing-fixed"
                spellCheck={false}
                placeholder={TEXT.placeholderAddresses}
                value={addressesText}
                onChange={e => edit(() => setAddressesText(e.target.value))}
              />
              <ListMessages report={match?.addresses} field="addresses" />
            </ToolPane>
            <ToolPane label={TEXT.fields.blocks} htmlFor="subnet-blocks">
              <Textarea
                id="subnet-blocks"
                className="h-48 resize-y font-mono text-code field-sizing-fixed"
                spellCheck={false}
                placeholder={TEXT.placeholderBlocks}
                value={blocksText}
                onChange={e => edit(() => setBlocksText(e.target.value))}
              />
              <ListMessages report={match?.blocks} field="blocks" />
            </ToolPane>
          </ToolPanes>
          <div role="status" className="flex items-center gap-2" data-doc="match-status">
            {match && match.rows.length > 0 && (
              <span data-status="match">{matchWords(TEXT, match.inside, match.rows.length)}</span>
            )}
            {listState.working && matchJob && <span className="text-muted-foreground">{TEXT.messages.working}</span>}
            {listState.crash && matchJob && (
              <ToolMessage tone="error" role={undefined}>
                {TEXT.messages.matchFailed(listState.crash)}
              </ToolMessage>
            )}
          </div>
          {matchJob && match && match.rows.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    ['table', TEXT.match.copyTable, match.rows.length > 0],
                    ['inside', TEXT.match.copyInside, match.inside > 0],
                    ['outside', TEXT.match.copyOutside, match.inside < match.rows.length],
                  ] as const
                ).map(([what, label, enabled]) => (
                  <CopyButton
                    key={what}
                    label={label}
                    value={copyMatch(what)}
                    resetKey={match.rows}
                    disabled={!enabled}
                    variant="ghost"
                    size="sm"
                    onCopied={copied}
                  />
                ))}
              </div>
              <Table aria-label={TEXT.tables.matches}>
                <TableHeader>
                  <TableRow>
                    <TableHead>{TEXT.tables.index}</TableHead>
                    <TableHead>{TEXT.tables.address}</TableHead>
                    <TableHead>{TEXT.tables.block}</TableHead>
                    <TableHead>{TEXT.tables.inBlocks}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <ChunkedRows
                    rows={matchRows}
                    render={(r, k) => (
                      <TableRow key={k}>
                        <TableCell className="text-muted-foreground">
                          {numberIn(locale, matchFrom + BigInt(k) + 1n)}
                        </TableCell>
                        <TableCell className="font-mono text-code break-all">{r.address}</TableCell>
                        <TableCell className="font-mono text-code break-all">{r.block ?? '—'}</TableCell>
                        <TableCell>{numberIn(locale, r.count)}</TableCell>
                      </TableRow>
                    )}
                  />
                </TableBody>
              </Table>
              <Pager
                noun={TEXT.pager.addresses}
                from={matchFrom}
                size={BigInt(PAGE_ROWS)}
                total={BigInt(match.rows.length)}
                onPage={f => setMatchPage({ rows: match.rows, from: f })}
              />
            </div>
          )}
        </div>
      )}

      {task === 'summarize' && (
        <div className="flex flex-col gap-4" data-task="summarize">
          <ToolPanes>
            <ToolPane label={TEXT.fields.list} htmlFor="subnet-list">
              <Textarea
                id="subnet-list"
                className="h-90 resize-y font-mono text-code field-sizing-fixed"
                spellCheck={false}
                placeholder={TEXT.placeholderList}
                aria-describedby="subnet-list-hint"
                value={listText}
                onChange={e => edit(() => setListText(e.target.value))}
              />
              <p id="subnet-list-hint" className="text-muted-foreground">
                {TEXT.fields.listHint}
              </p>
              <ListMessages report={summary?.list} field="list" />
            </ToolPane>
            <ToolPane
              label={TEXT.fields.summary}
              htmlFor="subnet-summary"
              actions={
                <CopyButton
                  label={summary && summary.blocks > 1 ? TEXT.summarize.copyAll : undefined}
                  value={summary?.text ?? ''}
                  disabled={!summary?.text || !summarizeJob}
                  onCopied={copied}
                />
              }>
              <div role="status" className="flex min-h-6 items-center gap-2">
                {summarizeJob && summary?.status && (
                  <span data-status="summarize">{summaryWords(TEXT, locale, summary)}</span>
                )}
                {listState.working && summarizeJob && (
                  <span className="text-muted-foreground">{TEXT.messages.working}</span>
                )}
              </div>
              <Textarea
                id="subnet-summary"
                readOnly
                className="h-90 resize-y font-mono text-code field-sizing-fixed"
                spellCheck={false}
                value={summarizeJob ? (summary?.text ?? '') : ''}
              />
              <div role="status">
                {summarizeJob && summary && summary.skipped > 0 && (
                  <ToolMessage role={undefined} data-skipped>
                    {TEXT.summarize.skipped(summary.skipped, numberIn(locale, summary.skipped))}
                  </ToolMessage>
                )}
                {listState.crash && summarizeJob && (
                  <ToolMessage tone="error" role={undefined}>
                    {TEXT.messages.summarizeFailed(listState.crash)}
                  </ToolMessage>
                )}
              </div>
            </ToolPane>
          </ToolPanes>
        </div>
      )}
    </div>
  );
};

/**
 * A list's first error and notes, or why it is not read (§6), under its field: the frames (`Line 3: …`, `(and 2 more
 * lines …)`) are the tool's language's, the diagnosis of an entry and the text of a note are the logic's English.
 */
const ListMessages = ({ report, field }: { report: ListReport | undefined; field: string }): ReactElement => {
  const TEXT = useText(WORDS);
  const error = report?.first
    ? report.moreLines > 0
      ? TEXT.lists.errorMore(report.first.line, report.first.message, report.moreLines)
      : TEXT.lists.error(report.first.line, report.first.message)
    : '';
  const notes = (report?.noteItems ?? []).map(n => {
    // A note about host bits carries its block in its text; the rest of the notes are said as they were written.
    const block = /in the block (\S+)\.$/.exec(n.text)?.[1] ?? '';
    const text = n.kind === 'host-bits' ? TEXT.lists.hostBits(block) : n.text.replace(/\.$/, '');
    return {
      key: `${n.kind}-${n.line}`,
      text: n.count > 1 ? TEXT.lists.noteMore(n.line, text, n.count - 1) : TEXT.lists.note(n.line, text),
    };
  });
  return (
    <div role="status" data-field={field} className="flex flex-col gap-1">
      {report?.tooLong && (
        <ToolMessage tone="error" role={undefined}>
          {report.tooLongKind === 'entries' ? TEXT.lists.tooMany(MAX_ENTRIES) : TEXT.lists.tooLong(MAX_LIST_CHARS)}
        </ToolMessage>
      )}
      {error && (
        <ToolMessage tone="error" role={undefined}>
          {error}
        </ToolMessage>
      )}
      {notes.map(n => (
        <ToolMessage key={n.key} role={undefined}>
          {n.text}
        </ToolMessage>
      ))}
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const SubnetTool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <SubnetBody {...props} />
  </ToolLanguage>
);

export default SubnetTool;
