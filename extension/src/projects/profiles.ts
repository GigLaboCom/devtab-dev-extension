/**
 * The browser profiles of one companion (its `profiles.json`): each has its own projects and scratches, and a page is
 * of one of them, by this installation's number (./companionInstall.ts). What the companion says of the page's own:
 * `welcome.profile` at the handshake —
 *
 *   chosen       this page's profile, with the name in effect
 *   choose       the number is new and other profiles exist: the person says which one this browser is
 *                (`profile.choose`), and until then nothing is listed — no list is asked for, none is taken as empty
 *   unavailable  the companion could not read which profile holds what: an error, never an empty list
 *   (absent)     the companion has no profiles, or the page named no number: everything is listed, as before them
 *
 * — then `profiles.changed`, with the page's own profile as it is now. The person's answer is `newProfile` or
 * `continueAs` here. Which browsers a profile is in (`browsers`) says a companion that keeps them, of each page that said
 * its own (`profile.setBrowser`, ./connection.ts); one before that says none, and the list is as it was. A value here
 * that cannot be read counts as `unavailable`: a list shown for a profile nobody named could be another's, or empty.
 */
import { knownBrowsers } from './pageBrowser';
import type { OwnProfile, ProfileProject, ProfileSummary, ProfilesList, WelcomeProfile } from './api/types.gen';
import type { PageBrowser } from './pageBrowser';
import type { ProfileName } from './profileName';

export type { OwnProfile, ProfileProject, ProfileSummary, ProfilesList, WelcomeProfile } from './api/types.gen';

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The page's own profile as the companion says it, or null when this is not one. */
export const ownProfileOf = (said: unknown): OwnProfile | null => {
  if (!isObject(said)) return null;
  const { id, name, named, namedMs } = said;
  if (typeof id !== 'string' || !id || typeof name !== 'string' || typeof named !== 'boolean') return null;
  return { id, name, named, namedMs: typeof namedMs === 'number' && Number.isFinite(namedMs) ? namedMs : 0 };
};

/** `welcome.profile` as it reads; undefined: not said. What cannot be read is `unavailable`. */
export const welcomeProfileOf = (said: unknown): WelcomeProfile | undefined => {
  if (said === undefined || said === null) return undefined;
  if (isObject(said)) {
    if (said.state === 'chosen') {
      const own = ownProfileOf(said);
      if (own) return { state: 'chosen', ...own };
    }
    if (said.state === 'choose')
      return { state: 'choose', profiles: Array.isArray(said.profiles) ? (said.profiles as never[]) : [] };
  }
  return { state: 'unavailable' };
};

/** The page's own profile in the data of a `profiles.changed`; null while it has none. */
export const changedProfileOf = (data: unknown): OwnProfile | null =>
  isObject(data) ? ownProfileOf(data.profile) : null;

/** What a page asks about profiles through: the connected client. */
export interface ProfileCaller {
  call(method: string, params: unknown): Promise<unknown>;
}

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';
const countOf = (value: unknown): number =>
  Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : 0;

const projectOf = (raw: unknown): ProfileProject[] =>
  isObject(raw) && isText(raw.id)
    ? [
        {
          id: raw.id,
          name: isText(raw.name) ? raw.name : raw.id,
          displayPath: isText(raw.displayPath) ? raw.displayPath : '',
        },
      ]
    : [];

const summaryOf = (raw: unknown): ProfileSummary[] => {
  if (!isObject(raw) || !isText(raw.id) || !isText(raw.name)) return [];
  const browsers = knownBrowsers(raw.browsers);
  return [
    {
      id: raw.id,
      name: raw.name,
      named: raw.named === true,
      namedMs: countOf(raw.namedMs),
      projects: Array.isArray(raw.projects) ? raw.projects.flatMap(projectOf) : [],
      scratches: countOf(raw.scratches),
      seenMs: countOf(raw.seenMs),
      ...(browsers.length > 0 && { browsers }),
    },
  ];
};

/** `profiles.list`: every profile of the companion and which one is the page's; rejects as the call does. */
export const readProfiles = async (caller: ProfileCaller): Promise<ProfilesList> => {
  const answer = await caller.call('profiles.list', {});
  if (!isObject(answer) || !Array.isArray(answer.profiles)) throw new Error('not an answer of profiles.list');
  return {
    ...(isText(answer.profile) && { profile: answer.profile }),
    profiles: answer.profiles.flatMap(summaryOf),
  };
};

/** The other profiles: all but the page's own. */
export const otherProfiles = (list: ProfilesList): ProfileSummary[] => list.profiles.filter(p => p.id !== list.profile);

/** The browsers a profile of the list is in; none: not known. */
export const browsersOf = (profile: ProfileSummary): readonly PageBrowser[] => profile.browsers ?? [];

/** «New profile»: empty, of this browser alone. Its name is the one kept here: the connection sends it at once. */
export const newProfile = async (caller: ProfileCaller): Promise<void> => {
  await caller.call('profile.choose', {});
};

/**
 * «Continue as»: this browser is that profile from now on, by its name. The name kept here goes first — of two the
 * later counts, and the connection would give it to the profile, in its own browser too. A companion that heard it in
 * this page's `hello` has given it by itself: the profile's name is given back. Not continued: the name here is as it was.
 */
export const continueAs = async (caller: ProfileCaller, kept: ProfileName, profile: ProfileSummary): Promise<void> => {
  const before = await kept.get();
  if (before) await kept.clear();
  try {
    const own = ownProfileOf(await caller.call('profile.choose', { profile: profile.id }));
    if (before && own?.name === before.name && own.name !== profile.name)
      await caller.call('profile.setName', { name: profile.name });
  } catch (error) {
    if (before && !(await kept.get())) await kept.set(before);
    throw error;
  }
};

/** A folder of other profiles, and whose it is. */
export interface KnownFolder extends ProfileProject {
  /** The profiles that have it, by name, in the companion's order. */
  profiles: string[];
}

/** The folders other profiles have and this one does not, each once, in the companion's order. */
export const foldersElsewhere = (list: ProfilesList): KnownFolder[] => {
  const own = new Set(list.profiles.find(p => p.id === list.profile)?.projects.map(p => p.id));
  const found = new Map<string, KnownFolder>();
  for (const profile of otherProfiles(list))
    for (const project of profile.projects) {
      if (own.has(project.id)) continue;
      const known = found.get(project.id);
      if (known) known.profiles.push(profile.name);
      else found.set(project.id, { ...project, profiles: [profile.name] });
    }
  return [...found.values()];
};
