import { Dialog, DialogContent, DialogTitle } from './dialog';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { PortalContainer } from './portal-container';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(cleanup);

describe('PortalContainer', () => {
  it('without one, a floating layer goes to the end of <body>, as Radix puts it', () => {
    render(
      <Popover open>
        <PopoverTrigger>Open</PopoverTrigger>
        <PopoverContent>Inside</PopoverContent>
      </Popover>,
    );
    expect(screen.getByText('Inside').closest('[data-layers]')).toBeNull();
    expect(document.body.contains(screen.getByText('Inside'))).toBe(true);
  });

  it('with one, the popover and the dialog go into the element the host hands', () => {
    const layers = document.createElement('div');
    layers.dataset.layers = '';
    document.body.append(layers);
    render(
      <PortalContainer container={layers}>
        <Popover open>
          <PopoverTrigger>Open</PopoverTrigger>
          <PopoverContent>Inside</PopoverContent>
        </Popover>
        <Dialog open>
          <DialogContent aria-describedby={undefined}>
            <DialogTitle>Named</DialogTitle>
          </DialogContent>
        </Dialog>
      </PortalContainer>,
    );
    expect(layers.contains(screen.getByText('Inside'))).toBe(true);
    expect(layers.contains(screen.getByText('Named'))).toBe(true);
    layers.remove();
  });
});
