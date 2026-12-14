import { FORMATS } from './layout';
import { checkHolds, DURATION, FPS, Wow } from './Wow';
import { Composition, staticFile } from 'remotion';
import type { FormatId } from './layout';
import type { WowProps } from './Wow';
import type { FC } from 'react';
import type { CalculateMetadataFunction } from 'remotion';

// One composition per format (Wow-16x9, Wow-9x16, Wow-1x1). The words come from ../../words/<lang>.json (`wow` and
// the film's outro), the capture list from public/film/manifest.json (prepare.mjs): both read once, before the render.
const load: CalculateMetadataFunction<WowProps> = async ({ props }) => {
  const words = (await import(`../../words/${props.lang}.json`)).default;
  if (!words.wow) throw new Error(`words/${props.lang}.json has no "wow" yet`);
  const short = checkHolds(words.wow.cards);
  if (short.length) throw new Error(`words/${props.lang}.json: ${short.join('; ')}`);
  const films = await (await fetch(staticFile('film/manifest.json'))).json();
  return { props: { ...props, words: { wow: words.wow, film: words.film }, films } };
};

export const RemotionRoot: FC = () => (
  <>
    {(Object.keys(FORMATS) as FormatId[]).map(id => (
      <Composition
        key={id}
        id={`Wow-${id}`}
        component={Wow}
        durationInFrames={DURATION}
        fps={FPS}
        width={FORMATS[id].W}
        height={FORMATS[id].H}
        defaultProps={{ lang: 'en', format: id, words: null, films: null } satisfies WowProps}
        calculateMetadata={load}
      />
    ))}
  </>
);
