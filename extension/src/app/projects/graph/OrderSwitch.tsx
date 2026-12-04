/**
 * The switch of the graph's order over the Git log's table (./order.ts): «By date» or «Merges grouped», one at a time.
 * While the other order's snapshot opens it says it is busy (`aria-busy`) and the table stays as it was; another click
 * meanwhile asks for its order instead, and only the last one counts.
 */
import { TEXT } from '../text';
import { ToggleGroup, ToggleGroupItem } from '@workspace/ui/toggle-group';
import type { GraphOrder } from '@src/projects/types';
import type { ReactElement } from 'react';

export interface OrderSwitchProps {
  order: GraphOrder;
  /** The order's snapshot is opening. */
  busy: boolean;
  onOrder(order: GraphOrder): void;
}

export const OrderSwitch = ({ order, busy, onOrder }: OrderSwitchProps): ReactElement => (
  <ToggleGroup
    type="single"
    variant="outline"
    size="sm"
    value={order}
    aria-label={TEXT.log.orderLabel}
    aria-busy={busy}
    data-log-order={order}
    onValueChange={value => {
      if (value === 'date' || value === 'grouped') onOrder(value);
    }}>
    <ToggleGroupItem value="date" title={TEXT.log.orderDateTitle}>
      {TEXT.log.orderDate}
    </ToggleGroupItem>
    <ToggleGroupItem value="grouped" title={TEXT.log.orderGroupedTitle}>
      {TEXT.log.orderGrouped}
    </ToggleGroupItem>
  </ToggleGroup>
);
