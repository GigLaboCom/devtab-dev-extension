/** Site icons: Chrome's icon of each site on the tiles instead of a letter (option, optional `favicon`). */
import { START_TEXT } from '../text';
import type { OptionPart } from '../part';

export const siteIconsPart: OptionPart = {
  id: 'siteIcons',
  kind: 'option',
  get title() {
    return START_TEXT.parts.siteIcons.title;
  },
  get description() {
    return START_TEXT.parts.siteIcons.description;
  },
  defaultOn: false,
  permissions: [
    {
      name: 'favicon',
      optional: true,
      reason: "site icons on the tiles, from Chrome's icon cache (chrome-extension://<id>/_favicon/)",
      warning: 'Read the icons of the websites you visit',
    },
  ],
  prompt: 'Read the icons of the websites you visit',
  get privacy() {
    return START_TEXT.parts.siteIcons.privacy;
  },
  loadAt: 'start',
  provides: ['siteIcons'],
  load: () => import('./siteIcons.run'),
};
