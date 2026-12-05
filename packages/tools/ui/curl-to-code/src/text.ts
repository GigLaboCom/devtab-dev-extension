/**
 * Every word of the cURL to Code tool: one area, `tool-curl-to-code`, its catalogues in ../locales/<code>.json —
 * English, the source, ships with the component's chunk; another language is a chunk of its own, loaded when the tool
 * is shown in it (@workspace/i18n). The language is the host's (D55, `ToolHost.locale`): the tool's root puts it into
 * the context and the components read `useText(WORDS)`; a host that hands none gets English, so the tool works anywhere.
 *
 * The logic does not translate: a command refused comes with a reason (`curlReasonWords`), a warning of the command's
 * own reading as data (`warningWords`), worded here. The code itself, the names of the clients (`JavaScript (fetch)`,
 * `Python (requests)`, `HTTPie`), the options of curl and the sentences the clients' writers give about their own API
 * stay as they are. The catalogue's `definition` and `history` groups are the words of the definition (title, summary,
 * the history declaration) for a host that lists the tool in another language; the definition itself stays English
 * data.
 */
import en from '../locales/en.json';
import { defineArea } from '@workspace/i18n/text';
import { wordsOf } from '@workspace/i18n/words';
import type { Message } from '@workspace/i18n/text';
import type { CurlReason, Warning } from '@workspace/tool-logic-curl-to-code';

const area = defineArea('tool-curl-to-code', en, code => import(`../locales/${code}.json`));

export const WORDS = wordsOf(area, {
  status: {
    error: (m: Message, line: number, column: number, message: string) =>
      m({ line: String(line), column: String(column), message }),
    writerNotLoaded: (m: Message, target: string, detail: string) => m({ target, detail }),
    convertStopped: (m: Message, detail: string) => m({ detail }),
    tooLarge: (m: Message, max: number) => m({ max }),
  },
  hint: { line: (m: Message, kept: string) => m({ kept }) },
  errors: { needsValue: (m: Message, option: string) => m({ option }) },
  warnings: {
    restIgnored: (m: Message, rest: string) => m({ rest }),
    headerFile: (m: Message, text: string) => m({ text }),
    notAHeader: (m: Message, text: string) => m({ text }),
    headerRemoves: (m: Message, name: string) => m({ name }),
    urlencodeFile: (m: Message, value: string) => m({ value }),
    formNoEquals: (m: Message, text: string) => m({ text }),
    formFileField: (m: Message, text: string) => m({ text }),
    formParams: (m: Message, name: string) => m({ name }),
    formEmptyFile: (m: Message, name: string, value: string) => m({ name, value }),
    notTranslated: (m: Message, option: string) => m({ option }),
    noPassword: (m: Message, option: string) => m({ option }),
    cookieFile: (m: Message, option: string, value: string) => m({ option, value }),
    maxTime: (m: Message, value: string) => m({ value }),
    unknownOption: (m: Message, option: string) => m({ option }),
    manyUrls: (m: Message, count: number) => m({ count: String(count) }),
    bodyFileLeftOut: (m: Message, option: string, shown: string) => m({ option, shown }),
    uploadFileLeftOut: (m: Message, path: string) => m({ path }),
    headerOverridden: (m: Message, option: string, name: string) => m({ option, name }),
    headerOverriddenAn: (m: Message, option: string, name: string) => m({ option, name }),
    userOverridden: (m: Message, option: string) => m({ option }),
  },
  restore: { opened: (m: Message, label: string) => m({ label }) },
});

/** The tool's words in one language. */
export type CurlText = ReturnType<typeof WORDS.in>;

/** Why a command was refused (§5), in the tool's language. */
export const curlReasonWords = (TEXT: CurlText, reason: CurlReason): string => {
  const e = TEXT.errors;
  switch (reason.code) {
    case 'unterminated-single':
      return e.unterminatedSingle;
    case 'unterminated-ansi':
      return e.unterminatedAnsi;
    case 'unterminated-double':
      return e.unterminatedDouble;
    case 'not-curl':
      return e.notCurl;
    case 'needs-value':
      return e.needsValue(reason.option);
    case 'no-url':
      return e.noUrl;
  }
};

/** A warning under the code, in the tool's language; the writers' own sentences come as they are (English). */
export const warningWords = (TEXT: CurlText, warning: Warning): string => {
  const w = TEXT.warnings;
  switch (warning.code) {
    case 'text':
      return warning.text;
    case 'shell-variables':
      return w.shellVariables;
    case 'rest-ignored':
      return w.restIgnored(warning.rest);
    case 'header-file':
      return w.headerFile(warning.text);
    case 'not-a-header':
      return w.notAHeader(warning.text);
    case 'header-removes':
      return w.headerRemoves(warning.name);
    case 'urlencode-file':
      return w.urlencodeFile(warning.value);
    case 'form-no-equals':
      return w.formNoEquals(warning.text);
    case 'form-file-field':
      return w.formFileField(warning.text);
    case 'form-params':
      return w.formParams(warning.name);
    case 'form-empty-file':
      return w.formEmptyFile(warning.name, warning.value);
    case 'not-translated':
      return w.notTranslated(warning.option);
    case 'no-password':
      return w.noPassword(warning.option);
    case 'cookie-file':
      return w.cookieFile(warning.option, warning.value);
    case 'max-time':
      return w.maxTime(warning.value);
    case 'unknown-option':
      return w.unknownOption(warning.option);
    case 'many-urls':
      return w.manyUrls(warning.count);
    case 'body-file-left-out':
      return w.bodyFileLeftOut(warning.option, warning.shown);
    case 'form-and-data':
      return w.formAndData;
    case 'upload-file-left-out':
      return w.uploadFileLeftOut(warning.path);
    case 'header-overridden':
      return warning.name === 'Authorization'
        ? w.headerOverriddenAn(warning.option, warning.name)
        : w.headerOverridden(warning.option, warning.name);
    case 'content-type-left-out':
      return w.contentTypeLeftOut;
    case 'user-overridden':
      return w.userOverridden(warning.option);
  }
};

/** The name of a group of clients in the select: the two that are words are the tool's, the others are names of languages. */
export const groupWords = (TEXT: CurlText, label: string): string =>
  label === 'Command line' ? TEXT.groups.commandLine : label === 'Other languages' ? TEXT.groups.otherLanguages : label;
