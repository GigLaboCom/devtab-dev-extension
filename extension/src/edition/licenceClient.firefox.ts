/**
 * The page's side of the licence messages in Firefox (./licenceClient.ts, extension/build/firefox.ts): activating asks
 * first — in one prompt of Firefox, from the person's click — for the licence server's address and for sending it the
 * key («authentication information», the manifest's optional data collection). An extension's pages have another origin
 * in every installation of Firefox, which the server cannot have in its list, so without the permission the browser
 * keeps the server's answer from the extension. Refused, nothing is sent.
 */
import { licenceClient as client } from './licenceClient';
import type { LicenceControls } from './licenceClient';

export type { LicenceControls } from './licenceClient';

/** What is asked for: Firefox's `data_collection` is not in Chrome's typings. */
type Wanted = chrome.permissions.Permissions & { data_collection?: string[] };

/** Whether the licence server may be talked to: asks when it may not yet. Call it inside the click, before any `await`. */
const allowed = (): Promise<boolean> => {
  const origins = chrome.runtime.getManifest().optional_host_permissions ?? [];
  if (origins.length === 0) return Promise.resolve(true);
  const wanted: Wanted = { origins, data_collection: ['authenticationInfo'] };
  // Held already: Firefox answers true and shows nothing.
  return chrome.permissions.request(wanted).catch(() => false);
};

export const licenceClient = (
  runtime: Pick<typeof chrome.runtime, 'sendMessage'>,
  host: string | undefined,
): LicenceControls => {
  const controls = client(runtime, host);
  return {
    ...controls,
    activate: async key => ((await allowed()) ? controls.activate(key) : { ok: false, error: 'unavailable' }),
  };
};
