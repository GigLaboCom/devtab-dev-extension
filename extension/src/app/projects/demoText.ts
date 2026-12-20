/**
 * The demo's notice (§8.1: «demo with the strip "This is an example"»; ./DemoNotice.tsx): the area `projectsDemo`
 * (src/i18n/locales/<code>/projectsDemo.json, English the source), apart from the section's `TEXT`. Only the demo's
 * stand-in imports it (src/projects/withDemo.ts), so a build without the demo carries none of these words
 * (scripts/validate-build.sh, Check 19, reads `DEMO_TEXT.notice` through scripts/demo-config.mjs). Its card in the
 * Projects introduction (`introduction`, onboarding-projects) is the stand-in's too.
 */
import en from '../../i18n/locales/en/projectsDemo.json';
import { defineArea, textOf } from '../../i18n/text';
import type { Message } from '../../i18n/text';

const area = defineArea('projectsDemo', en, code => import(`../../i18n/locales/${code}/projectsDemo.json`));

export const DEMO_TEXT = textOf(area, {
  /** «Reset the examples», above the list, …: the button's name as the notice says it. */
  introduction: { reset: (m: Message, reset: string) => m({ reset }) },
});
