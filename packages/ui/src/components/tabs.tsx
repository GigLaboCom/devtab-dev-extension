/**
 * shadcn/ui Tabs, Radix base (shadcn-ui/ui e62c9435, apps/v4/registry/bases/radix/ui/tabs.tsx); the look is `cn-tabs*`
 * in @workspace/dna/style-gpui.css (gpui-kit's Segmented bar as `default`, its Underline as `line`). Real tabs: a
 * `tablist` of `tab`s, each with its `tabpanel`; the arrow keys move between the tabs, Home and End to the first and the
 * last, and a tab is chosen as the focus lands on it (Radix's automatic activation). Only the chosen tab's panel is
 * mounted.
 */
import { cn } from '../lib/utils';
import { cva } from 'class-variance-authority';
import { Tabs as TabsPrimitive } from 'radix-ui';
import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps, ReactElement } from 'react';

export const Tabs = ({
  className,
  orientation = 'horizontal',
  ...props
}: ComponentProps<typeof TabsPrimitive.Root>): ReactElement => (
  <TabsPrimitive.Root
    data-slot="tabs"
    data-orientation={orientation}
    orientation={orientation}
    className={cn('cn-tabs group/tabs flex data-horizontal:flex-col', className)}
    {...props}
  />
);

const tabsListVariants = cva(
  'cn-tabs-list group/tabs-list inline-flex w-fit items-center justify-center group-data-vertical/tabs:h-fit group-data-vertical/tabs:flex-col',
  {
    variants: {
      variant: {
        default: 'cn-tabs-list-variant-default',
        line: 'cn-tabs-list-variant-line',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export const TabsList = ({
  className,
  variant = 'default',
  ...props
}: ComponentProps<typeof TabsPrimitive.List> & VariantProps<typeof tabsListVariants>): ReactElement => (
  <TabsPrimitive.List
    data-slot="tabs-list"
    data-variant={variant}
    className={cn(tabsListVariants({ variant }), className)}
    {...props}
  />
);

export const TabsTrigger = ({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>): ReactElement => (
  <TabsPrimitive.Trigger
    data-slot="tabs-trigger"
    className={cn(
      'cn-tabs-trigger relative inline-flex flex-1 items-center justify-center whitespace-nowrap transition-all group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
      className,
    )}
    {...props}
  />
);

export const TabsContent = ({ className, ...props }: ComponentProps<typeof TabsPrimitive.Content>): ReactElement => (
  <TabsPrimitive.Content
    data-slot="tabs-content"
    className={cn('cn-tabs-content flex-1 outline-none', className)}
    {...props}
  />
);
