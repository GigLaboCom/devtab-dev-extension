/**
 * The composition root of the way towards buying Pro — seam `Purchase` (./purchase.ts): the one method a Pro notice's
 * action calls. Today Settings → Plan where the build follows a licence, nowhere elsewhere (./toPlan.ts); the other is
 * nowhere in any build (./nowhere.ts). A later purchase flow is another implementation named here; the notices do not
 * change. A build of another one without editing this file: DEVTAB_VARIANT=purchase:<variant> (extension/vite.config.ts).
 */
export { toPlan as purchase } from './toPlan';
