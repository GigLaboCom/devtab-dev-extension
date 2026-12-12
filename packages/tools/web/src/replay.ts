/**
 * A worked example, made again in the live tool the way the extension's tour made it (live.tsx, `steps`): the page
 * names the steps of the tour from the tool's defaults up to the example — a paste into a field, typing, a press of a
 * control — and they are taken here, in the tool's frame, as the tour runner takes them in the extension
 * (scripts/e2e-tours.mjs: Playwright's `fill`, `pressSequentially`, `click`). The tool is the extension's own component
 * and gets nothing but what a person would do; it never learns that the text came from the page.
 *
 * Why not the tool's `input` (ToolProps): that is the start page's hand-over — text the host recognised as the tool's,
 * which may open the tool in another mode (Base64 in Decode) or put it in another field. A page's example was made from
 * the tool's defaults instead, and may need more than one field or a step before the paste (Regular Expressions: the
 * text, the pattern, Replace, then the replacement).
 *
 * A place is found as the runner finds it: `doc` — the element marked `data-doc`; `name` — the one element of that
 * accessible name (a field's label, aria-label or aria-labelledby; a button's text), of `role` when given, else of one
 * of the roles the runner tries. A place that does not come within WAIT_MS stops the replay (`ReplayError`): what was
 * done stays, the tool goes on working.
 */

/** A place in the tool, as the page names it (the site's src/lib/tools/live.ts, LiveTarget). */
export type LiveTarget =
  | { readonly doc: string; readonly in?: LiveTarget }
  | { readonly name: string; readonly role?: string; readonly in?: LiveTarget };

/** One step of the way the example was made. */
export interface LiveStep {
  readonly do: 'paste' | 'type' | 'clear' | 'click';
  readonly at: LiveTarget;
  readonly text?: string;
}

/** How long a place may take to come (a result drawn by a worker, a field shown by an earlier step). */
const WAIT_MS = 5000;
const TURN_MS = 25;

/** The roles the tour runner tries for a name without a role (scripts/e2e-tours.mjs, ROLES). */
const ROLES = new Set([
  'button',
  'checkbox',
  'radio',
  'combobox',
  'option',
  'textbox',
  'tab',
  'switch',
  'link',
  'slider',
  'spinbutton',
]);
/** Roles whose name is their content. */
const NAMED_BY_CONTENT = new Set([
  'button',
  'checkbox',
  'radio',
  'option',
  'tab',
  'switch',
  'link',
  'menuitem',
  'menuitemradio',
  'menuitemcheckbox',
  'treeitem',
]);

export class ReplayError extends Error {}

const normalize = (text: string | null | undefined) => (text ?? '').replace(/\s+/g, ' ').trim();

const INPUT_ROLES: Readonly<Record<string, string>> = {
  '': 'textbox',
  text: 'textbox',
  email: 'textbox',
  tel: 'textbox',
  url: 'textbox',
  search: 'searchbox',
  number: 'spinbutton',
  checkbox: 'checkbox',
  radio: 'radio',
  range: 'slider',
  button: 'button',
  submit: 'button',
  reset: 'button',
};

/** The element's role: its `role`, else the one HTML gives it. */
const roleOf = (el: Element): string | undefined => {
  const own = el.getAttribute('role')?.trim().split(/\s+/)[0];
  if (own) return own;
  const tag = el.tagName.toLowerCase();
  if (tag === 'textarea') return 'textbox';
  if (tag === 'input') return INPUT_ROLES[(el.getAttribute('type') ?? '').toLowerCase()];
  if (tag === 'button') return 'button';
  if (tag === 'select') return (el as HTMLSelectElement).multiple ? 'listbox' : 'combobox';
  if (tag === 'a' && el.hasAttribute('href')) return 'link';
  if (tag === 'section' && (el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby'))) return 'region';
  return undefined;
};

/** What labels the element (aria-labelledby, aria-label, its <label>s), as getByLabel reads it; undefined: nothing. */
const labelOf = (el: Element): string | undefined => {
  const by = el.getAttribute('aria-labelledby');
  if (by) {
    const doc = el.ownerDocument;
    return normalize(
      by
        .split(/\s+/)
        .map(id => doc.getElementById(id)?.textContent ?? '')
        .join(' '),
    );
  }
  const aria = el.getAttribute('aria-label');
  if (aria !== null) return normalize(aria);
  const labels = (el as HTMLInputElement).labels;
  if (labels && labels.length > 0) return normalize([...labels].map(label => label.textContent ?? '').join(' '));
  return undefined;
};

/** The element's accessible name, near enough for the tours' places. */
const nameOf = (el: Element, role: string | undefined): string => {
  const label = labelOf(el);
  if (label !== undefined) return label;
  if (role && NAMED_BY_CONTENT.has(role)) return normalize(el.textContent);
  return normalize(el.getAttribute('title'));
};

/**
 * Is the element shown in the tool — judged up to `scope`, the tool's frame, and no further: the page keeps the frame
 * hidden until the example is made, so the page's own hiding does not count.
 */
const shown = (el: Element, scope: Element): boolean => {
  for (let at: Element | null = el; at && at !== scope; at = at.parentElement) {
    if (at.hasAttribute('hidden') || at.getAttribute('aria-hidden') === 'true' || at.hasAttribute('inert'))
      return false;
    const style = getComputedStyle(at);
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
  }
  return true;
};

/** Every element in `scope` at `at` (none, one or several). */
const findAll = (scope: Element, at: LiveTarget): Element[] => {
  const scopes = at.in ? findAll(scope, at.in) : [scope];
  const found = new Set<Element>();
  for (const root of scopes) {
    if ('doc' in at) {
      for (const el of root.querySelectorAll(`[data-doc="${CSS.escape(at.doc)}"]`)) if (shown(el, scope)) found.add(el);
      continue;
    }
    // Spaces as the names read them: a French name has narrow no-break spaces («Maintenant : Début»).
    const wanted = normalize(at.name);
    for (const el of root.querySelectorAll('*')) {
      const role = roleOf(el);
      if (at.role ? role !== at.role : !(role !== undefined && ROLES.has(role)) && labelOf(el) === undefined) continue;
      if (nameOf(el, role) === wanted && shown(el, scope)) found.add(el);
    }
  }
  return [...found];
};

const describe = (at: LiveTarget) => JSON.stringify(at);
const pause = (ms: number) => new Promise(done => setTimeout(done, ms));

/** The one element at `at`, once it is there. */
const find = async (scope: Element, at: LiveTarget): Promise<Element> => {
  let found: Element[] = [];
  for (let waited = 0; waited <= WAIT_MS; waited += TURN_MS) {
    found = findAll(scope, at);
    if (found.length === 1) return found[0]!;
    await pause(TURN_MS);
  }
  throw new ReplayError(`${describe(at)}: ${found.length} elements`);
};

/** The field a value goes into: the element itself, or the one field inside it (a `data-doc` pane). */
const fieldOf = (el: Element): HTMLInputElement | HTMLTextAreaElement => {
  const field = el.matches('input, textarea') ? el : el.querySelector('textarea, input');
  if (!field) throw new ReplayError(`no field at ${el.tagName.toLowerCase()}`);
  return field as HTMLInputElement | HTMLTextAreaElement;
};

/** Sets a field's value as typing does, so the tool's own change handler takes it (React reads the input event). */
const fill = (field: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  field.focus();
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set;
  if (setter) setter.call(field, value);
  else field.value = value;
  field.dispatchEvent(new Event('input', { bubbles: true }));
};

/** A press with the main button, as a mouse makes it: some controls act on the press (tabs), most on the click. */
const press = (el: Element) => {
  const at = { bubbles: true, cancelable: true, composed: true, button: 0, buttons: 1 };
  const pointer = typeof PointerEvent === 'function';
  if (pointer) el.dispatchEvent(new PointerEvent('pointerdown', { ...at, pointerType: 'mouse', isPrimary: true }));
  el.dispatchEvent(new MouseEvent('mousedown', at));
  if (el instanceof HTMLElement) el.focus();
  if (pointer)
    el.dispatchEvent(new PointerEvent('pointerup', { ...at, buttons: 0, pointerType: 'mouse', isPrimary: true }));
  el.dispatchEvent(new MouseEvent('mouseup', { ...at, buttons: 0 }));
  el.dispatchEvent(new MouseEvent('click', { ...at, buttons: 0 }));
};

/** Takes the steps in `scope`, one after another, each once the tool has drawn what the one before it changed. */
export const replay = async (scope: Element, steps: readonly LiveStep[]): Promise<void> => {
  for (const step of steps) {
    const el = await find(scope, step.at);
    if (step.do === 'click') press(el);
    else {
      const field = fieldOf(el);
      if (step.do === 'clear') fill(field, '');
      else if (step.do === 'paste') fill(field, step.text ?? '');
      else fill(field, field.value + (step.text ?? ''));
    }
    // The tool draws the change (React commits after the event) before the next step looks for its place.
    await pause(0);
  }
};
