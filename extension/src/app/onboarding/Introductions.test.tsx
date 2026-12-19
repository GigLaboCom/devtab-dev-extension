import { companionOnboarding, closeCompanionOnboarding } from './companion/open';
import { ONBOARDING_ENTRIES } from './entries';
import { Introductions } from './Introductions';
import { ONBOARDING_TEXT } from './text';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
  closeCompanionOnboarding();
});

describe('Introductions (Settings → About)', () => {
  it('finds every onboarding’s entry by itself, the companion’s first', () => {
    expect(ONBOARDING_ENTRIES[0]?.id).toBe('companion');
    expect(new Set(ONBOARDING_ENTRIES.map(e => e.id)).size).toBe(ONBOARDING_ENTRIES.length);
  });

  it('shows each one again where it belongs', () => {
    const replay = vi.fn();
    render(
      <Introductions entries={[...ONBOARDING_ENTRIES, { id: 'other', order: 9, title: () => 'Other', replay }]} />,
    );
    const row = screen.getByText('Other').closest('[data-introduction]') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: ONBOARDING_TEXT.replay }));
    expect(replay).toHaveBeenCalledOnce();

    const companion = screen.getByText(ONBOARDING_TEXT.companion.name).closest('[data-introduction]') as HTMLElement;
    fireEvent.click(within(companion).getByRole('button', { name: ONBOARDING_TEXT.replay }));
    expect(companionOnboarding()).toMatchObject({ purpose: 'settings' });
  });

  it('is absent with no onboarding', () => {
    const { container } = render(<Introductions entries={[]} />);
    expect(container.innerHTML).toBe('');
  });
});
