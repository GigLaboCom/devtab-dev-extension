/**
 * What «Set up the companion» and «Connect the companion» open in Firefox while the companion does not know Firefox
 * (./CompanionOnboarding.tsx, extension/build/firefox.ts): one card that says so, and what works without it. It keeps no
 * record of having been shown, so the real onboarding is still new to the person when it comes.
 */
import { FIREFOX_COMPANION_TEXT as TEXT } from './firefoxText';
import { Button } from '@workspace/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@workspace/ui/dialog';
import type { CompanionOnboardingProps } from './CompanionOnboarding';
import type { ReactElement } from 'react';

export const CompanionOnboarding = ({ onClose }: Pick<CompanionOnboardingProps, 'onClose'>): ReactElement => (
  <Dialog open onOpenChange={open => !open && onClose()}>
    <DialogContent data-companion-firefox="">
      <DialogHeader>
        <DialogTitle>{TEXT.title}</DialogTitle>
        <DialogDescription>{TEXT.body}</DialogDescription>
        <p className="cn-dialog-description">{TEXT.without}</p>
      </DialogHeader>
      <DialogFooter>
        <Button onClick={onClose}>{TEXT.close}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

export default CompanionOnboarding;
