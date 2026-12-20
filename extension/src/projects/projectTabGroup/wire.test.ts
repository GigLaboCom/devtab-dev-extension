/**
 * The messages of a project's tab group (./wire.ts): which requests the service worker takes, and from whom.
 */
import {
  isProjectTabGroupAdoptAnswer,
  isProjectTabGroupAnswer,
  isProjectTabGroupMenuAnswer,
  isProjectTabGroupMessage,
  isProjectTabGroupRequest,
  projectTabGroupSender,
} from './wire';
import { describe, expect, it } from 'vitest';

const P = 'p_abcdefgh23';
const ID = 'abcdefghijklmnopabcdefghijklmnop';
const runtime = { id: ID, getURL: (path: string) => `chrome-extension://${ID}/${path}` };
const POPUP = 'src/popup/index.html';

describe('the messages of a project’s tab group', () => {
  it('a request of another shape, a bad tab id or a bad project id is not ours or is refused', () => {
    const good = [
      { type: 'projectTabGroup/menu', v: 1, tabId: 3 },
      { type: 'projectTabGroup/add', v: 1, tabId: 3, project: P },
      { type: 'projectTabGroup/remove', v: 1, tabId: 0 },
      { type: 'projectTabGroup/place', v: 1, tabId: 3, project: P, page: null },
      { type: 'projectTabGroup/place', v: 1, tabId: 3, project: P, page: 7 },
      { type: 'projectTabGroup/adopt', v: 1, groupId: 12, project: P },
      { type: 'projectTabGroup/adopt', v: 1, groupId: 0, project: 'e_k3m9qa2x7d', take: true },
      // project-parts §4.12: two projects, no tab.
      { type: 'projectTabGroup/merge', v: 1, from: P, into: 'e_k3m9qa2x7d' },
    ];
    for (const message of good) expect(isProjectTabGroupRequest(message)).toBe(true);
    for (const merge of [
      { type: 'projectTabGroup/merge', v: 1, from: P, into: P },
      { type: 'projectTabGroup/merge', v: 2, from: P, into: 'e_k3m9qa2x7d' },
      { type: 'projectTabGroup/merge', v: 1, from: P },
      { type: 'projectTabGroup/merge', v: 1, from: '../x', into: P },
    ])
      expect(isProjectTabGroupRequest(merge)).toBe(false);
    const refused = [
      { type: 'projectTabGroup/menu', v: 2, tabId: 3 },
      { type: 'projectTabGroup/menu', v: 1, tabId: -1 },
      { type: 'projectTabGroup/menu', v: 1, tabId: 1.5 },
      { type: 'projectTabGroup/menu', v: 1, tabId: '3' },
      { type: 'projectTabGroup/add', v: 1, tabId: 3, project: 'P_ABC' },
      { type: 'projectTabGroup/add', v: 1, tabId: 3 },
      { type: 'projectTabGroup/place', v: 1, tabId: 3, project: P },
      { type: 'projectTabGroup/place', v: 1, tabId: 3, project: P, page: -2 },
      { type: 'projectTabGroup/adopt', v: 1, groupId: -1, project: P },
      { type: 'projectTabGroup/adopt', v: 1, groupId: 12 },
      { type: 'projectTabGroup/adopt', v: 1, groupId: 12, project: P, take: false },
      { type: 'projectTabGroup/adopt', v: 1, groupId: 12, project: P, take: 'yes' },
      { type: 'projectTabGroup/adopt', v: 2, groupId: 12, project: P },
    ];
    for (const message of refused) {
      expect(isProjectTabGroupMessage(message)).toBe(true);
      expect(isProjectTabGroupRequest(message)).toBe(false);
    }
    for (const other of [null, 'projectTabGroup/menu', [], { type: 'terminal-attention/query' }, { type: 'x', v: 1 }]) {
      expect(isProjectTabGroupMessage(other)).toBe(false);
      expect(isProjectTabGroupRequest(other)).toBe(false);
    }
  });

  it('only our main page and our toolbar menu are heard; the editor page, the terminal page, a website, another extension are not', () => {
    const from = (url: string, id = ID) => ({ id, url }) as chrome.runtime.MessageSender;
    expect(projectTabGroupSender(from(runtime.getURL('src/app/index.html#/projects/p_abc')), runtime, POPUP)).toBe(
      true,
    );
    expect(projectTabGroupSender(from(runtime.getURL('src/app/index.html?bare#/settings')), runtime, POPUP)).toBe(true);
    expect(projectTabGroupSender(from(runtime.getURL(POPUP)), runtime, POPUP)).toBe(true);
    // A build whose button has no menu: no menu is heard.
    expect(projectTabGroupSender(from(runtime.getURL(POPUP)), runtime)).toBe(false);
    for (const url of [
      runtime.getURL('src/viewer/index.html'),
      runtime.getURL('src/terminal/index.html'),
      'https://example.com/src/app/index.html',
    ])
      expect(projectTabGroupSender(from(url), runtime, POPUP)).toBe(false);
    expect(projectTabGroupSender(from(runtime.getURL('src/app/index.html'), 'another'), runtime, POPUP)).toBe(false);
    expect(projectTabGroupSender({ id: ID } as chrome.runtime.MessageSender, runtime, POPUP)).toBe(false);
  });

  it('an e_ id is a project’s id here too', () => {
    // A project made in the extension (project-entity): its group is asked for and answered as any project's.
    const E = 'e_k3m9qa2x7d';
    expect(isProjectTabGroupRequest({ type: 'projectTabGroup/add', v: 1, tabId: 3, project: E })).toBe(true);
    expect(isProjectTabGroupRequest({ type: 'projectTabGroup/place', v: 1, tabId: 3, project: E, page: 7 })).toBe(true);
    expect(isProjectTabGroupRequest({ type: 'projectTabGroup/add', v: 1, tabId: 3, project: 'x_k3m9qa2x7d' })).toBe(
      false,
    );
    expect(
      isProjectTabGroupMenuAnswer({
        v: 1,
        on: true,
        ownProject: false,
        current: null,
        projects: [{ id: E, name: 'Docs', icon: '/project-marks/cyan/0044.svg' }],
      }),
    ).toBe(true);
  });

  it('the menu reads only the answers of its shape', () => {
    expect(isProjectTabGroupMenuAnswer({ v: 1, on: false })).toBe(true);
    expect(
      isProjectTabGroupMenuAnswer({
        v: 1,
        on: true,
        ownProject: false,
        current: null,
        projects: [{ id: P, name: 'repo', icon: '/project-marks/blue/0052.svg' }],
      }),
    ).toBe(true);
    expect(isProjectTabGroupMenuAnswer({ v: 1, on: true, ownProject: false, current: null })).toBe(false);
    expect(
      isProjectTabGroupMenuAnswer({ v: 1, on: true, ownProject: false, current: null, projects: [{ id: 1 }] }),
    ).toBe(false);
    expect(isProjectTabGroupMenuAnswer(undefined)).toBe(false);
    expect(isProjectTabGroupAnswer({ v: 1, did: 'grouped' })).toBe(true);
    expect(isProjectTabGroupAnswer({ v: 1, did: 'maybe' })).toBe(false);
    for (const did of ['adopted', 'off', 'gone', 'taken', 'failed', 'refused'])
      expect(isProjectTabGroupAdoptAnswer({ v: 1, did })).toBe(true);
    expect(isProjectTabGroupAdoptAnswer({ v: 1, did: 'grouped' })).toBe(false);
  });
});
