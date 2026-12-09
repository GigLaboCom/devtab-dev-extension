/**
 * The demo's notice (§8.4, §8.5): what the page shows is an invented example, and what the companion would show
 * instead. The stand-in of the demo brings it (src/projects/withDemo.ts, seam `StandIn`); a build without the demo has
 * neither. Shown only while the demo's projects are (`demo`); the companion's states have the connection bar.
 */
import { DEMO_TEXT } from './demoText';
import { CompanionInstallLink } from '@src/shared/companionInstall';
import type { StandInNoticeProps } from '@src/projects/standIn';
import type { ReactElement } from 'react';

export type DemoNoticeProps = StandInNoticeProps;

export const DemoNotice = ({ demo, state }: DemoNoticeProps): ReactElement | null =>
  demo ? (
    <div className="kit-projects-demo" role="note" data-state={state}>
      <span className="kit-projects-demo-badge">{DEMO_TEXT.badge}</span>
      <p className="kit-projects-demo-text">
        {DEMO_TEXT.notice} {DEMO_TEXT.companion}{' '}
        <CompanionInstallLink label={DEMO_TEXT.installLink} windows={DEMO_TEXT.installWindows} />
      </p>
    </div>
  ) : null;
