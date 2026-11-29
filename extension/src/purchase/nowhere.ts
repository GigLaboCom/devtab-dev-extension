/**
 * `Purchase`: nowhere, in any build — a notice says what is part of Pro and offers no action. The stand-in where a page
 * is drawn without the shell's composition root (a test, a page given no environment), and a build's choice when the
 * action should not exist (DEVTAB_VARIANT=purchase:nowhere).
 */
import type { Purchase, PurchaseFactory } from './purchase';

const NOWHERE: Purchase = { id: 'nowhere', leads: false, toPurchase: () => 'nowhere' };

export const nowhere: PurchaseFactory = Object.assign((): Purchase => NOWHERE, { id: 'nowhere' as const });
