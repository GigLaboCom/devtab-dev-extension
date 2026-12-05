/**
 * The X.509 Certificate tool's page (docs/tools/specs/x509.md §8): the field (PEM, Base64 or a dropped / opened file),
 * the messages under it, the certificate switch for a chain, and one certificate at a time (parts.tsx). Reading runs as
 * the person types; fingerprints come from WebCrypto, an answer for another certificate is dropped. The tool reads:
 * it checks no signature, consults no trust store and fetches nothing — the hint at the bottom says so. All logic is in
 * @workspace/tool-logic-x509; the host draws the page frame.
 *
 * History (D17): one open kind, `read`. A person's edit that reads certificates is a `change`; opening a file and
 * every Copy are a `commit`. A draft is built only from the certificates read (entries.ts), so a private key pasted
 * with them never reaches the history. An entry opened from History brings the certificates back as PEM text.
 */
import { draftOf, readPayload } from './entries';
import { x509History } from './history';
import { CertificateView } from './parts';
import { chainWords, reasonWords, sizeWords, WORDS } from './text';
import { dateLocale } from '@workspace/i18n/format';
import { useLocale, useText } from '@workspace/i18n/react';
import { chainLinks, describeMessage, MAX_INPUT_BYTES, readCertificates } from '@workspace/tool-logic-x509';
import { ToolLanguage, useRestore, useToolHistory } from '@workspace/tools-host';
import { Button } from '@workspace/ui/button';
import { FileDrop } from '@workspace/ui/file-drop';
import { Textarea } from '@workspace/ui/textarea';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import { ToolEmpty, ToolMessage, ToolPane } from '@workspace/ui/tool-page';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Reading } from '@workspace/tool-logic-x509';
import type { ToolProps } from '@workspace/tools-host';
import type { DragEvent, ReactElement } from 'react';

interface OpenFile {
  name: string;
  size: number;
  /** Absent: larger than 1 MiB, not read. */
  bytes?: Uint8Array;
}

type Origin = 'edit' | 'file' | 'restore';

const NOTHING: Reading = { certificates: [], messages: [] };

const X509Body = ({ input: initial, host, restore }: ToolProps): ReactElement => {
  const TEXT = useText(WORDS);
  const locale = dateLocale(useLocale());
  const [text, setText] = useState(initial ?? '');
  const [file, setFile] = useState<OpenFile | null>(null);
  const [selected, setSelected] = useState(0);
  const [restored, setRestored] = useState<string | null>(null);
  const { history, recorder } = useToolHistory(host, 'x509', x509History);
  // Text handed over from the start page is the person's first edit; an opened entry is not an edit.
  const origin = useRef<Origin>('edit');
  // A file read last: a later answer for an older file is dropped.
  const reading = useRef(0);

  const blank = !file && text.trim() === '';
  const tooLarge = !file && text.length > MAX_INPUT_BYTES;
  const result = useMemo<Reading>(
    () =>
      file
        ? file.bytes
          ? readCertificates({ bytes: file.bytes })
          : NOTHING
        : blank || tooLarge
          ? NOTHING
          : readCertificates({ text }),
    [file, text, blank, tooLarge],
  );
  const { certificates } = result;
  const current = certificates[Math.min(selected, certificates.length - 1)];
  const links = useMemo(() => chainLinks(certificates), [certificates]);
  const index = Math.min(selected, Math.max(certificates.length - 1, 0));

  // The certificates read are what the history keeps: a person's edit records them by the checkpoint rule. A change of
  // the host's language is not an edit: the words are read through a ref, not followed.
  const words = useRef(TEXT);
  words.current = TEXT;
  const fileOf = (f: OpenFile | null) => (f ? { name: f.name, size: f.size } : undefined);
  useEffect(() => {
    if (certificates.length === 0 || origin.current !== 'edit') return;
    recorder.change(draftOf(words.current, certificates));
  }, [certificates, recorder]);
  useEffect(() => {
    if (certificates.length === 0 || origin.current !== 'file' || !file) return;
    void recorder.commit(draftOf(words.current, certificates, fileOf(file)));
    origin.current = 'edit';
  }, [certificates, recorder, file]);
  const copied = (): void => {
    if (certificates.length > 0) void recorder.commit(draftOf(TEXT, certificates, fileOf(file)));
  };

  const edit = (value: string): void => {
    origin.current = 'edit';
    reading.current++;
    setRestored(null);
    setFile(null);
    setSelected(0);
    setText(value);
  };
  const clear = (): void => edit('');

  const open = (chosen: File | undefined): void => {
    if (!chosen) return;
    const ticket = ++reading.current;
    setRestored(null);
    setSelected(0);
    setText('');
    if (chosen.size > MAX_INPUT_BYTES) {
      origin.current = 'edit';
      setFile({ name: chosen.name, size: chosen.size });
      return;
    }
    void chosen.arrayBuffer().then(buffer => {
      if (ticket !== reading.current) return;
      origin.current = 'file';
      setFile({ name: chosen.name, size: chosen.size, bytes: new Uint8Array(buffer) });
    });
  };
  const dropOnField = (event: DragEvent<HTMLTextAreaElement>): void => {
    if (!Array.from(event.dataTransfer?.types ?? []).includes('Files')) return;
    event.preventDefault();
    open(event.dataTransfer.files[0]);
  };

  useRestore(history, restore, opened => {
    if (!opened.ok) {
      setRestored(opened.reason === 'newer-schema' ? TEXT.restore.newerSchema : TEXT.restore.failed);
      return;
    }
    const payload = readPayload(opened.payload);
    const blob = opened.blobs.certificates;
    if (!payload || !blob) {
      setRestored(TEXT.restore.failed);
      return;
    }
    void blob.text().then(pem => {
      origin.current = 'restore';
      reading.current++;
      setFile(null);
      setSelected(0);
      setText(pem);
      const label = opened.label ?? TEXT.restore.anEntry;
      setRestored(payload.file ? TEXT.restore.openedFromFile(label, payload.file.name) : TEXT.restore.opened(label));
    });
  });

  // What the logic says under the field comes with its place and its reason; the reader's own diagnosis of the bytes
  // has none and is shown as it is.
  const worded = result.messages.map(m => {
    const { line, reason, text: english } = describeMessage(m.text);
    const body = reason ? reasonWords(TEXT, reason) : english;
    return { tone: m.tone, text: line === undefined ? body : TEXT.messages.atLine(line, body) };
  });
  const messages = [
    ...(tooLarge ? [{ tone: 'error' as const, text: TEXT.messages.textTooLarge(MAX_INPUT_BYTES) }] : []),
    ...(file && !file.bytes ? [{ tone: 'error' as const, text: TEXT.messages.fileTooLarge(MAX_INPUT_BYTES) }] : []),
    ...worded,
  ];
  const count = certificates.length;

  return (
    <div className="flex flex-col gap-3">
      {restored && <ToolMessage data-restored>{restored}</ToolMessage>}

      <ToolPane
        label={TEXT.panes.input}
        htmlFor="x509-input"
        actions={
          <Button variant="ghost" size="sm" onClick={clear} disabled={text === '' && !file}>
            {TEXT.panes.clear}
          </Button>
        }>
        <Textarea
          id="x509-input"
          className="max-h-72 min-h-32 resize-y font-mono text-code break-all"
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          placeholder={TEXT.placeholder}
          value={text}
          onChange={e => edit(e.target.value)}
          onDragOver={e => {
            if (Array.from(e.dataTransfer?.types ?? []).includes('Files')) e.preventDefault();
          }}
          onDrop={dropOnField}
          aria-describedby={messages.length > 0 ? 'x509-messages' : undefined}
        />
        <FileDrop
          onFiles={([chosen]) => open(chosen)}
          label={TEXT.panes.dropLabel}
          choose={TEXT.panes.openFile}
          accept=".pem,.crt,.cer,.der,.cert,.p7b,.txt,application/x-x509-ca-cert,application/pkix-cert">
          {file && (
            <p className="m-0 text-sm text-muted-foreground" data-file>
              {`${file.name} — ${sizeWords(TEXT, file.size, locale)}`}
            </p>
          )}
        </FileDrop>
        {/* Changes while typing: read out politely (status), not as an alert per keystroke (the recipe over §8). */}
        <div id="x509-messages" className="flex flex-col gap-1">
          {messages.map((m, i) => (
            <ToolMessage key={i} tone={m.tone} role="status" data-message={m.tone}>
              {m.text}
            </ToolMessage>
          ))}
        </div>
      </ToolPane>

      {blank && <ToolEmpty>{TEXT.panes.emptyState}</ToolEmpty>}

      {count >= 2 && (
        <div className="flex flex-wrap items-center gap-3" data-chain-switch>
          <ToggleGroup
            type="single"
            variant="segmented"
            size="sm"
            aria-label={TEXT.chain.label}
            value={String(index + 1)}
            onValueChange={value => value && setSelected(Number(value) - 1)}>
            {certificates.map((_, i) => (
              <ToggleGroupItem key={i} value={String(i + 1)} aria-label={TEXT.chain.certificateN(i + 1)}>
                {i + 1}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          <span className="text-sm text-muted-foreground">{TEXT.chain.count(count)}</span>
        </div>
      )}

      {current && (
        <CertificateView
          certificate={current}
          chain={count >= 2 ? chainWords(TEXT, links, index) : undefined}
          role={count >= 2 ? (current.ca ? TEXT.summary.caCertificate : TEXT.summary.endEntity) : undefined}
          onCopied={copied}
        />
      )}

      <p className="m-0 text-sm text-muted-foreground" data-hint>
        {TEXT.panes.hint}
      </p>
    </div>
  );
};

/** The tool's root: its words in the language its host hands it. */
const X509Tool = (props: ToolProps): ReactElement => (
  <ToolLanguage host={props.host}>
    <X509Body {...props} />
  </ToolLanguage>
);

export default X509Tool;
