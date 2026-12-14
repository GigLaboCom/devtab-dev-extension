/**
 * A project's mark on the page (./ProjectMark.tsx): the square is the mark's file, hidden from assistive technology
 * next to the project's name.
 */
import { ProjectMarkChip } from './ProjectMark';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(() => {
  cleanup();
});

describe('a project’s mark on the page', () => {
  it('the chip is the mark’s file, hidden from assistive technology next to the name', () => {
    render(
      <p>
        <ProjectMarkChip mark={{ colour: 'yellow', letter: 'Ж' }} size="row" />
        repo
      </p>,
    );
    const chip = document.querySelector('img')!;
    expect(chip.getAttribute('src')).toBe('/project-marks/yellow/0416.svg');
    expect(chip.getAttribute('alt')).toBe('');
    expect(chip.getAttribute('aria-hidden')).toBe('true');
    expect(chip.className).toBe('kit-projects-project-mark');
    expect([chip.dataset.projectMarkColour, chip.dataset.projectMarkLetter, chip.dataset.size]).toEqual([
      'yellow',
      'Ж',
      'row',
    ]);
    // No size or style of its own: the stylesheet sizes it.
    expect(chip.getAttribute('width') ?? chip.getAttribute('height') ?? chip.getAttribute('style')).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('repo')).toBeTruthy();
  });
});
