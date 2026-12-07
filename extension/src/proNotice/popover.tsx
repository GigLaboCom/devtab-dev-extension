/**
 * `ProNotice`: the popover. Where the list marks a place `notice` (./features.ts), the place's sentence stays as it is
 * and a small real button, the word «Pro», stands after it (beside the switch, for a row the place draws itself). It
 * opens a popover (@workspace/ui/popover, Radix): what the feature is, one sentence that it is part of Pro, and — only
 * where seam `Purchase` leads somewhere in this build — one action that calls `toPurchase` with the feature and the
 * place. Radix moves the keyboard into the popover when it opens; Escape or a press outside closes it and gives the
 * focus back to the button; inside another popover (the indent indicator's) Escape closes only this one. As the indent
 * indicator's popup, it also closes when the page loses the focus to an editor's frame (a press there never reaches this
 * page). A place the list marks `line` says its sentence alone, as the quiet variant does.
 */
import { POPOVER_TEXT } from './popoverText';
import { LineWithLink } from './ProLink';
import { Button } from '@workspace/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@workspace/ui/popover';
import { useEffect, useId, useState } from 'react';
import type { NoticeProps, ProNoticeVariant } from './notice';
import type { ReactElement, ReactNode } from 'react';

const ProPopover = ({ feature, place, purchase }: NoticeProps): ReactElement => {
  const [open, setOpen] = useState(false);
  const id = useId();
  const text = POPOVER_TEXT.features[feature];
  useEffect(() => {
    if (!open) return;
    const blurred = (): void => setOpen(false);
    window.addEventListener('blur', blurred);
    return () => window.removeEventListener('blur', blurred);
  }, [open]);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="link"
          size="xs"
          className="kit-pro-trigger"
          aria-label={POPOVER_TEXT.triggerLabel(text.title)}
          data-pro-notice={feature}
          data-pro-place={place}>
          {POPOVER_TEXT.trigger}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-about ${id}-pro`}
        data-pro-popover={feature}>
        <PopoverHeader>
          <PopoverTitle id={`${id}-title`}>{text.title}</PopoverTitle>
          <PopoverDescription id={`${id}-about`}>{text.about}</PopoverDescription>
        </PopoverHeader>
        <PopoverDescription id={`${id}-pro`}>{text.sentence}</PopoverDescription>
        {purchase.leads && (
          <div>
            <Button
              variant="outline"
              size="sm"
              data-pro-action=""
              onClick={() => {
                setOpen(false);
                purchase.toPurchase({ feature, place });
              }}>
              {POPOVER_TEXT.action}
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

const PopoverNotice = (props: NoticeProps): ReactNode =>
  props.shows === 'line' ? (
    <LineWithLink {...props} />
  ) : (
    <>
      {props.line && `${props.line} `}
      <ProPopover {...props} />
    </>
  );

export const popover: ProNoticeVariant = { id: 'popover', Notice: PopoverNotice };
