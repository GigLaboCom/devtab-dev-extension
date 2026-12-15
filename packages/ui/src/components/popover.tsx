/**
 * shadcn/ui Popover, Radix base (shadcn-ui/ui e62c9435, apps/v4/registry/bases/radix/ui/popover.tsx); the look is
 * `cn-popover-*` in @workspace/dna/style-gpui.css (gpui-kit's Popover: padding 12, radius 6, no animation). Base edits
 * (theming-components.md §2.4): no animation classes — gpui-kit's popover has none; 6 px from the trigger, as the
 * kit's other floating parts. Radix moves the keyboard into the content when it opens, keeps Tab inside while it is
 * open in modal mode, closes on Escape or a press outside, and gives the focus back to the trigger.
 *
 * One edit of the kit's own: a press inside a frame of the page (an editor, a terminal — pages of their own in an
 * `<iframe>`) is a press outside that Radix never hears, and the keys pressed there never reach this page: a popover
 * left open over such a frame would not close, not even with Escape. So a popover whose state the page keeps (`open`
 * with `onOpenChange`) closes when a press puts the focus into a frame that is not inside it: the window says so with
 * `blur`, and the pointer went over that frame while the popover was open. A frame that takes the focus by itself (an
 * editor given the keyboard as it loads) leaves the popover open.
 */
import { usePortalContainer } from './portal-container';
import { cn } from '../lib/utils';
import { Popover as PopoverPrimitive } from 'radix-ui';
import { useEffect, useRef } from 'react';
import type { ComponentProps, ReactElement } from 'react';

export const Popover = (props: ComponentProps<typeof PopoverPrimitive.Root>): ReactElement => {
  const { open, onOpenChange } = props;
  const change = useRef(onOpenChange);
  change.current = onOpenChange;
  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    // What the pointer last went over on this page: a frame, once it moves into one.
    let over: EventTarget | null = null;
    const onOver = (event: PointerEvent): void => {
      over = event.target;
    };
    // The focus moves into the frame after the window's `blur`: looked at a turn later.
    let turn: ReturnType<typeof setTimeout> | undefined;
    const onBlur = (): void => {
      clearTimeout(turn);
      turn = setTimeout(() => {
        const active = document.activeElement;
        if (active instanceof HTMLIFrameElement && active === over && !active.closest('[data-slot="popover-content"]'))
          change.current?.(false);
      });
    };
    document.addEventListener('pointerover', onOver, true);
    window.addEventListener('blur', onBlur);
    return () => {
      clearTimeout(turn);
      document.removeEventListener('pointerover', onOver, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [open]);
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
};

export const PopoverTrigger = (props: ComponentProps<typeof PopoverPrimitive.Trigger>): ReactElement => (
  <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
);

/** Where the popover stands when no button opens it (a row of a table chosen with the keys). */
export const PopoverAnchor = (props: ComponentProps<typeof PopoverPrimitive.Anchor>): ReactElement => (
  <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />
);

export const PopoverContent = ({
  className,
  align = 'center',
  sideOffset = 6,
  ...props
}: ComponentProps<typeof PopoverPrimitive.Content>): ReactElement => (
  <PopoverPrimitive.Portal container={usePortalContainer()}>
    <PopoverPrimitive.Content
      data-slot="popover-content"
      align={align}
      sideOffset={sideOffset}
      className={cn(
        'cn-popover-content z-50 w-72 origin-(--radix-popover-content-transform-origin) outline-hidden',
        className,
      )}
      {...props}
    />
  </PopoverPrimitive.Portal>
);

export const PopoverHeader = ({ className, ...props }: ComponentProps<'div'>): ReactElement => (
  <div data-slot="popover-header" className={cn('cn-popover-header', className)} {...props} />
);

export const PopoverTitle = ({ className, children, ...props }: ComponentProps<'h2'>): ReactElement => (
  <h2 data-slot="popover-title" className={cn('cn-popover-title', className)} {...props}>
    {children}
  </h2>
);

export const PopoverDescription = ({ className, ...props }: ComponentProps<'p'>): ReactElement => (
  <p data-slot="popover-description" className={cn('cn-popover-description', className)} {...props} />
);
