/**
 * A message with elements in it — a link, a key, a quoted query — drawn whole: the catalogue keeps the sentence in one
 * piece with a `{name}` where each element goes (`"… nothing is shown. {link}."`), so a language can put the element
 * where its word order wants it; this puts the elements in their places and the text around them as it is.
 */
import { Fragment } from 'react';
import type { ReactNode } from 'react';

const PLACE = /(\{[A-Za-z][A-Za-z0-9]*\})/;

/** The message's text with each `{name}` that `elements` has replaced by that element. */
export const richText = (message: string, elements: Readonly<Record<string, ReactNode>>): ReactNode[] =>
  message.split(PLACE).map((piece, i) => {
    const name = PLACE.test(piece) ? piece.slice(1, -1) : undefined;
    return <Fragment key={i}>{name !== undefined && name in elements ? elements[name] : piece}</Fragment>;
  });
