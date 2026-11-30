/** The types of docs/tools/specs/curl-to-code.md §9, with the additions its §15 lists (binary and file bodies, clients). */

/** A client the code is written for (§4, «Target»); targets.ts names and orders them. */
export type Target =
  | 'javascript'
  | 'node'
  | 'axios'
  | 'python'
  | 'http-client'
  | 'httpie'
  | 'wget'
  | 'java'
  | 'csharp'
  | 'php'
  | 'powershell'
  | 'go'
  | 'rust'
  | 'kotlin'
  | 'dart'
  | 'ruby'
  | 'swift';

/** A field of a multipart form: a text value, or a file the code reads when it runs. */
export type FormField = { name: string; value: string } | { name: string; file: string; filename: string };

export type Body =
  | { kind: 'raw'; text: string }
  /** Bytes that are not UTF-8 text (bash's $'\xff'). */
  | { kind: 'binary'; bytes: Uint8Array }
  | { kind: 'multipart'; fields: FormField[] }
  /**
   * The whole body is a file, read by the code when it runs: `-d @file` (curl removes its line breaks: `strip`),
   * `--data-binary @file`, `--json @file`, `-T file`.
   */
  | { kind: 'file'; path: string; strip: boolean };

export interface CurlRequest {
  method: string;
  url: string;
  /** Merged, in order (§5 «Запрос»). */
  headers: Array<[name: string, value: string]>;
  body: Body | null;
  user: [user: string, password: string] | null;
  insecure: boolean;
  timeoutSeconds: number | null;
  /** `--compressed`: ask for a compressed response and decompress it. */
  compressed: boolean;
  /** `-L`, `--location`, `--location-trusted`: follow redirects. */
  followRedirects: boolean;
}

/**
 * Why a command was refused, as data a host's words are chosen by (the tool translates it; `message` is the English
 * sentence, for callers that show it as it is): a quote that is not closed, a command that does not start with curl,
 * an option without its value, no address.
 */
export type CurlReason =
  | { code: 'unterminated-single' }
  | { code: 'unterminated-ansi' }
  | { code: 'unterminated-double' }
  | { code: 'not-curl' }
  | { code: 'needs-value'; option: string }
  | { code: 'no-url' };

/**
 * A warning as data: the ones the command's own reading gives (`file-not-read`, `unknown-option`, …) say what is
 * wrong and what fills the sentence, so a host can word them; the ones the clients' writers give are sentences of the
 * code itself — `text`, in English, with the client's own API in them.
 */
export type Warning =
  | { code: 'text'; text: string }
  | { code: 'shell-variables' }
  | { code: 'rest-ignored'; rest: string }
  | { code: 'header-file'; text: string }
  | { code: 'not-a-header'; text: string }
  | { code: 'header-removes'; name: string }
  | { code: 'urlencode-file'; value: string }
  | { code: 'form-no-equals'; text: string }
  | { code: 'form-file-field'; text: string }
  | { code: 'form-params'; name: string }
  | { code: 'form-empty-file'; name: string; value: string }
  | { code: 'not-translated'; option: string }
  | { code: 'no-password'; option: string }
  | { code: 'cookie-file'; option: string; value: string }
  | { code: 'max-time'; value: string }
  | { code: 'unknown-option'; option: string }
  | { code: 'many-urls'; count: number }
  | { code: 'body-file-left-out'; option: string; shown: string }
  | { code: 'form-and-data' }
  | { code: 'upload-file-left-out'; path: string }
  | { code: 'header-overridden'; option: string; name: string }
  | { code: 'content-type-left-out' }
  | { code: 'user-overridden'; option: string };

export type Parsed =
  | { ok: true; request: CurlRequest; warnings: string[]; reasons: Warning[] }
  | { ok: false; message: string; offset: number; reason: CurlReason };

export interface ErrorInfo {
  message: string;
  reason: CurlReason;
  offset: number;
  line: number;
  column: number;
}

export type CodeResult =
  | { ok: true; text: string; warnings: string[]; reasons: Warning[]; hasCredentials: boolean }
  | { ok: false; error: ErrorInfo };

/** One client's code for a request. */
export interface Generated {
  text: string;
  warnings: string[];
}

/** A client the code is written for: one per Target, all with the same contract (generate.test.ts). */
export interface Generator {
  generate(request: CurlRequest): Generated;
}

/** The writers of one family of clients (a module of clients/, loaded on first need). */
export type Clients = Partial<Readonly<Record<Target, Generator>>>;
