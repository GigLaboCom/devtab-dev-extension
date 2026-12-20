/** The onboardings' messages between the main page and the terminal page: `terminal/onboarding`, `terminal/focus` `open`. */
import { isFromTerminal, isToTerminal } from './terminalProtocol';
import { describe, expect, it } from 'vitest';

describe('the terminal’s protocol, the onboardings', () => {
  it('takes `terminal/onboarding` for the terminal’s introduction or the companion’s, nothing else', () => {
    expect(isFromTerminal({ type: 'terminal/onboarding', open: 'terminal' })).toBe(true);
    expect(isFromTerminal({ type: 'terminal/onboarding', open: 'companion' })).toBe(true);
    expect(isFromTerminal({ type: 'terminal/onboarding', open: 'projects' })).toBe(false);
    expect(isFromTerminal({ type: 'terminal/onboarding' })).toBe(false);
    expect(isToTerminal({ type: 'terminal/onboarding', open: 'terminal' })).toBe(false);
  });

  it('takes `terminal/focus` as before, or with `open: true` only', () => {
    expect(isToTerminal({ type: 'terminal/focus' })).toBe(true);
    expect(isToTerminal({ type: 'terminal/focus', open: true })).toBe(true);
    expect(isToTerminal({ type: 'terminal/focus', open: false })).toBe(false);
    expect(isToTerminal({ type: 'terminal/focus', open: 'yes' })).toBe(false);
  });
});
