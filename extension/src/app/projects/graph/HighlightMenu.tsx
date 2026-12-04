/**
 * The «Highlight» menu over the Git log's table: one checked item for each highlighter (./highlights.ts), all checked
 * until turned off.
 */
import { TEXT } from '../text';
import { Button } from '@workspace/ui/button';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@workspace/ui/dropdown-menu';
import { ChevronDownIcon } from 'lucide-react';
import type { RowHighlights } from './highlights';
import type { ReactElement } from 'react';

export const HighlightMenu = ({ highlights }: { highlights: RowHighlights }): ReactElement => (
  <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button size="sm" variant="outline" data-log-highlight="">
        {TEXT.log.highlight}
        <ChevronDownIcon aria-hidden="true" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start">
      {highlights.highlighters.map(highlighter => (
        <DropdownMenuCheckboxItem
          key={highlighter.id}
          data-highlighter={highlighter.id}
          checked={!highlights.off.has(highlighter.id)}
          onCheckedChange={on => highlights.turn(highlighter.id, on === true)}>
          {highlighter.label()}
        </DropdownMenuCheckboxItem>
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
);
