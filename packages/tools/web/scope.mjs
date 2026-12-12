// Scopes the live tools' stylesheet (src/live.css, as Vite built it) to the tool's frame, `.dt-live`, so that it may be
// loaded on any page and styles nothing but a tool (scripts/tool-web.mjs runs it on the built file). Lightning CSS
// parses the file and every style rule's selectors are rewritten:
//
//   :root, :host, html, body           → .dt-live                    the extension's page is the frame here
//   [data-theme=x], [data-mode=y] …    → .dt-live[data-theme=x] …    the frame wears the theme (live.tsx sets both)
//   [data-code-ligatures=on] …         → .dt-live[data-code-…] …      and the visitor's code font (src/codeFont.ts)
//   .dt-live …                         → as it is                     the frame's own rules (live.css)
//   anything else                      → .dt-live <selector>          inside the frame, never outside
//
// The tokens a `:root` rule computes from a theme's (`--radius-2xl: calc(var(--radius-md) * 2.5)`) thus resolve on the
// same element that wears the theme, as they do on the extension's <html>.
//
// Also: only the themes of KEEP_THEMES stay (the frame wears the default light or dark one: 28 other themes would be
// dead weight); no @font-face, and no declaration of `--font-sans` or `--font-mono` — the page's own faces and its
// values of these two variables show through, so the tool reads as part of the page. @property, @keyframes and the
// layer statements stay as they are: they are global by nature and the same as Tailwind's on the page.
import { transform } from 'lightningcss';

export const SCOPE = 'dt-live';
export const KEEP_THEMES = ['default-light', 'default-dark'];
const PAGE_FACES = new Set(['--font-sans', '--font-mono']);
const ROOT_TYPES = new Set(['html', 'body']);
const ROOT_PSEUDO = new Set(['root', 'host']);
const FRAME_ATTRIBUTES = new Set(['data-theme', 'data-mode', 'data-code-font', 'data-code-ligatures']);

const scopeClass = { type: 'class', name: SCOPE };
const descendant = { type: 'combinator', value: 'descendant' };

/** The first compound of a selector: its components up to the first combinator. */
const firstCompound = selector => {
  const end = selector.findIndex(part => part.type === 'combinator');
  return end < 0 ? selector : selector.slice(0, end);
};

/** A theme other than the kept ones named by an attribute of the selector's first compound. */
const droppedTheme = selector =>
  firstCompound(selector).some(
    part =>
      part.type === 'attribute' &&
      part.name === 'data-theme' &&
      part.operation?.operator === 'equal' &&
      !KEEP_THEMES.includes(part.operation.value),
  );

const isRootPart = part =>
  (part.type === 'type' && ROOT_TYPES.has(part.name)) ||
  (part.type === 'pseudo-class' && ROOT_PSEUDO.has(part.kind)) ||
  (part.type === 'attribute' && FRAME_ATTRIBUTES.has(part.name));

/** One selector, scoped (see the head of this file). */
export const scopeSelector = selector => {
  if (selector.some(part => part.type === 'nesting')) return selector;
  const first = firstCompound(selector);
  if (first.some(part => part.type === 'class' && part.name === SCOPE)) return selector;
  if (first.length > 0 && first.every(isRootPart)) {
    const kept = first.filter(part => part.type === 'attribute');
    return [scopeClass, ...kept, ...selector.slice(first.length)];
  }
  return [scopeClass, descendant, ...selector];
};

/** The built stylesheet's text, scoped; `code` is what Lightning CSS printed (minified). */
export const scopeCss = (css, filename = 'live.css') => {
  const { code, warnings } = transform({
    filename,
    code: Buffer.from(css),
    minify: true,
    errorRecovery: true,
    visitor: {
      // A rule is dropped whole (a theme the frame never wears, a face); every other rule is left as it is here and
      // only its selectors are rewritten (the Selector visitor sees each selector of a rule's list, not the ones inside
      // :is() or :not(), which stay relative to it).
      Rule: {
        style: rule => (rule.value.selectors.every(droppedTheme) ? [] : undefined),
        'font-face': () => [],
      },
      Selector: scopeSelector,
      Declaration: {
        custom(property) {
          return PAGE_FACES.has(property.name) ? [] : undefined;
        },
      },
    },
  });
  return { css: code.toString(), warnings };
};
