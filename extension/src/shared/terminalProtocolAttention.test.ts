/** Step 25's messages between the main page and the terminal page: `terminal/shown`, and the count of `terminal/attention`. */
import { isFromTerminal, isToTerminal, TERMINAL_NAVIGABLE } from './terminalProtocol';
import { describe, expect, it } from 'vitest';

describe('the terminal’s protocol, step 25', () => {
  it('takes `terminal/shown` with a boolean only', () => {
    expect(isToTerminal({ type: 'terminal/shown', shown: false })).toBe(true);
    expect(isToTerminal({ type: 'terminal/shown', shown: 'no' })).toBe(false);
    expect(isToTerminal({ type: 'terminal/shown' })).toBe(false);
  });

  it('takes `terminal/attention` without a count (step 13) or with a whole count from 0', () => {
    expect(isFromTerminal({ type: 'terminal/attention', on: true })).toBe(true);
    expect(isFromTerminal({ type: 'terminal/attention', on: true, count: 3 })).toBe(true);
    expect(isFromTerminal({ type: 'terminal/attention', on: false, count: 0 })).toBe(true);
    expect(isFromTerminal({ type: 'terminal/attention', on: true, count: -1 })).toBe(false);
    expect(isFromTerminal({ type: 'terminal/attention', on: true, count: 1.5 })).toBe(false);
    expect(isFromTerminal({ type: 'terminal/attention', on: true, count: '2' })).toBe(false);
  });

  it('lets the terminal page lead back to itself (a notification’s «Go to terminal»)', () => {
    expect(TERMINAL_NAVIGABLE).toContain('#/terminal');
  });
});
