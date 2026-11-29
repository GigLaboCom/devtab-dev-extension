import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(cleanup);

const Three = ({ variant }: { variant?: 'default' | 'line' }) => {
  const [value, setValue] = useState('one');
  return (
    <Tabs value={value} onValueChange={setValue}>
      <TabsList aria-label="Parts" {...(variant && { variant })}>
        <TabsTrigger value="one">One</TabsTrigger>
        <TabsTrigger value="two">Two</TabsTrigger>
        <TabsTrigger value="three">Three</TabsTrigger>
      </TabsList>
      <TabsContent value="one">First panel</TabsContent>
      <TabsContent value="two">Second panel</TabsContent>
      <TabsContent value="three">Third panel</TabsContent>
    </Tabs>
  );
};

describe('Tabs', () => {
  it('a tablist of tabs, the chosen one’s panel labelled by its tab; the cn-tabs classes; the variant on the list', () => {
    render(<Three variant="line" />);
    const list = screen.getByRole('tablist', { name: 'Parts' });
    expect(list.classList.contains('cn-tabs-list')).toBe(true);
    expect(list.classList.contains('cn-tabs-list-variant-line')).toBe(true);
    expect(list.dataset.variant).toBe('line');
    const one = screen.getByRole('tab', { name: 'One' });
    expect(one.getAttribute('aria-selected')).toBe('true');
    expect(one.classList.contains('cn-tabs-trigger')).toBe(true);
    const panel = screen.getByRole('tabpanel');
    expect(panel.textContent).toBe('First panel');
    expect(panel.getAttribute('aria-labelledby')).toBe(one.id);
    expect(panel.classList.contains('cn-tabs-content')).toBe(true);
    // Only the chosen tab's panel is drawn.
    expect(screen.queryByText('Second panel')).toBeNull();
  });

  it('the arrows move to the next and the previous tab and choose it; Home and End to the first and the last', async () => {
    render(<Three />);
    const tab = (name: string) => screen.getByRole('tab', { name });
    // Radix moves the focus a moment after the key (a timer); the focus chooses the tab.
    const press = async (key: string, to: string) => {
      await act(async () => fireEvent.keyDown(document.activeElement!, { key }));
      await waitFor(() => expect(document.activeElement).toBe(tab(to)));
      expect(tab(to).getAttribute('aria-selected')).toBe('true');
    };
    act(() => tab('One').focus());
    await press('ArrowRight', 'Two');
    expect(screen.getByRole('tabpanel').textContent).toBe('Second panel');
    await press('End', 'Three');
    await press('ArrowRight', 'One');
    await press('ArrowLeft', 'Three');
    await press('Home', 'One');
  });
});
