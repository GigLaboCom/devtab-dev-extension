/**
 * How ready the terminal is for a first shell, from what the terminal page last said of the companion (`terminal/seen`,
 * src/terminal/sectionState.ts `lastSeenOf`): the terminal's introduction says it on its first card and decides its
 * last card's action by it.
 *
 *   checking       the page has said nothing yet
 *   no-companion   no companion connected (no permission, not installed, not running)
 *   old-companion  a companion without the terminal
 *   unsafe-peer    one that cannot tell the page is not sandboxed (`devtab doctor`)
 *   off            the terminal is off on this computer
 *   watch          it only watches sessions the person starts (typing is off)
 *   ready          allowed: the page opens shells
 */
import type { TerminalLastSeen } from '@src/shared/terminalProtocol';

export type TerminalReadiness =
  'checking' | 'no-companion' | 'old-companion' | 'unsafe-peer' | 'off' | 'watch' | 'ready';

export const terminalReadiness = (seen: TerminalLastSeen | null): TerminalReadiness => {
  if (seen === null) return 'checking';
  if (seen.offer === 'none') return 'no-companion';
  if (seen.offer === 'old-companion') return 'old-companion';
  switch (seen.position) {
    case null:
      return 'unsafe-peer';
    case 'off':
      return 'off';
    case 'watch':
      return 'watch';
    case 'allow':
      return 'ready';
  }
};

/**
 * Whether the companion's onboarding leads on from here («Set up the companion»): it connects the companion and allows
 * the terminal (`devtab terminal allow`). Not for an older companion (it needs an update) nor a peer it cannot tell
 * (`devtab doctor`).
 */
export const companionLeadsOn = (readiness: TerminalReadiness): boolean =>
  readiness === 'no-companion' || readiness === 'off' || readiness === 'watch';
