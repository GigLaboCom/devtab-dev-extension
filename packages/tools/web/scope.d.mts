/** Types of scope.mjs (plain JavaScript, so that scripts/tool-web.mjs runs it in Node as it is). */
export declare const SCOPE: string;
export declare const KEEP_THEMES: readonly string[];
export declare const scopeCss: (
  css: string,
  filename?: string,
) => { css: string; warnings: readonly { message: string }[] };
