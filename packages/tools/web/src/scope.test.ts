/**
 * The scoping of the live tools' stylesheet (scope.mjs): every rule stays inside the frame, the frame wears the theme,
 * only the default themes stay, and the page's faces show through.
 */
import { scopeCss } from '../scope.mjs';
import { describe, expect, it } from 'vitest';

const scoped = (css: string) => scopeCss(css).css;

describe('scopeCss', () => {
  it('puts every rule inside the frame, and the selectors inside :is() or :not() stay relative to it', () => {
    expect(scoped('.flex{display:flex} button{cursor:pointer} .a:not(.b){color:red} *,::before{margin:0}')).toBe(
      '.dt-live .flex{display:flex}.dt-live button{cursor:pointer}.dt-live .a:not(.b){color:red}.dt-live *,.dt-live :before{margin:0}',
    );
  });

  it('makes the page of the extension the frame: :root, :host, html and body', () => {
    expect(scoped(':root,:host{--spacing:.25rem} html{line-height:1.5} body{margin:0}')).toBe(
      '.dt-live,.dt-live{--spacing:.25rem}.dt-live{margin:0;line-height:1.5}',
    );
  });

  it('lets the frame wear a theme and a mode itself, keeps the default themes and drops the others', () => {
    expect(
      scoped(
        '[data-theme="default-light"]{--background:#fff}[data-theme="tokyo-night"]{--background:#000}[data-mode="dark"] .x{color:red}',
      ),
    ).toBe('.dt-live[data-theme=default-light]{--background:#fff}.dt-live[data-mode=dark] .x{color:red}');
  });

  it('lets the frame wear the visitor’s code font: its ligatures switch on the frame itself', () => {
    expect(scoped(":root[data-code-ligatures='on']{--font-mono--font-feature-settings:normal}code{color:red}")).toBe(
      '.dt-live[data-code-ligatures=on]{--font-mono--font-feature-settings:normal}.dt-live code{color:red}',
    );
  });

  it('leaves the frame’s own rules as they are', () => {
    expect(scoped('.dt-live{padding:1rem}.dt-live .y{color:red}')).toBe('.dt-live{padding:1rem}.dt-live .y{color:red}');
  });

  it('names no face: no @font-face, no --font-sans or --font-mono, so the page’s own show through', () => {
    expect(
      scoped(
        "@font-face{font-family:Plex;src:url(a.woff2)}:root{--font-sans:'Plex',sans-serif;--font-mono:mono;--text-sm:.875rem}",
      ),
    ).toBe('.dt-live{--text-sm:.875rem}');
  });

  it('keeps the layers, the queries and @property as they are', () => {
    expect(
      scoped('@layer utilities{@media (width<40rem){.g{display:grid}}}@property --tw-x{syntax:"*";inherits:false}'),
    ).toBe(
      '@layer utilities{@media (width<40rem){.dt-live .g{display:grid}}}@property --tw-x{syntax:"*";inherits:false}',
    );
  });
});
